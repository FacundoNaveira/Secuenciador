import { useEffect, useMemo, useRef, type JSX, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CLUB_PALETTE,
  OVERHEAD_FLORON_LINGAS,
  VENUE_DIMENSIONS,
} from '@/constants/clubBarracasLayout';
import {
  buildFloorBoxesLayout,
  type FloorSegmentId,
} from '@/constants/floorBoxesLayout';
import type { ChannelThermalLevels } from '@/engine/filamentThermal';

export interface ParquetLitFloorProps {
  readonly thermalLevelsRef: MutableRefObject<ChannelThermalLevels>;
  readonly floronesEnabled: boolean;
  readonly showAmbientWorkLights: boolean;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uParquetMap;
  uniform vec3 uFallbackWood;
  uniform float uHasTexture;
  uniform vec4 uBulbs[105];
  uniform vec4 uFlorones[10];
  uniform vec4 uChannelLevels;
  uniform float uFloronLevel;
  uniform float uAmbientLevel;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec3 texColor = texture2D(uParquetMap, vUv * vec2(5.0, 10.0)).rgb;
    vec3 woodAlbedo = mix(uFallbackWood, texColor, uHasTexture);

    vec3 V = normalize(cameraPosition - vWorldPos);
    float grazing = 1.0 - clamp(V.y, 0.0, 1.0);
    float fresnel = 0.65 + 2.10 * pow(grazing, 2.0);
    float plankLum = dot(woodAlbedo, vec3(0.299, 0.587, 0.114));
    float woodShimmer = 0.86 + 0.24 * sin(vWorldPos.z * 36.0 + vWorldPos.x * 14.0) * (0.45 + 0.55 * plankLum);
    vec3 warmDiffuseColor = woodAlbedo * vec3(1.0, 0.64, 0.16);
    vec3 totalDiffuse = woodAlbedo * uAmbientLevel;
    vec3 totalSpecular = vec3(0.0);

    for (int i = 0; i < 105; i++) {
      int ch = i - (i / 4) * 4;
      float lvl = (ch == 0)
        ? uChannelLevels.x
        : (ch == 1)
          ? uChannelLevels.y
          : (ch == 2)
            ? uChannelLevels.z
            : uChannelLevels.w;

      if (lvl > 0.005) {
        vec2 bulbXZ = uBulbs[i].xy;
        vec2 toFloor = vWorldPos.xz - bulbXZ;

        // Early-out espacial acorde al nuevo alcance rasante (~3.5 m, con perp angosto < 0.22 m)
        if (abs(toFloor.x) < 4.35 && abs(toFloor.y) < 4.35) {
          vec2 inward = uBulbs[i].zw;
          float distXZ = length(toFloor);
          float dirMask = smoothstep(-0.05, 0.28, dot(toFloor / max(distXZ, 0.001), inward));

          // 1. Brillo basal mínimo del ancho exacto de la bombita (no ensancha la base en forma de triángulo gordo)
          float nearDiff = 0.20 * exp(-(distXZ * distXZ) / (2.0 * 0.10 * 0.10)) * dirMask;

          // 2. Estela especular esbelta: nace del ancho exacto de la lámpara y se estira afinándose en aguja (~3.2 m rasante)
          vec2 bulbToCam = cameraPosition.xz - bulbXZ;
          float camDistXZ = length(bulbToCam);
          vec2 rayDir = bulbToCam / max(camDistXZ, 0.001);
          float s = dot(toFloor, rayDir);
          float perp = abs(toFloor.x * (-rayDir.y) + toFloor.y * rayDir.x);

          if (perp < 0.22 && s > 0.0 && s < camDistXZ) {
            float viewElev = cameraPosition.y / max(camDistXZ, 0.6);
            float bulbGrazing = 1.0 / (1.0 + viewElev * 2.2);
            float maxReach = 0.85 + 3.35 * pow(bulbGrazing, 1.3);

            if (s < maxReach) {
              float t = clamp(s / maxReach, 0.0, 1.0);

              // Ancho inicial = diámetro real de la bombita (r=0.052m => sigma 0.026m), afinándose hasta aguja fina (0.007m)
              float coreHalfW = mix(0.026, 0.007, pow(t, 0.70));
              float haloHalfW = mix(0.052, 0.015, pow(t, 0.65));

              float coreLat = exp(-(perp * perp) / (2.0 * coreHalfW * coreHalfW));
              float haloLat = exp(-(perp * perp) / (2.0 * haloHalfW * haloHalfW));

              // Caída longitudinal sostenida (no muere a los 60 cm; estira la aguja brillante y afina suave en la punta)
              float longEnv = smoothstep(0.0, 0.05, s)
                * exp(-t * 1.42)
                * smoothstep(1.0, 0.32, t)
                * mix(1.0, woodShimmer, smoothstep(0.10, 0.70, t));

              float inwardRayMask = smoothstep(-0.05, 0.25, dot(rayDir, inward));
              float fresnelBoost = 1.35 + 2.25 * bulbGrazing;

              float coreEnergy = coreLat * longEnv * inwardRayMask * fresnelBoost * 2.55;
              float haloEnergy = haloLat * longEnv * inwardRayMask * fresnelBoost * 0.70;

              totalSpecular += (vec3(1.0, 0.96, 0.84) * coreEnergy + vec3(1.0, 0.68, 0.20) * haloEnergy) * lvl;
            }
          }

          totalDiffuse += warmDiffuseColor * lvl * nearDiff;
        }
      }
    }

