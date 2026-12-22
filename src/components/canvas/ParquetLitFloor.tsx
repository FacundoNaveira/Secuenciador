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
  uniform vec2 uFlorones[10];
  uniform vec4 uChannelLevels;
  uniform float uFloronLevel;
  uniform float uAmbientLevel;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec3 texColor = texture2D(uParquetMap, vUv * vec2(5.0, 10.0)).rgb;
    vec3 woodAlbedo = mix(uFallbackWood, texColor, uHasTexture);
    float plankVar = dot(woodAlbedo, vec3(0.299, 0.587, 0.114));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = 0.65 + 2.10 * pow(1.0 - clamp(V.y, 0.0, 1.0), 2.0);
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
        vec3 lightPos = vec3(uBulbs[i].x, 0.16, uBulbs[i].y);
        vec2 inward = uBulbs[i].zw;
        vec2 toFloor = vWorldPos.xz - uBulbs[i].xy;
        float distXZ = length(toFloor);

        float dirMask = smoothstep(
          -0.08,
          0.45,
          dot(toFloor / max(distXZ, 0.001), inward)
        );
        float attenDiff = (1.0 / (1.0 + 0.9 * distXZ + 0.65 * distXZ * distXZ))
          * smoothstep(7.5, 0.6, distXZ);
        float specReach = (1.0 / (1.0 + 0.16 * distXZ + 0.025 * distXZ * distXZ))
          * smoothstep(16.0, 0.5, distXZ);

        vec3 L = normalize(lightPos - vWorldPos);
        float NdotL = max(L.y, 0.0);
        float diff = (NdotL + 0.22) * attenDiff * dirMask;

        vec3 R = vec3(-L.x, L.y, -L.z);
        float RdotV = max(dot(R, V), 0.0);
        float coreSpec = pow(RdotV, 55.0) * 1.15;
        float satinSpec = pow(RdotV, 16.0) * 0.34;
        float spec = (coreSpec + satinSpec) * fresnel * specReach * dirMask;

        vec3 bulbWarm = vec3(1.0, 0.72, 0.34) * lvl;
        totalDiffuse += woodAlbedo * bulbWarm * diff * 0.85;
        totalSpecular += vec3(1.0, 0.84, 0.55) * lvl * spec;
      }
    }

    if (uFloronLevel > 0.01) {
      for (int j = 0; j < 10; j++) {
        float rFloor = length(vWorldPos.xz - uFlorones[j]);
        float innerCone = 0.44 * exp(-(rFloor * rFloor) / (2.0 * 0.64 * 0.64));
        float ovalHalo = 0.10 * exp(-(rFloor * rFloor) / (2.0 * 1.60 * 1.60));
        float fDiff = innerCone + ovalHalo;

        vec3 fL = normalize(vec3(uFlorones[j].x, 5.8, uFlorones[j].y) - vWorldPos);
        vec3 fR = vec3(-fL.x, fL.y, -fL.z);
        float fSpec = pow(max(dot(fR, V), 0.0), 32.0)
          * 0.30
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
    const list: THREE.Vector2[] = [];
    for (const linga of OVERHEAD_FLORON_LINGAS) {
      for (const fx of linga.fixtureXs) {
        list.push(new THREE.Vector2(fx, linga.z));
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
      uFloronLevel: { value: floronesEnabled ? 1.0 : 0.0 },
      uAmbientLevel: { value: showAmbientWorkLights ? 0.62 : 0.16 },
    }),
    [
      bulbUniformArray,
      floronUniformArray,
      floronesEnabled,
      parquetTexture,
      showAmbientWorkLights,
    ]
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
