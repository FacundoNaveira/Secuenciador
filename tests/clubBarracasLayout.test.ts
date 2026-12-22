import { describe, expect, it } from 'vitest';
import { CLUB_PALETTE, VENUE_DIMENSIONS } from '@/constants/clubBarracasLayout';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

describe('clubBarracasLayout', () => {
  it('defines coherent metric dimensions for court, hall, curtain, and stands', () => {
    expect(VENUE_DIMENSIONS.courtWidthX).toBeLessThan(VENUE_DIMENSIONS.hallWidthX);
    expect(VENUE_DIMENSIONS.courtLengthZ).toBeLessThan(VENUE_DIMENSIONS.hallLengthZ);
    expect(VENUE_DIMENSIONS.curtainZ).toBeLessThan(-VENUE_DIMENSIONS.courtLengthZ / 2 + 1);
    expect(VENUE_DIMENSIONS.rightBalconyY).toBeLessThan(VENUE_DIMENSIONS.wallHeightY);
    expect(VENUE_DIMENSIONS.wallHeightY).toBeLessThan(VENUE_DIMENSIONS.roofPeakHeightY);
    expect(VENUE_DIMENSIONS.leftTierStepHeight).toBeGreaterThan(0);
    expect(VENUE_DIMENSIONS.ledScreenWidthX).toBeLessThan(VENUE_DIMENSIONS.curtainWidthX);
  });

  it('uses valid 6-digit hex colors across the entire CLUB_PALETTE', () => {
    for (const [key, value] of Object.entries(CLUB_PALETTE)) {
      expect(value, `Palette key ${key} must be #RRGGBB`).toMatch(HEX_COLOR_REGEX);
    }
  });
});
