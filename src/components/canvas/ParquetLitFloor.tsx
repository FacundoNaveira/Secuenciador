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
    float grazingPow12 = pow(grazing, 1.2);
    float grazingPow125 = pow(grazing, 1.25);
    float streakLen = 0.34 + 0.28 * grazingPow12;
    float streakGain = 1.95 + 1.65 * grazingPow125;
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

        // Compact reflection (< 1.35 m) and near diffuse (< 0.8 m): skip distant bulbs early
        if (abs(toFloor.x) < 1.45 && abs(toFloor.y) < 1.45) {
          vec2 inward = uBulbs[i].zw;
          float distXZ = length(toFloor);
          float dirMask = smoothstep(-0.06, 0.35, dot(toFloor / max(distXZ, 0.001), inward));

          // 1. Baño difuso muy compacto al pie del cajón (no ensancha la luz en la cancha)
          float nearDiff = 0.38 * exp(-(distXZ * distXZ) / (2.0 * 0.24 * 0.24)) * dirMask;

          // 2. Línea/haz de reflejo compacto, pegado al cajón (< 1.35 m) y bien intenso
          vec2 bulbToCam = cameraPosition.xz - bulbXZ;
          float camDistXZ = length(bulbToCam);
          vec2 rayDir = bulbToCam / max(camDistXZ, 0.001);
          float s = dot(toFloor, rayDir);
          float perp = abs(toFloor.x * (-rayDir.y) + toFloor.y * rayDir.x);

          float streakSpec = 0.0;
          if (s > 0.0 && s < camDistXZ && s < 1.35 && perp < 0.5) {
            float halfWidth = 0.048 + 0.030 * s;
            float lateralProfile = exp(-(perp * perp) / (2.0 * halfWidth * halfWidth));
            float longProfile = smoothstep(0.0, 0.10, s)
              * exp(-s / streakLen)
              * (1.0 - smoothstep(0.28, 1.35, s));
            float inwardRayMask = smoothstep(-0.05, 0.28, dot(rayDir, inward));
            streakSpec = lateralProfile * longProfile * inwardRayMask * streakGain;
          }

          totalDiffuse += warmDiffuseColor * lvl * nearDiff;
          totalSpecular += vec3(1.0, 0.72, 0.24) * lvl * streakSpec;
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
    litColor = litColor / (1.0 + litColor * 0.35);

    gl_FragColor = vec4(litColor, 1.0);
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
