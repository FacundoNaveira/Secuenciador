import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import {
  PATTERN_LABELS,
  SequencerConsoleHUD,
} from '@/components/hud/SequencerConsoleHUD';
import { CameraPresetBar } from '@/components/hud/CameraPresetBar';
import { createInitialSequencerState } from '@/engine/sequencerBitEngine';

describe('SequencerConsoleHUD', () => {
  it('renders Freeze badge when isFrozen is true and ms badge when active', () => {
    const frozenState = {
      ...createInitialSequencerState(0),
      isFrozen: true,
      currentIntervalMs: 1500,
      logicalMask: 0b0001,
    };

    const { rerender } = render(
      <SequencerConsoleHUD
        engineState={frozenState}
        potAdc={15}
        blackoutActive={false}
        fullOnPressed={false}
        enableFullOn={true}
        bitwiseExpression="(1 << 0) & 0x0F // CH1"
        webSerialAvailable={false}
        onPotAdcChange={vi.fn()}
        onToggleBlackout={vi.fn()}
        onFullOnPressChange={vi.fn()}
        onToggleEnableFullOn={vi.fn()}
        onCyclePattern={vi.fn()}
      />
    );

    expect(screen.getByTestId('speed-status-badge')).toHaveTextContent(
      'FREEZE (Quieto)'
    );
    expect(screen.getByTestId('binary-mask-display')).toHaveTextContent('0001');
    expect(screen.getByTestId('channel-led-0')).toHaveAttribute(
      'data-active',
      'true'
    );
    expect(screen.getByTestId('channel-led-1')).toHaveAttribute(
      'data-active',
      'false'
    );

    const activeState = {
      ...frozenState,
      isFrozen: false,
      currentIntervalMs: 80,
      logicalMask: 0b1111,
    };

    rerender(
      <SequencerConsoleHUD
        engineState={activeState}
        potAdc={1023}
        blackoutActive={false}
        fullOnPressed={true}
        enableFullOn={true}
        bitwiseExpression="MASK_ALL_ON (0b1111)"
        webSerialAvailable={true}
        onPotAdcChange={vi.fn()}
        onToggleBlackout={vi.fn()}
        onFullOnPressChange={vi.fn()}
        onToggleEnableFullOn={vi.fn()}
        onCyclePattern={vi.fn()}
      />
    );

    expect(screen.getByTestId('speed-status-badge')).toHaveTextContent('80 ms');
    expect(screen.getByTestId('binary-mask-display')).toHaveTextContent('1111');
  });

  it('handles Full On momentary pointer down/leave and enableFullOn lock', () => {
    const onFullOnPressChange = vi.fn();
    const onToggleEnableFullOn = vi.fn();

    const { rerender } = render(
      <SequencerConsoleHUD
        engineState={createInitialSequencerState(0)}
        potAdc={420}
        blackoutActive={false}
        fullOnPressed={false}
        enableFullOn={true}
        bitwiseExpression="(1 << 0) & 0x0F // CH1"
        webSerialAvailable={false}
        onPotAdcChange={vi.fn()}
        onToggleBlackout={vi.fn()}
        onFullOnPressChange={onFullOnPressChange}
        onToggleEnableFullOn={onToggleEnableFullOn}
        onCyclePattern={vi.fn()}
      />
    );

    const fullOnBtn = screen.getByTestId('btn-full-on');
    fireEvent.pointerDown(fullOnBtn);
    expect(onFullOnPressChange).toHaveBeenCalledWith(true);

    fireEvent.pointerLeave(fullOnBtn);
    expect(onFullOnPressChange).toHaveBeenCalledWith(false);

    fireEvent.click(screen.getByTestId('toggle-enable-full-on'));
    expect(onToggleEnableFullOn).toHaveBeenCalledTimes(1);

    rerender(
      <SequencerConsoleHUD
        engineState={createInitialSequencerState(0)}
        potAdc={420}
        blackoutActive={false}
        fullOnPressed={false}
        enableFullOn={false}
        bitwiseExpression="(1 << 0) & 0x0F // CH1"
        webSerialAvailable={false}
        onPotAdcChange={vi.fn()}
        onToggleBlackout={vi.fn()}
        onFullOnPressChange={onFullOnPressChange}
        onToggleEnableFullOn={onToggleEnableFullOn}
        onCyclePattern={vi.fn()}
      />
    );

    expect(screen.getByTestId('btn-full-on')).toBeDisabled();
  });

  it('displays current pattern label and fires cycle/blackout callbacks', () => {
    const onCyclePattern = vi.fn();
    const onToggleBlackout = vi.fn();
    const state = {
      ...createInitialSequencerState(0),
      pattern: 'bounce' as const,
    };

    render(
      <SequencerConsoleHUD
        engineState={state}
        potAdc={420}
        blackoutActive={true}
        fullOnPressed={false}
        enableFullOn={true}
        bitwiseExpression="MASK_ALL_OFF (0b0000)"
        webSerialAvailable={false}
        onPotAdcChange={vi.fn()}
        onToggleBlackout={onToggleBlackout}
        onFullOnPressChange={vi.fn()}
        onToggleEnableFullOn={vi.fn()}
        onCyclePattern={onCyclePattern}
      />
    );

    expect(screen.getByTestId('btn-cycle-pattern')).toHaveTextContent(
      PATTERN_LABELS.bounce
    );
    expect(screen.getByTestId('btn-blackout')).toHaveAttribute(
      'aria-pressed',
      'true'
    );

    fireEvent.click(screen.getByTestId('btn-cycle-pattern'));
    expect(onCyclePattern).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('btn-blackout'));
    expect(onToggleBlackout).toHaveBeenCalledTimes(1);
  });
});

describe('CameraPresetBar', () => {
  it('selects camera presets, toggles florones, and toggles ambient work lights', () => {
    const onSelectPreset = vi.fn();
    const onToggleAmbientWorkLights = vi.fn();
    const onToggleFlorones = vi.fn();

    render(
      <CameraPresetBar
        activePreset="front"
        showAmbientWorkLights={false}
        floronesEnabled={true}
        onSelectPreset={onSelectPreset}
        onToggleAmbientWorkLights={onToggleAmbientWorkLights}
        onToggleFlorones={onToggleFlorones}
      />
    );

    fireEvent.click(screen.getByTestId('camera-preset-operator'));
    expect(onSelectPreset).toHaveBeenCalledWith('operator');

    fireEvent.click(screen.getByTestId('camera-preset-top'));
    expect(onSelectPreset).toHaveBeenCalledWith('top');

    const floronesBtn = screen.getByTestId('toggle-florones');
    expect(floronesBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(floronesBtn);
    expect(onToggleFlorones).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByTestId('toggle-work-lights'));
    expect(onToggleAmbientWorkLights).toHaveBeenCalledTimes(1);

    expect(screen.getByTestId('camera-controls-hint')).toHaveTextContent(
      'WASD / Flechas + Q/E'
    );
  });
});
