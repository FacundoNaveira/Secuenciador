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

export const BOX_LENGTH_METERS = 3.75 as const;
export const BOX_WIDTH_METERS = 0.26 as const;
const BOX_CENTER_Y = 0.09;
const BULB_WORLD_Y = 0.14;
const BULB_STEP_METERS = BOX_LENGTH_METERS / LAMPS_PER_BOX;

const LEFT_SIDE_CENTERS_Z: readonly number[] = [
  -3.005,
  0.745,
  4.495,
  8.245,
  11.995,
];

const FRONT_END_CENTERS_X: readonly number[] = [
  -5.625,
  -1.875,
  1.875,
  5.625,
];

const RIGHT_SIDE_CENTERS_Z: readonly number[] = [
  11.995,
  8.245,
  4.495,
  0.745,
  -3.005,
  -6.755,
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

  // Tramo 1 (left-side, X = -7.5, 5 cajones contiguos): -4.88 -> +13.87
  for (const z of LEFT_SIDE_CENTERS_Z) {
    appendBoxWithBulbs('left-side', -7.5, z, Math.PI / 2, 'z', 1);
  }

  // Tramo 2 (front-end, Z = +14.0, 4 cajones contiguos): -7.5 -> +7.5
  for (const x of FRONT_END_CENTERS_X) {
    appendBoxWithBulbs('front-end', x, 14.0, Math.PI, 'x', 1);
  }

  // Tramo 3 (right-side, X = +7.5, 6 cajones contiguos): +13.87 -> -8.63
  for (const z of RIGHT_SIDE_CENTERS_Z) {
    appendBoxWithBulbs('right-side', 7.5, z, -Math.PI / 2, 'z', -1);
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
    position: [0, 5.4, 19.5],
    target: [0, 1.0, -3.0],
  },
  operator: {
    id: 'operator',
    label: 'Operador',
    description: 'Esquina trasera derecha junto a la mesa de control delante del telón',
    position: [9.8, 2.35, -8.8],
    target: [-1.5, 0.9, 2.5],
  },
  top: {
    id: 'top',
    label: 'Cenital',
    description: 'Vista aérea completa del recorrido en U sobre la cancha',
    position: [0, 24.5, 1.0],
    target: [0, 0, 1.0],
  },
};
