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

/**
 * Builds an inverted "Π" acrylic protective cover open on both ±X sides
 * (longitudinal axis of each box) so hands can reach in to replace bulbs.
 * 3 quads = 6 triangles = 18 vertices.
 */
export function createAcrylicCoverGeometry(): THREE.BufferGeometry {
  const hx = 0.082;
  const hz = 0.082;
  const yBottom = -0.03;
  const yTop = 0.092;

  const vertices = new Float32Array([
    // Top face (y = yTop)
    -hx, yTop, -hz,
    -hx, yTop, hz,
    hx, yTop, hz,
    -hx, yTop, -hz,
    hx, yTop, hz,
    hx, yTop, -hz,

    // Front face (+Z = hz)
    -hx, yBottom, hz,
    hx, yBottom, hz,
    hx, yTop, hz,
    -hx, yBottom, hz,
    hx, yTop, hz,
    -hx, yTop, hz,

    // Back face (-Z = -hz)
    hx, yBottom, -hz,
    -hx, yBottom, -hz,
    -hx, yTop, -hz,
    hx, yBottom, -hz,
    -hx, yTop, -hz,
    hx, yTop, -hz,
  ]);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function FloorLightBoxesU({
  thermalLevelsRef,
}: FloorLightBoxesUProps): JSX.Element {
  const boxesRef = useRef<THREE.InstancedMesh>(null);
  const bulbsRef = useRef<THREE.InstancedMesh>(null);
  const coversRef = useRef<THREE.InstancedMesh>(null);

  const { boxes, bulbs } = useMemo(() => buildFloorBoxesLayout(), []);
  const coverGeometry = useMemo(() => createAcrylicCoverGeometry(), []);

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
    const coverMesh = coversRef.current;
    if (bulbMesh || coverMesh) {
      const dummy = new THREE.Object3D();
      bulbs.forEach((bulb, idx) => {
        if (bulbMesh) {
          dummy.position.set(
            bulb.worldPosition[0],
            bulb.worldPosition[1],
            bulb.worldPosition[2]
          );
          dummy.rotation.set(0, 0, 0);
          dummy.updateMatrix();
          bulbMesh.setMatrixAt(idx, dummy.matrix);
          TEMP_COLOR.setRGB(0.014, 0.014, 0.018);
          bulbMesh.setColorAt(idx, TEMP_COLOR);
        }
        if (coverMesh) {
          const box = boxes[bulb.boxIndex];
          dummy.position.set(
            bulb.worldPosition[0],
            bulb.worldPosition[1],
            bulb.worldPosition[2]
          );
          dummy.rotation.set(0, box?.rotationY ?? 0, 0);
          dummy.updateMatrix();
          coverMesh.setMatrixAt(idx, dummy.matrix);
        }
      });

      if (bulbMesh) {
        bulbMesh.instanceMatrix.needsUpdate = true;
        if (bulbMesh.instanceColor) {
          bulbMesh.instanceColor.needsUpdate = true;
        }
      }
      if (coverMesh) {
        coverMesh.instanceMatrix.needsUpdate = true;
      }
    }

    return () => {
      coverGeometry.dispose();
    };
  }, [boxes, bulbs, coverGeometry]);

  useFrame(() => {
    const levels = thermalLevelsRef.current;

    for (let ch = 0; ch < 4; ch += 1) {
      const level = levels[ch] ?? 0;
      const [r, g, b] = filamentLevelToRgb(level);
      const gain = level > 0.005 ? 1.12 : 1.0;
      CHANNEL_CORE_COLORS[ch]?.setRGB(r * gain, g * gain, b * gain);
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
        <meshStandardMaterial
          color="#e4e4e7"
          roughness={0.24}
          metalness={0.26}
          emissive="#d4d4d8"
          emissiveIntensity={0.09}
        />
      </instancedMesh>

      {/* 105 bombitas incandescentes cálidas limpias sin aura circular */}
      <instancedMesh
        ref={bulbsRef}
        args={[undefined, undefined, TOTAL_FLOOR_BULBS]}
      >
        <sphereGeometry args={[0.052, 12, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      {/* 105 tapas protectoras de acrílico transparente en perfil Π abiertas a los costados */}
      <instancedMesh
        ref={coversRef}
        args={[coverGeometry, undefined, TOTAL_FLOOR_BULBS]}
        renderOrder={3}
      >
        <meshStandardMaterial
          color="#e2e8f0"
          transparent
          opacity={0.26}
          roughness={0.08}
          metalness={0.12}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </instancedMesh>
    </group>
  );
}
