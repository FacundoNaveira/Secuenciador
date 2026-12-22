export type FloorSegmentId = 'left-side' | 'front-end' | 'right-side';
export type CameraPresetId = 'front' | 'operator' | 'top' | 'free';

export interface FloorBoxSpec {
  readonly boxIndex: number; // 0..14
  readonly segment: FloorSegmentId;
  readonly position: readonly [number, number, number]; // [x, y, z] en metros
  readonly rotationY: number; // radianes (apuntando las lámparas hacia adentro de la pista)
  readonly lengthMeters: number; // ~1.65 m por cajón
}

export interface BulbInstanceSpec {
  readonly bulbIndex: number; // 0..104 (105 lámparas)
  readonly boxIndex: number; // 0..14
  readonly localSlotIndex: number; // 0..6 (7 lámparas por cajón)
  readonly channelIndex: 0 | 1 | 2 | 3; // bulbIndex % 4
  readonly worldPosition: readonly [number, number, number];
}

export interface CameraPresetSpec {
  readonly id: Exclude<CameraPresetId, 'free'>;
  readonly label: string;
  readonly description: string;
  readonly position: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

export const LAMPS_PER_BOX = 7 as const;
export const RIGHT_SIDE_BOX_COUNT = 6 as const;
export const FRONT_END_BOX_COUNT = 4 as const;
export const LEFT_SIDE_BOX_COUNT = 5 as const;
export const TOTAL_FLOOR_BOXES = 15 as const; // 5 + 4 + 6
export const TOTAL_FLOOR_BULBS = 105 as const; // 15 * 7

const BOX_LENGTH_METERS = 1.65;
const BOX_CENTER_Y = 0.09;
const BULB_WORLD_Y = 0.14;
const BULB_SPAN = 1.38;

function distributeValues(start: number, end: number, count: number): readonly number[] {
  if (count <= 1) {
    return [start];
  }
  const values: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const t = i / (count - 1);
    values.push(start + (end - start) * t);
  }
  return values;
}

/**
 * Generates the exact 15 U-shaped floor light boxes (5 left-side, 4 front-end, 6 right-side)
 * and their 105 warm incandescent bulbs wired in cyclic 4-channel parallel sequence.
 * Open end of the "U" faces -Z (the stage curtain).
 */
export function buildFloorBoxesLayout(): {
  readonly boxes: readonly FloorBoxSpec[];
  readonly bulbs: readonly BulbInstanceSpec[];
} {
  const boxes: FloorBoxSpec[] = [];
  const bulbs: BulbInstanceSpec[] = [];

  let boxIndex = 0;
  let bulbIndex = 0;

  const appendBoxWithBulbs = (
    segment: FloorSegmentId,
    x: number,
    z: number,
    rotationY: number,
    axis: 'x' | 'z',
    directionSign: 1 | -1
  ) => {
    const currentBoxIndex = boxIndex;
    boxes.push({
      boxIndex: currentBoxIndex,
      segment,
      position: [x, BOX_CENTER_Y, z],
      rotationY,
      lengthMeters: BOX_LENGTH_METERS,
    });
    boxIndex += 1;

    for (let slot = 0; slot < LAMPS_PER_BOX; slot += 1) {
      const offset =
        ((slot / (LAMPS_PER_BOX - 1)) - 0.5) * BULB_SPAN * directionSign;
      const bulbX = axis === 'x' ? x + offset : x;
      const bulbZ = axis === 'z' ? z + offset : z;

      bulbs.push({
        bulbIndex,
        boxIndex: currentBoxIndex,
        localSlotIndex: slot,
        channelIndex: (bulbIndex % 4) as 0 | 1 | 2 | 3,
        worldPosition: [bulbX, BULB_WORLD_Y, bulbZ],
      });
      bulbIndex += 1;
    }
  };

  // Tramo 1 (left-side, X = -6.6, 5 cajones): desde Z = -3.5 hacia Z = +10.5
  const leftZs = distributeValues(-3.5, 10.5, LEFT_SIDE_BOX_COUNT);
  for (const z of leftZs) {
    appendBoxWithBulbs('left-side', -6.6, z, Math.PI / 2, 'z', 1);
  }

  // Tramo 2 (front-end, Z = +12.2, 4 cajones): desde X = -4.8 hacia X = +4.8
  const frontXs = distributeValues(-4.8, 4.8, FRONT_END_BOX_COUNT);
  for (const x of frontXs) {
    appendBoxWithBulbs('front-end', x, 12.2, Math.PI, 'x', 1);
  }

  // Tramo 3 (right-side, X = +6.6, 6 cajones): regresando desde Z = +10.8 hacia Z = -5.2
  const rightZs = distributeValues(10.8, -5.2, RIGHT_SIDE_BOX_COUNT);
  for (const z of rightZs) {
    appendBoxWithBulbs('right-side', 6.6, z, -Math.PI / 2, 'z', -1);
  }

  return { boxes, bulbs };
}

export const CAMERA_PRESETS: Readonly<
  Record<Exclude<CameraPresetId, 'free'>, CameraPresetSpec>
> = {
  front: {
    id: 'front',
    label: 'Frente (Público)',
    description: 'Vista desde la cabecera del público viendo toda la U y el telón',
    position: [0, 5.2, 18.5],
    target: [0, 1.0, -3.0],
  },
  operator: {
    id: 'operator',
    label: 'Operador',
    description: 'Esquina trasera derecha cerca del telón mirando la pista',
    position: [8.4, 2.3, -10.8],
    target: [-1.5, 0.8, 1.5],
  },
  top: {
    id: 'top',
    label: 'Cenital',
    description: 'Vista aérea completa del recorrido en U sobre la cancha',
    position: [0, 24.5, 1.0],
    target: [0, 0, 1.0],
  },
};
