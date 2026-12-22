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
}

const TEMP_COLOR = new THREE.Color();
const CHANNEL_CORE_COLORS: [THREE.Color, THREE.Color, THREE.Color, THREE.Color] = [
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
  new THREE.Color(),
];

export function FloorLightBoxesU({
  thermalLevelsRef,
}: FloorLightBoxesUProps): JSX.Element {
  const boxesRef = useRef<THREE.InstancedMesh>(null);
  const bulbsRef = useRef<THREE.InstancedMesh>(null);

  const { boxes, bulbs } = useMemo(() => buildFloorBoxesLayout(), []);

  useEffect(() => {
    const boxMesh = boxesRef.current;
    if (boxMesh) {
      const dummy = new THREE.Object3D();
      boxes.forEach((box, idx) => {
        dummy.position.set(box.position[0], box.position[1], box.position[2]);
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
        TEMP_COLOR.setRGB(0.1, 0.07, 0.05);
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

    for (let ch = 0; ch < 4; ch += 1) {
      const level = levels[ch] ?? 0;
      const [r, g, b] = filamentLevelToRgb(level);
      CHANNEL_CORE_COLORS[ch]?.setRGB(
        Math.min(1, r + 0.02),
        Math.min(1, g + 0.02 + level * 0.02),
        Math.min(1, b + 0.02 + level * 0.06)
      );
    }

    const bulbMesh = bulbsRef.current;
    if (bulbMesh) {
      for (let i = 0; i < bulbs.length; i += 1) {
        const bulb = bulbs[i];
        if (!bulb) {
          continue;
        }
        const coreColor = CHANNEL_CORE_COLORS[bulb.channelIndex];
        if (coreColor) {
          bulbMesh.setColorAt(i, coreColor);
        }
      }
      if (bulbMesh.instanceColor) {
        bulbMesh.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group name="floor-light-boxes-u">
      {/* 15 carcasas metálicas plateadas inclinadas */}
      <instancedMesh
        ref={boxesRef}
        args={[undefined, undefined, TOTAL_FLOOR_BOXES]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[BOX_LENGTH_METERS, 0.16, BOX_WIDTH_METERS]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.34} metalness={0.58} />
      </instancedMesh>

      {/* 105 bombitas incandescentes cálidas limpias sin aura circular */}
      <instancedMesh
        ref={bulbsRef}
        args={[undefined, undefined, TOTAL_FLOOR_BULBS]}
      >
        <sphereGeometry args={[0.052, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
