export type FloorSegmentId = 'left-side' | 'front-end' | 'right-side';
export type CameraPresetId = 'front' | 'operator' | 'top' | 'free';

export interface FloorBoxSpec {
  readonly boxIndex: number; // 0..14
  readonly segment: FloorSegmentId;
  readonly position: readonly [number, number, number]; // [x, y, z] en metros
  readonly rotationY: number; // radianes (apuntando las lámparas hacia adentro de la pista)
  readonly lengthMeters: number; // 3.75 m por cajón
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

export const BOX_LENGTH_METERS = 2.9 as const;
export const BOX_WIDTH_METERS = 0.26 as const;
const BOX_CENTER_Y = 0.09;
const BULB_WORLD_Y = 0.198;
const BULB_STEP_METERS = BOX_LENGTH_METERS / LAMPS_PER_BOX;

const LEFT_SIDE_CENTERS_Z: readonly number[] = [
  -0.68,
  2.22,
  5.12,
  8.02,
  10.92,
];

const FRONT_END_CENTERS_X: readonly number[] = [
  -4.35,
  -1.45,
  1.45,
  4.35,
];

const RIGHT_SIDE_CENTERS_Z: readonly number[] = [
  10.92,
  8.02,
  5.12,
  2.22,
  -0.68,
  -3.58,
];

/**
 * Generates the exact 15 U-shaped floor light boxes (5 left-side, 4 front-end, 6 right-side)
 * placed tip-to-tip (gap = 0) on the white basketball court boundary lines.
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
      const offset = (slot - 3) * BULB_STEP_METERS * directionSign;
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

  // Tramo 1 (left-side, X = -5.80, 5 cajones contiguos): -2.13 -> +12.37
  for (const z of LEFT_SIDE_CENTERS_Z) {
    appendBoxWithBulbs('left-side', -5.8, z, Math.PI / 2, 'z', 1);
  }

  // Tramo 2 (front-end, Z = +12.50, 4 cajones contiguos): -5.80 -> +5.80
  for (const x of FRONT_END_CENTERS_X) {
    appendBoxWithBulbs('front-end', x, 12.5, Math.PI, 'x', 1);
  }

  // Tramo 3 (right-side, X = +5.80, 6 cajones contiguos): +12.37 -> -5.03
  for (const z of RIGHT_SIDE_CENTERS_Z) {
    appendBoxWithBulbs('right-side', 5.8, z, -Math.PI / 2, 'z', -1);
  }

  return { boxes, bulbs };
}

export const CAMERA_PRESETS: Readonly<
  Record<Exclude<CameraPresetId, 'free'>, CameraPresetSpec>
> = {
  front: {
    id: 'front',
    label: 'Frente (Público)',
    description: 'Vista desde la cabecera del público en las sillas mirando por debajo del aro hacia la U y el telón',
    position: [0, 1.62, 13.85],
    target: [0, 1.15, -4.5],
  },
  operator: {
    id: 'operator',
    label: 'Operador',
    description: 'Esquina trasera derecha junto a la mesa de control delante del telón',
    position: [8.5, 2.2, -9.1],
    target: [-1.5, 0.9, 2.5],
  },
  top: {
    id: 'top',
    label: 'Cenital',
    description: 'Vista aérea completa del recorrido en U sobre la cancha',
    position: [0, 10.7, 0.5],
    target: [0, 0, 0.5],
  },
};
