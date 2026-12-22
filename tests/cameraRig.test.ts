import { describe, expect, it } from 'vitest';
import {
  VENUE_CAMERA_BOUNDS,
  clampCameraPosition,
  computeYawPitchFromLookAt,
} from '@/components/canvas/CameraRig';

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
    expect(clampCameraPosition(5, 12, -10)).toEqual([5, 12, -10]);
  });
});
