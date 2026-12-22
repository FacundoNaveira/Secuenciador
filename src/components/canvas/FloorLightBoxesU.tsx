import { useEffect, useMemo, useRef, type JSX, type MutableRefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import {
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
}

const TEMP_COLOR = new THREE.Color();
const CHANNEL_HDR_COLORS: [THREE.Color, THREE.Color, THREE.Color, THREE.Color] = [
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
];

const GROUPED_LIGHT_POSITIONS: readonly (readonly [number, number, number])[] = [
  [-6.1, 0.45, 0.0],
  [-6.1, 0.45, 7.2],
  [-2.6, 0.45, 11.7],
  [2.6, 0.45, 11.7],
  [6.1, 0.45, 7.0],
  [6.1, 0.45, -1.2],
];

export function FloorLightBoxesU({
  thermalLevelsRef,
}: FloorLightBoxesUProps): JSX.Element {
  const boxesRef = useRef<THREE.InstancedMesh>(null);
  const bulbsRef = useRef<THREE.InstancedMesh>(null);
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
    if (bulbMesh) {
      const dummy = new THREE.Object3D();
      bulbs.forEach((bulb, idx) => {
        dummy.position.set(
          bulb.worldPosition[0],
          bulb.worldPosition[1],
          bulb.worldPosition[2]
        );
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        bulbMesh.setMatrixAt(idx, dummy.matrix);
        TEMP_COLOR.setRGB(0.08, 0.05, 0.03);
        bulbMesh.setColorAt(idx, TEMP_COLOR);
      });
      bulbMesh.instanceMatrix.needsUpdate = true;
      if (bulbMesh.instanceColor) {
        bulbMesh.instanceColor.needsUpdate = true;
      }
    }
  }, [boxes, bulbs]);

  useFrame(() => {
    const levels = thermalLevelsRef.current;
    let avgLevel = 0;

    for (let ch = 0; ch < 4; ch += 1) {
      const level = levels[ch] ?? 0;
      avgLevel += level;
      const [r, g, b] = filamentLevelToRgb(level);
      const hdrGain = 0.35 + level * 2.8;
      CHANNEL_HDR_COLORS[ch]?.setRGB(r * hdrGain, g * hdrGain, b * hdrGain);
    }
    avgLevel /= 4;

    const bulbMesh = bulbsRef.current;
    if (bulbMesh) {
      for (let i = 0; i < bulbs.length; i += 1) {
        const bulb = bulbs[i];
        if (!bulb) {
          continue;
        }
        const chColor = CHANNEL_HDR_COLORS[bulb.channelIndex];
        if (chColor) {
          bulbMesh.setColorAt(i, chColor);
        }
      }
      if (bulbMesh.instanceColor) {
        bulbMesh.instanceColor.needsUpdate = true;
      }
    }

    const targetIntensity = avgLevel * 8.5;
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
        <boxGeometry args={[1.65, 0.16, 0.28]} />
        <meshStandardMaterial color="#18181b" roughness={0.85} metalness={0.1} />
      </instancedMesh>

      {/* 105 bombitas incandescentes cálidas con HDR para Bloom */}
      <instancedMesh
        ref={bulbsRef}
        args={[undefined, undefined, TOTAL_FLOOR_BULBS]}
      >
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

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
