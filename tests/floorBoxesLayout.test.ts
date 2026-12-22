import { createElement, type MutableRefObject } from 'react';
import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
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

    // Open end of "U" faces -Z: front-end has Z > 0, left has X < 0, right has X > 0
    for (const box of frontBoxes) {
      expect(box.position[2]).toBeGreaterThan(0);
    }
    for (const box of leftBoxes) {
      expect(box.position[0]).toBeLessThan(0);
    }
    for (const box of rightBoxes) {
      expect(box.position[0]).toBeGreaterThan(0);
    }
  });

  it('assigns cyclic 4-channel wiring (bulbIndex % 4) across all 105 bulbs', () => {
    const { bulbs } = buildFloorBoxesLayout();

    bulbs.forEach((bulb, index) => {
      expect(bulb.bulbIndex).toBe(index);
      expect(bulb.channelIndex).toBe(index % 4);
    });
  });

  it('defines front, operator (rear-right +X, -Z), and top camera presets', () => {
    expect(CAMERA_PRESETS.front.position[2]).toBeGreaterThan(0);
    expect(CAMERA_PRESETS.operator.position[0]).toBeGreaterThan(0);
    expect(CAMERA_PRESETS.operator.position[2]).toBeLessThan(0);
    expect(CAMERA_PRESETS.top.position[1]).toBeGreaterThan(20);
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
