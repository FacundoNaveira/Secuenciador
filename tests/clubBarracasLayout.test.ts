import { describe, expect, it } from 'vitest';
import {
  CLUB_PALETTE,
  OVERHEAD_FLORON_LINGAS,
  VENUE_DIMENSIONS,
} from '@/constants/clubBarracasLayout';
import { CAMERA_PRESETS } from '@/constants/floorBoxesLayout';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

describe('clubBarracasLayout', () => {
  it('defines coherent metric dimensions for court, hall, curtain, and stands', () => {
    expect(VENUE_DIMENSIONS.courtWidthX).toBeLessThan(VENUE_DIMENSIONS.hallWidthX);
    expect(VENUE_DIMENSIONS.hallWidthX).toBe(21.2);
    expect(VENUE_DIMENSIONS.courtLengthZ).toBeLessThan(VENUE_DIMENSIONS.hallLengthZ);
    expect(VENUE_DIMENSIONS.curtainZ).toBe(-11.3);
    expect(VENUE_DIMENSIONS.operatorTableZ).toBe(-9.1);
    expect(VENUE_DIMENSIONS.rightBalconyY).toBeLessThan(VENUE_DIMENSIONS.wallHeightY);
    expect(VENUE_DIMENSIONS.wallHeightY).toBeLessThan(VENUE_DIMENSIONS.roofPeakHeightY);
    expect(VENUE_DIMENSIONS.leftTierStepHeight).toBeGreaterThan(0);
    expect(VENUE_DIMENSIONS.ledScreenWidthX).toBeLessThan(VENUE_DIMENSIONS.curtainWidthX);
  });

  it('keeps operator camera preset in front of the stage curtain', () => {
    expect(CAMERA_PRESETS.operator.position[2]).toBeGreaterThan(
      VENUE_DIMENSIONS.curtainZ
    );
  });

  it('defines 2 overhead floron lingas with 5 fixtures each at Z=-9.2 and Z=+10.45 with stage-linga brighter', () => {
    expect(OVERHEAD_FLORON_LINGAS).toHaveLength(2);
    expect(OVERHEAD_FLORON_LINGAS[0].z).toBe(-9.2);
    expect(OVERHEAD_FLORON_LINGAS[1].z).toBeGreaterThanOrEqual(10.0);
    for (const linga of OVERHEAD_FLORON_LINGAS) {
      expect(linga.y).toBeGreaterThanOrEqual(4.2);
      expect(linga.y).toBeLessThanOrEqual(4.8);
      expect(linga.spanWidthX).toBeGreaterThanOrEqual(VENUE_DIMENSIONS.hallWidthX - 0.4);
      expect(linga.spanWidthX).toBe(20.9);
      expect(linga.fixtureXs).toHaveLength(5);
    }
    expect(OVERHEAD_FLORON_LINGAS[0].intensityWeight).toBeGreaterThan(
      OVERHEAD_FLORON_LINGAS[1].intensityWeight
    );
  });

  it('uses valid 6-digit hex colors across the entire CLUB_PALETTE', () => {
    for (const [key, value] of Object.entries(CLUB_PALETTE)) {
      expect(value, `Palette key ${key} must be #RRGGBB`).toMatch(HEX_COLOR_REGEX);
    }
  });
});