    if (uFloronLevel > 0.01) {
      for (int j = 0; j < 10; j++) {
        vec2 floronXZ = uFlorones[j].xy;
        float floronY = uFlorones[j].z;
        float w = uFlorones[j].w;
        float rFloor = length(vWorldPos.xz - floronXZ);
        float innerCone = 0.50 * w * exp(-(rFloor * rFloor) / (2.0 * 0.64 * 0.64));
        float ovalHalo = 0.12 * w * exp(-(rFloor * rFloor) / (2.0 * 1.60 * 1.60));
        float fDiff = innerCone + ovalHalo;

        vec3 fL = normalize(vec3(floronXZ.x, floronY, floronXZ.y) - vWorldPos);
        vec3 fR = vec3(-fL.x, fL.y, -fL.z);
        float fSpec = pow(max(dot(fR, V), 0.0), 32.0)
          * 0.30
          * w
          * fresnel
          * exp(-(rFloor * rFloor) / (2.0 * 2.4 * 2.4));

        vec3 floronWarm = vec3(1.0, 0.82, 0.52) * uFloronLevel;
        totalDiffuse += woodAlbedo * floronWarm * fDiff * 0.85;
        totalSpecular += vec3(1.0, 0.88, 0.65) * uFloronLevel * fSpec;
      }
    }

    vec3 litColor = totalDiffuse + totalSpecular;
    vec3 mapped = (litColor * (1.22 + litColor * 0.48)) / (1.0 + litColor * (1.08 + litColor * 0.48));
    float peak = max(mapped.r, max(mapped.g, mapped.b));
    mapped = mix(mapped, vec3(1.0, 0.97, 0.90) * min(peak, 1.0), smoothstep(0.70, 1.0, peak) * 0.60);

    gl_FragColor = vec4(clamp(mapped, 0.0, 1.0), 1.0);
  }
`;

function createParquetTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') {
    return null;
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  ctx.fillStyle = CLUB_PALETTE.parquetWood;
  ctx.fillRect(0, 0, 512, 512);

  const plankCols = 32;
  const plankRows = 8;
  const colW = 512 / plankCols;
  const rowH = 512 / plankRows;

  for (let c = 0; c < plankCols; c += 1) {
    const staggerY = (c % 2) * (rowH * 0.5);
    for (let r = -1; r < plankRows; r += 1) {
      const shade = ((c * 7 + (r + 2) * 13) % 5) - 2;
      const lightness = shade * 3;
      const red = Math.min(255, Math.max(0, 200 + lightness));
      const green = Math.min(255, Math.max(0, 139 + Math.round(lightness * 0.8)));
      const blue = Math.min(255, Math.max(0, 75 + Math.round(lightness * 0.5)));
      ctx.fillStyle = `rgb(${red}, ${green}, ${blue})`;
      ctx.fillRect(c * colW + 0.5, r * rowH + staggerY + 0.5, colW - 1, rowH - 1);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function getSegmentInwardDirection(
  segment: FloorSegmentId
): readonly [number, number] {
  if (segment === 'left-side') {
    return [1, 0];
  }
  if (segment === 'front-end') {
    return [0, -1];
  }
  return [-1, 0];
}

export function ParquetLitFloor({
  thermalLevelsRef,
  floronesEnabled,
  showAmbientWorkLights,
}: ParquetLitFloorProps): JSX.Element {
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const parquetTexture = useMemo(() => createParquetTexture(), []);

  const bulbUniformArray = useMemo(() => {
    const { boxes, bulbs } = buildFloorBoxesLayout();
    return bulbs.map((bulb) => {
      const box = boxes[bulb.boxIndex];
      const [inX, inZ] = box
        ? getSegmentInwardDirection(box.segment)
        : ([0, -1] as const);
      return new THREE.Vector4(
        bulb.worldPosition[0],
        bulb.worldPosition[2],
        inX,
        inZ
      );
    });
  }, []);

  const floronUniformArray = useMemo(() => {
    const list: THREE.Vector4[] = [];
    for (const linga of OVERHEAD_FLORON_LINGAS) {
      for (const fx of linga.fixtureXs) {
        list.push(
          new THREE.Vector4(fx, linga.z, linga.y, linga.intensityWeight)
        );
      }
    }
    return list;
  }, []);

  const uniforms = useMemo(
    () => ({
      uParquetMap: { value: parquetTexture },
      uFallbackWood: { value: new THREE.Color(CLUB_PALETTE.parquetWood) },
      uHasTexture: { value: parquetTexture ? 1.0 : 0.0 },
      uBulbs: { value: bulbUniformArray },
      uFlorones: { value: floronUniformArray },
      uChannelLevels: { value: new THREE.Vector4(0, 0, 0, 0) },
      uFloronLevel: { value: 1.0 },
      uAmbientLevel: { value: 0.16 },
    }),
    [bulbUniformArray, floronUniformArray, parquetTexture]
  );

  useEffect(() => {
    const mat = materialRef.current;
    return () => {
      parquetTexture?.dispose();
      mat?.dispose();
    };
  }, [parquetTexture]);

  useFrame(() => {
    const mat = materialRef.current;
    if (!mat) {
      return;
    }
    const levels = thermalLevelsRef.current;
    mat.uniforms.uChannelLevels?.value.set(
      levels[0],
      levels[1],
      levels[2],
      levels[3]
    );
    if (mat.uniforms.uFloronLevel) {
      mat.uniforms.uFloronLevel.value = floronesEnabled ? 1.0 : 0.0;
    }
    if (mat.uniforms.uAmbientLevel) {
      mat.uniforms.uAmbientLevel.value = showAmbientWorkLights ? 0.62 : 0.16;
    }
  });

  return (
    <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry
        args={[VENUE_DIMENSIONS.courtWidthX, VENUE_DIMENSIONS.courtLengthZ]}
      />
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        toneMapped={false}
      />
    </mesh>
  );
}
