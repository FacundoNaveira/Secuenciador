import { describe, expect, it } from 'vitest';
import {
  ADC_MAX,
  ADC_MIN,
  FREEZE_ADC_THRESHOLD,
  MASK_ALL_OFF,
  MASK_ALL_ON,
  MAX_STEP_MS,
  MIN_STEP_MS,
  clampAdc,
  computeStepIntervalMs,
  createInitialSequencerState,
  cycleSequencerPattern,
  describeBitwiseExpression,
  formatMask4Bit,
  getPatternLength,
  getPatternStepMask,
  isChannelActive,
  isPotentiometerFrozen,
  nextPattern,
  stepSequencerEngine,
} from '@/engine/sequencerBitEngine';
import {
  DEFAULT_FILAMENT_CONFIG,
  filamentLevelToRgb,
  stepFilamentThermalLevels,
} from '@/engine/filamentThermal';
import {
  isWebSerialSupported,
  parseArduinoTelemetryLine,
} from '@/engine/serialBridge';

describe('sequencerBitEngine (1:1 C++ parity)', () => {
  it('clamps ADC values including NaN and out-of-range numbers', () => {
    expect(clampAdc(Number.NaN)).toBe(ADC_MIN);
    expect(clampAdc(-50)).toBe(ADC_MIN);
    expect(clampAdc(9999)).toBe(ADC_MAX);
    expect(clampAdc(512.4)).toBe(512);
  });

  it('matches Freeze zone (< 50) and interval formula at ADC=0, 49, 50, 512, 1023', () => {
    expect(isPotentiometerFrozen(0)).toBe(true);
    expect(isPotentiometerFrozen(49)).toBe(true);
    expect(isPotentiometerFrozen(FREEZE_ADC_THRESHOLD)).toBe(false);

    expect(computeStepIntervalMs(0)).toBe(MAX_STEP_MS);
    expect(computeStepIntervalMs(49)).toBe(MAX_STEP_MS);
    expect(computeStepIntervalMs(50)).toBe(1500);
    expect(computeStepIntervalMs(1023)).toBe(MIN_STEP_MS);
    // C++: 1500 - ((512 - 50) * 1420) / 973 = 1500 - floor(656040 / 973) = 1500 - 674 = 826
    expect(computeStepIntervalMs(512)).toBe(826);
  });

  it('generates exact bit-shifted masks for normal, reverse, and bounce', () => {
    expect(getPatternLength('normal')).toBe(4);
    expect(getPatternLength('reverse')).toBe(4);
    expect(getPatternLength('bounce')).toBe(6);

    expect([0, 1, 2, 3].map((i) => formatMask4Bit(getPatternStepMask('normal', i)))).toEqual([
      '0001',
      '0010',
      '0100',
      '1000',
    ]);

    expect([0, 1, 2, 3].map((i) => formatMask4Bit(getPatternStepMask('reverse', i)))).toEqual([
      '1000',
      '0100',
      '0010',
      '0001',
    ]);

    expect(
      [0, 1, 2, 3, 4, 5].map((i) => formatMask4Bit(getPatternStepMask('bounce', i)))
    ).toEqual(['0001', '0010', '0100', '1000', '0100', '0010']);
  });

  it('cycles patterns in order and resets stepIndex to 0', () => {
    expect(nextPattern('normal')).toBe('reverse');
    expect(nextPattern('reverse')).toBe('bounce');
    expect(nextPattern('bounce')).toBe('normal');

    let state = createInitialSequencerState(0);
    state = stepSequencerEngine(
      state,
      { enableFullOn: true },
      { potAdc: 1023, blackoutActive: false, fullOnPressed: false, nowMs: 100 }
    );
    expect(state.stepIndex).toBe(1);

    const cycled = cycleSequencerPattern(state, 150);
    expect(cycled.pattern).toBe('reverse');
    expect(cycled.stepIndex).toBe(0);
    expect(cycled.logicalMask).toBe(0b1000);
  });

  it('enforces priority Full On > Blackout > Sequence and respects enableFullOn=false', () => {
    const initial = createInitialSequencerState(0);

    const fullOnWins = stepSequencerEngine(
      initial,
      { enableFullOn: true },
      { potAdc: 512, blackoutActive: true, fullOnPressed: true, nowMs: 10 }
    );
    expect(fullOnWins.logicalMask).toBe(MASK_ALL_ON);
    expect(formatMask4Bit(fullOnWins.logicalMask)).toBe('1111');

    const fullOnDisabled = stepSequencerEngine(
      initial,
      { enableFullOn: false },
      { potAdc: 512, blackoutActive: true, fullOnPressed: true, nowMs: 10 }
    );
    expect(fullOnDisabled.logicalMask).toBe(MASK_ALL_OFF);
    expect(formatMask4Bit(fullOnDisabled.logicalMask)).toBe('0000');
  });

  it('holds stepIndex in Freeze zone and avoids jump when exiting Freeze', () => {
    let state = createInitialSequencerState(0);
    state = stepSequencerEngine(
      state,
      { enableFullOn: true },
      { potAdc: 20, blackoutActive: false, fullOnPressed: false, nowMs: 5000 }
    );
    expect(state.isFrozen).toBe(true);
    expect(state.stepIndex).toBe(0);
    expect(state.lastStepChangeMs).toBe(5000);

    // Exiting Freeze at 5010ms should not immediately advance step
    state = stepSequencerEngine(
      state,
      { enableFullOn: true },
      { potAdc: 1023, blackoutActive: false, fullOnPressed: false, nowMs: 5010 }
    );
    expect(state.isFrozen).toBe(false);
    expect(state.stepIndex).toBe(0);
    expect(isChannelActive(state.logicalMask, 0)).toBe(true);
    expect(
      describeBitwiseExpression(
        state,
        { blackoutActive: false, fullOnPressed: false },
        { enableFullOn: true }
      )
    ).toContain('(1 << 0)');
  });
});

