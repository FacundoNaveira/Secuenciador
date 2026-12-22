import { createElement, type MutableRefObject } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { VENUE_DIMENSIONS } from '@/constants/clubBarracasLayout';
import {
  BOX_LENGTH_METERS,
  buildFloorBoxesLayout,
  CAMERA_PRESETS,
  FRONT_END_BOX_COUNT,
  LEFT_SIDE_BOX_COUNT,
  RIGHT_SIDE_BOX_COUNT,
  TOTAL_FLOOR_BOXES,
  TOTAL_FLOOR_BULBS,
} from '@/constants/floorBoxesLayout';
import type { ChannelThermalLevels } from '@/engine/filamentThermal';
import { SceneCanvas } from '@/components/canvas/SceneCanvas';
import { createAcrylicCoverGeometry } from '@/components/canvas/FloorLightBoxesU';
import { sanitizeMouseDelta } from '@/components/canvas/CameraRig';

describe('floorBoxesLayout', () => {
  it('builds exactly 15 floor boxes (5 left + 4 front + 6 right) and 105 bulbs', () => {
    const { boxes, bulbs } = buildFloorBoxesLayout();

    expect(boxes).toHaveLength(TOTAL_FLOOR_BOXES);
    expect(bulbs).toHaveLength(TOTAL_FLOOR_BULBS);

    const leftBoxes = boxes.filter((b) => b.segment === 'left-side');
    const frontBoxes = boxes.filter((b) => b.segment === 'front-end');
    const rightBoxes = boxes.filter((b) => b.segment === 'right-side');

    expect(leftBoxes).toHaveLength(LEFT_SIDE_BOX_COUNT);
    expect(frontBoxes).toHaveLength(FRONT_END_BOX_COUNT);
    expect(rightBoxes).toHaveLength(RIGHT_SIDE_BOX_COUNT);

    // Open end of "U" faces -Z: front-end on Z=+12.5, left on X=-5.8, right on X=+5.8
    for (const box of frontBoxes) {
      expect(box.position[2]).toBe(12.5);
    }
    for (const box of leftBoxes) {
      expect(box.position[0]).toBe(-5.8);
    }
    for (const box of rightBoxes) {
      expect(box.position[0]).toBe(5.8);
    }

    // Tip-to-tip contiguous spacing (gap = 0, center-to-center === BOX_LENGTH_METERS === 2.90)
    for (let i = 1; i < leftBoxes.length; i += 1) {
      const dist = Math.abs(leftBoxes[i]!.position[2] - leftBoxes[i - 1]!.position[2]);
      expect(dist).toBeCloseTo(BOX_LENGTH_METERS, 3);
    }
    for (let i = 1; i < frontBoxes.length; i += 1) {
      const dist = Math.abs(frontBoxes[i]!.position[0] - frontBoxes[i - 1]!.position[0]);
      expect(dist).toBeCloseTo(BOX_LENGTH_METERS, 3);
    }
    for (let i = 1; i < rightBoxes.length; i += 1) {
      const dist = Math.abs(rightBoxes[i]!.position[2] - rightBoxes[i - 1]!.position[2]);
      expect(dist).toBeCloseTo(BOX_LENGTH_METERS, 3);
    }
  });

  it('assigns cyclic 4-channel wiring (bulbIndex % 4) across all 105 bulbs', () => {
    const { bulbs } = buildFloorBoxesLayout();

    bulbs.forEach((bulb, index) => {
      expect(bulb.bulbIndex).toBe(index);
      expect(bulb.channelIndex).toBe(index % 4);
    });
  });

  it('defines front (at audience chair eye height), operator (rear-right +X, -Z), and top camera presets', () => {
    expect(CAMERA_PRESETS.front.position[2]).toBeGreaterThan(0);
    expect(CAMERA_PRESETS.front.position[1]).toBeGreaterThanOrEqual(1.2);
    expect(CAMERA_PRESETS.front.position[1]).toBeLessThan(2.2);
    expect(CAMERA_PRESETS.operator.position[0]).toBeGreaterThan(0);
    expect(CAMERA_PRESETS.operator.position[2]).toBeLessThan(0);
    expect(CAMERA_PRESETS.top.position[1]).toBeGreaterThan(9.5);
    expect(CAMERA_PRESETS.top.position[1]).toBeLessThan(11.2);
  });

  it('sanitizes Windows PointerLock warp spikes in sanitizeMouseDelta', () => {
    expect(sanitizeMouseDelta(12, -8)).toEqual([12, -8]);
    expect(sanitizeMouseDelta(600, -450)).toEqual([0, 0]);
    expect(sanitizeMouseDelta(-95, 4)).toEqual([0, 0]);
    expect(sanitizeMouseDelta(Number.NaN, 5)).toEqual([0, 0]);
  });

  it('ends the last right-side box at least 2.5m ahead of the operator table front edge', () => {
    const { boxes } = buildFloorBoxesLayout();
    const rightBoxes = boxes.filter((b) => b.segment === 'right-side');
    const lastRightBox = rightBoxes[rightBoxes.length - 1]!;
    const lastRightBoxEndZ = lastRightBox.position[2] - BOX_LENGTH_METERS / 2;
    const operatorTableFrontEdgeZ = VENUE_DIMENSIONS.operatorTableZ + 1.4;

    expect(lastRightBoxEndZ - operatorTableFrontEdgeZ).toBeGreaterThanOrEqual(2.5);
  });
  it('builds a 3-quad (6 triangles / 18 vertices) open-sided Π acrylic cover geometry', () => {
    const geom = createAcrylicCoverGeometry();
    const posAttr = geom.getAttribute('position');
    expect(posAttr).toBeDefined();
    expect(posAttr.count).toBe(18);
    expect(posAttr.count / 3).toBe(6);
    geom.dispose();
  });
});

describe('SceneCanvas fallback', () => {
  it('renders accessible webgl-fallback cleanly in jsdom without WebGL', () => {
    const thermalLevelsRef: MutableRefObject<ChannelThermalLevels> = {
      current: [0, 0, 0, 0],
    };

    render(
      createElement(SceneCanvas, {
        thermalLevelsRef,
        activeCameraPreset: 'front',
        onManualCameraInteract: () => {},
      })
    );

    expect(screen.getByTestId('webgl-fallback')).toBeInTheDocument();
  });
});
