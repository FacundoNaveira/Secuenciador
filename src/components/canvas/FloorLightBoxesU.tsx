import { useEffect, useMemo, useRef, type JSX, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
  BOX_LENGTH_METERS,
  BOX_WIDTH_METERS,
  buildFloorBoxesLayout,
  TOTAL_FLOOR_BOXES,
  TOTAL_FLOOR_BULBS,
} from '@/constants/floorBoxesLayout';
import {
  filamentLevelToRgb,
  type ChannelThermalLevels,
} from '@/engine/filamentThermal';

export interface FloorLightBoxesUProps {
  readonly thermalLevelsRef: MutableRefObject<ChannelThermalLevels>;
  readonly enableGlowHalos?: boolean; // default true
}

const TEMP_COLOR = new THREE.Color();
const CHANNEL_CORE_COLORS: [THREE.Color, THREE.Color, THREE.Color, THREE.Color] = [
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
];
const CHANNEL_HALO_COLORS: [THREE.Color, THREE.Color, THREE.Color, THREE.Color] = [
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
];

const GROUPED_LIGHT_POSITIONS: readonly (readonly [number, number, number])[] = [
  [-7.3, 0.45, 0.75],
  [-7.3, 0.45, 8.25],
  [-3.75, 0.45, 13.7],
  [3.75, 0.45, 13.7],
  [7.3, 0.45, 8.25],
  [7.3, 0.45, -3.0],
];

export function FloorLightBoxesU({
  thermalLevelsRef,
  enableGlowHalos = true,
}: FloorLightBoxesUProps): JSX.Element {
  const boxesRef = useRef<THREE.InstancedMesh>(null);
  const bulbsRef = useRef<THREE.InstancedMesh>(null);
  const halosRef = useRef<THREE.InstancedMesh>(null);
  const pointLightsRef = useRef<Array<THREE.PointLight | null>>([]);

  const { boxes, bulbs } = useMemo(() => buildFloorBoxesLayout(), []);

  useEffect(() => {
    const boxMesh = boxesRef.current;
    if (boxMesh) {
      const dummy = new THREE.Object3D();
      boxes.forEach((box, idx) => {
        dummy.position.set(box.position[0], box.position[1], box.position[2]);
        // Inclinación sutil hacia el interior de la pista
        dummy.rotation.set(0, box.rotationY, 0);
        dummy.updateMatrix();
        boxMesh.setMatrixAt(idx, dummy.matrix);
      });
      boxMesh.instanceMatrix.needsUpdate = true;
    }

    const bulbMesh = bulbsRef.current;
    const haloMesh = halosRef.current;
    const dummy = new THREE.Object3D();

    bulbs.forEach((bulb, idx) => {
      dummy.position.set(
        bulb.worldPosition[0],
        bulb.worldPosition[1],
        bulb.worldPosition[2]
      );
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();

      if (bulbMesh) {
        bulbMesh.setMatrixAt(idx, dummy.matrix);
        TEMP_COLOR.setRGB(0.1, 0.07, 0.05);
        bulbMesh.setColorAt(idx, TEMP_COLOR);
      }

      if (haloMesh) {
        haloMesh.setMatrixAt(idx, dummy.matrix);
        TEMP_COLOR.setRGB(0, 0, 0);
        haloMesh.setColorAt(idx, TEMP_COLOR);
      }
    });

    if (bulbMesh) {
      bulbMesh.instanceMatrix.needsUpdate = true;
      if (bulbMesh.instanceColor) {
        bulbMesh.instanceColor.needsUpdate = true;
      }
    }

    if (haloMesh) {
      haloMesh.instanceMatrix.needsUpdate = true;
      if (haloMesh.instanceColor) {
        haloMesh.instanceColor.needsUpdate = true;
      }
    }
  }, [boxes, bulbs, enableGlowHalos]);

  useFrame(() => {
    const levels = thermalLevelsRef.current;
    let avgLevel = 0;

    for (let ch = 0; ch < 4; ch += 1) {
      const level = levels[ch] ?? 0;
      avgLevel += level;
      const [r, g, b] = filamentLevelToRgb(level);
      CHANNEL_CORE_COLORS[ch]?.setRGB(
        Math.min(1, r + 0.02),
        Math.min(1, g + 0.02 + level * 0.02),
        Math.min(1, b + 0.02 + level * 0.06)
      );

      const haloGain = level <= 0 ? 0 : level * level;
      CHANNEL_HALO_COLORS[ch]?.setRGB(
        1.0 * haloGain,
        0.62 * haloGain,
        0.22 * haloGain
      );
    }
    avgLevel /= 4;

    const bulbMesh = bulbsRef.current;
    const haloMesh = halosRef.current;
    if (bulbMesh || haloMesh) {
      for (let i = 0; i < bulbs.length; i += 1) {
        const bulb = bulbs[i];
        if (!bulb) {
          continue;
        }
        if (bulbMesh) {
          const coreColor = CHANNEL_CORE_COLORS[bulb.channelIndex];
          if (coreColor) {
            bulbMesh.setColorAt(i, coreColor);
          }
        }
        if (haloMesh) {
          const haloColor = CHANNEL_HALO_COLORS[bulb.channelIndex];
          if (haloColor) {
            haloMesh.setColorAt(i, haloColor);
          }
        }
      }
      if (bulbMesh?.instanceColor) {
        bulbMesh.instanceColor.needsUpdate = true;
      }
      if (haloMesh?.instanceColor) {
        haloMesh.instanceColor.needsUpdate = true;
      }
    }

    const targetIntensity = Math.pow(avgLevel, 0.72) * 2.35;
    for (let i = 0; i < pointLightsRef.current.length; i += 1) {
      const light = pointLightsRef.current[i];
      if (light) {
        light.intensity = targetIntensity;
      }
    }
  });

  return (
    <group name="floor-light-boxes-u">
      {/* 15 carcasas de madera negra inclinadas */}
      <instancedMesh
        ref={boxesRef}
        args={[undefined, undefined, TOTAL_FLOOR_BOXES]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[BOX_LENGTH_METERS, 0.16, BOX_WIDTH_METERS]} />
        <meshStandardMaterial color="#18181b" roughness={0.85} metalness={0.1} />
      </instancedMesh>

      {/* 105 bombitas incandescentes cálidas sin postprocesado FBO */}
      <instancedMesh
        ref={bulbsRef}
        args={[undefined, undefined, TOTAL_FLOOR_BULBS]}
      >
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* 105 halos aditivos locales sin EffectComposer */}
      {enableGlowHalos && (
        <instancedMesh
          ref={halosRef}
          args={[undefined, undefined, TOTAL_FLOOR_BULBS]}
          renderOrder={2}
        >
          <sphereGeometry args={[0.145, 12, 12]} />
          <meshBasicMaterial
            transparent
            opacity={0.42}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {/* 6 luces puntuales reales agrupadas sobre los 3 tramos de la U */}
      {GROUPED_LIGHT_POSITIONS.map((pos, idx) => (
        <pointLight
          key={idx}
          ref={(el) => {
            pointLightsRef.current[idx] = el;
          }}
          position={[pos[0], pos[1], pos[2]]}
          color="#ffb454"
          intensity={0}
          distance={9.5}
          decay={1.8}
        />
      ))}
    </group>
  );
}