describe('filamentThermal', () => {
  it('models asymmetric rise (>0.85 in 80ms) and warm decay (0.55..0.75 at 80ms, 0 after ~1500ms)', () => {
    let levels = stepFilamentThermalLevels([0, 0, 0, 0], 0b0001, 80, DEFAULT_FILAMENT_CONFIG);
    expect(levels[0]).toBeGreaterThan(0.85);
    expect(levels[1]).toBe(0);

    // Turn off channel 1 and let it decay for 80ms from 1.0
    levels = stepFilamentThermalLevels([1, 0, 0, 0], 0b0000, 80, DEFAULT_FILAMENT_CONFIG);
    expect(levels[0]).toBeGreaterThan(0.55);
    expect(levels[0]).toBeLessThan(0.75);

    // After 1500ms in two steps (capped at 1000ms per call), should decay to 0
    levels = stepFilamentThermalLevels(levels, 0b0000, 800, DEFAULT_FILAMENT_CONFIG);
    levels = stepFilamentThermalLevels(levels, 0b0000, 800, DEFAULT_FILAMENT_CONFIG);
    expect(levels[0]).toBe(0);
  });

  it('ignores non-positive or huge deltaMs safely and maps RGB', () => {
    const unchanged = stepFilamentThermalLevels([0.5, 0, 0, 0], 0b0000, -10);
    expect(unchanged[0]).toBe(0.5);

    const capped = stepFilamentThermalLevels([0, 0, 0, 0], 0b0001, 30000);
    expect(capped[0]).toBeGreaterThan(0.99);
    expect(Number.isNaN(capped[0])).toBe(false);

    const rgbOff = filamentLevelToRgb(0);
    const rgbHot = filamentLevelToRgb(1);
    expect(rgbOff[0]).toBeCloseTo(0.08, 2);
    expect(rgbHot[0]).toBeCloseTo(1.0, 2);
    expect(rgbHot[2]).toBeCloseTo(0.56, 2);
  });
});

describe('serialBridge', () => {
  it('detects Web Serial availability cleanly', () => {
    expect(typeof isWebSerialSupported()).toBe('boolean');
  });

  it('parses valid Arduino telemetry lines for all 3 patterns', () => {
    expect(parseArduinoTelemetryLine('MASK:0001 PAT:0 INT:1500 FRZ:0\r\n')).toEqual({
      logicalMask: 0b0001,
      pattern: 'normal',
      intervalMs: 1500,
      isFrozen: false,
    });
    expect(parseArduinoTelemetryLine('MASK:1000 PAT:1 INT:420 FRZ:0')).toEqual({
      logicalMask: 0b1000,
      pattern: 'reverse',
      intervalMs: 420,
      isFrozen: false,
    });
    expect(parseArduinoTelemetryLine('MASK:1111 PAT:2 INT:80 FRZ:1')).toEqual({
      logicalMask: 0b1111,
      pattern: 'bounce',
      intervalMs: 80,
      isFrozen: true,
    });
  });

  it('returns null on malformed or empty telemetry lines', () => {
    expect(parseArduinoTelemetryLine('')).toBeNull();
    expect(parseArduinoTelemetryLine('MASK:00')).toBeNull();
    expect(parseArduinoTelemetryLine('MASK:0002 PAT:0 INT:100 FRZ:0')).toBeNull();
    expect(parseArduinoTelemetryLine('MASK:0001 PAT:9 INT:100 FRZ:0')).toBeNull();
  });
});
