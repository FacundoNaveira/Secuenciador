import { describe, expect, it } from 'vitest';
import {
  VENUE_CAMERA_BOUNDS,
  clampCameraPosition,
  computeYawPitchFromLookAt,
  wrapCursorCoordinate,
} from '@/components/canvas/CameraRig';
import { VENUE_DIMENSIONS } from '@/constants/clubBarracasLayout';
import { CAMERA_PRESETS } from '@/constants/floorBoxesLayout';

describe('CameraRig helpers', () => {
  it('computes yaw and clamped pitch from lookAt vector', () => {
    const straightAhead = computeYawPitchFromLookAt([0, 2, 10], [0, 2, 0]);
    expect(straightAhead.yaw).toBeCloseTo(0, 5);
    expect(straightAhead.pitch).toBeCloseTo(0, 5);

    const lookingDown = computeYawPitchFromLookAt([0, 24, 2], [0, 0, 2]);
    expect(lookingDown.pitch).toBeGreaterThanOrEqual(-1.46);
    expect(lookingDown.pitch).toBeLessThan(0);
  });

  it('clamps camera position inside venue bounds including floor clearance', () => {
    expect(clampCameraPosition(-100, -5, 100)).toEqual([
      VENUE_CAMERA_BOUNDS.minX,
      VENUE_CAMERA_BOUNDS.minY,
      VENUE_CAMERA_BOUNDS.maxZ,
    ]);
    expect(clampCameraPosition(5, 8, -10)).toEqual([5, 8, -10]);
  });

  it('wraps cursor coordinates edge-to-edge for infinite Unity-style drag', () => {
    expect(wrapCursorCoordinate(1290, 1280)).toBe(10);
    expect(wrapCursorCoordinate(-15, 1280)).toBe(1265);
    expect(wrapCursorCoordinate(100, 0)).toBe(0);
    expect(wrapCursorCoordinate(Number.NaN, 800)).toBe(0);
  });

  it('keeps VENUE_CAMERA_BOUNDS and all 3 presets strictly inside the hall walls and ceiling', () => {
    const halfHallW = VENUE_DIMENSIONS.hallWidthX / 2;
    const halfHallL = VENUE_DIMENSIONS.hallLengthZ / 2;

    expect(VENUE_CAMERA_BOUNDS.minX).toBeGreaterThan(-halfHallW);
    expect(VENUE_CAMERA_BOUNDS.maxX).toBeLessThan(halfHallW);
    expect(VENUE_CAMERA_BOUNDS.minZ).toBeGreaterThan(-halfHallL);
    expect(VENUE_CAMERA_BOUNDS.maxZ).toBeLessThan(halfHallL);
    expect(VENUE_CAMERA_BOUNDS.maxY).toBeLessThan(VENUE_DIMENSIONS.roofPeakHeightY);

    for (const preset of Object.values(CAMERA_PRESETS)) {
      const [px, py, pz] = preset.position;
      expect(clampCameraPosition(px, py, pz)).toEqual([px, py, pz]);
    }
  });
});
