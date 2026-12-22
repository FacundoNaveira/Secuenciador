export const CHANNEL_COUNT = 4 as const;
export const MASK_ALL_OFF = 0b0000 as const;
export const MASK_ALL_ON = 0b1111 as const;
export const ADC_MIN = 0 as const;
export const ADC_MAX = 1023 as const;
export const FREEZE_ADC_THRESHOLD = 50 as const;
export const MIN_STEP_MS = 80 as const;
export const MAX_STEP_MS = 1500 as const;

export type PatternId = 'normal' | 'reverse' | 'bounce';

export interface SequencerEngineConfig {
  readonly enableFullOn: boolean;
}

export interface SequencerEngineInputs {
  readonly potAdc: number; // 0..1023 (clamped)
  readonly blackoutActive: boolean;
  readonly fullOnPressed: boolean;
  readonly nowMs: number;
}

export interface SequencerEngineState {
  readonly pattern: PatternId;
  readonly stepIndex: number;
  readonly lastStepChangeMs: number;
  readonly isFrozen: boolean;
  readonly currentIntervalMs: number;
  readonly logicalMask: number; // 0..15 (4 bits: bit0=CH1 .. bit3=CH4)
}

export const PATTERN_ORDER: readonly PatternId[] = [
  'normal',
  'reverse',
  'bounce',
] as const;

/**
 * Clamps an analog ADC reading to [0, 1023], returning 0 for non-finite inputs.
 */
export function clampAdc(value: number): number {
  if (!Number.isFinite(value)) {
    return ADC_MIN;
  }
  const rounded = Math.round(value);
  if (rounded < ADC_MIN) {
    return ADC_MIN;
  }
  if (rounded > ADC_MAX) {
    return ADC_MAX;
  }
  return rounded;
}

/**
 * Returns true when the potentiometer is in the Freeze zone (< 50 ADC).
 */
export function isPotentiometerFrozen(potAdc: number): boolean {
  return clampAdc(potAdc) < FREEZE_ADC_THRESHOLD;
}

/**
 * Computes the step interval in milliseconds using the exact integer formula
 * from firmware/secuenciador/sequencer_core.h.
 */
export function computeStepIntervalMs(potAdc: number): number {
  const clamped = clampAdc(potAdc);
  if (clamped <= FREEZE_ADC_THRESHOLD) {
    return MAX_STEP_MS;
  }

  const spanAdc = ADC_MAX - FREEZE_ADC_THRESHOLD;
  const deltaAdc = clamped - FREEZE_ADC_THRESHOLD;
  const spanMs = MAX_STEP_MS - MIN_STEP_MS;
  return MAX_STEP_MS - Math.floor((deltaAdc * spanMs) / spanAdc);
}

/**
 * Returns the number of steps in a given pattern (4 for normal/reverse, 6 for bounce).
 */
export function getPatternLength(pattern: PatternId): number {
  return pattern === 'bounce' ? 6 : 4;
}

/**
 * Computes the 4-bit logical mask for a pattern and step index using bit shifts.
 */
export function getPatternStepMask(pattern: PatternId, stepIndex: number): number {
  const safeIndex = Number.isFinite(stepIndex) ? Math.max(0, Math.floor(stepIndex)) : 0;
  let shift = 0;

  if (pattern === 'normal') {
    shift = safeIndex % 4;
  } else if (pattern === 'reverse') {
    shift = 3 - (safeIndex % 4);
  } else {
    const idx = safeIndex % 6;
    shift = idx < 4 ? idx : 6 - idx;
  }

  return (1 << shift) & MASK_ALL_ON;
}

/**
 * Returns the next pattern in the cycle: normal -> reverse -> bounce -> normal.
 */
export function nextPattern(current: PatternId): PatternId {
  const index = PATTERN_ORDER.indexOf(current);
  const nextIndex = index === -1 ? 0 : (index + 1) % PATTERN_ORDER.length;
  return PATTERN_ORDER[nextIndex] ?? 'normal';
}

/**
 * Formats a 4-bit mask from MSB (bit3=CH4) to LSB (bit0=CH1), e.g. 0b0001 -> "0001".
 */
export function formatMask4Bit(mask: number): string {
  const clean = Number.isFinite(mask) ? mask & MASK_ALL_ON : 0;
  let out = '';
  for (let bit = CHANNEL_COUNT - 1; bit >= 0; bit -= 1) {
    out += ((clean >> bit) & 1) === 1 ? '1' : '0';
  }
  return out;
}

/**
 * Returns a human-readable C bitwise expression representing the active output state.
 */
export function describeBitwiseExpression(
  state: SequencerEngineState,
  inputs: Pick<SequencerEngineInputs, 'blackoutActive' | 'fullOnPressed'>,
  config: SequencerEngineConfig
): string {
  if (config.enableFullOn && inputs.fullOnPressed) {
    return 'MASK_ALL_ON (0b1111) // Full On override';
  }
  if (inputs.blackoutActive) {
    return 'MASK_ALL_OFF (0b0000) // Blackout';
  }

  const mask = state.logicalMask & MASK_ALL_ON;
  for (let ch = 0; ch < CHANNEL_COUNT; ch += 1) {
    if (((mask >> ch) & 1) === 1) {
      return `(1 << ${ch}) & 0x0F // CH${ch + 1}`;
    }
  }
  return '0x00';
}

/**
 * Checks whether a specific channel (0..3) is active in the 4-bit mask.
 */
export function isChannelActive(mask: number, channelIndex: 0 | 1 | 2 | 3): boolean {
  return ((mask >> channelIndex) & 1) === 1;
}

/**
 * Creates the initial state matching sequencerInit in C++ (all outputs off until first update).
 */
export function createInitialSequencerState(nowMs = 0): SequencerEngineState {
  const safeNow = Number.isFinite(nowMs) ? nowMs : 0;
  return {
    pattern: 'normal',
    stepIndex: 0,
    lastStepChangeMs: safeNow,
    isFrozen: false,
    currentIntervalMs: MAX_STEP_MS,
    logicalMask: MASK_ALL_OFF,
  };
}

/**
 * Cycles to the next pattern and resets stepIndex to 0, matching button press in C++.
 */
export function cycleSequencerPattern(
  state: SequencerEngineState,
  nowMs: number
): SequencerEngineState {
  const safeNow = Number.isFinite(nowMs) ? nowMs : state.lastStepChangeMs;
  const pattern = nextPattern(state.pattern);
  return {
    ...state,
    pattern,
    stepIndex: 0,
    lastStepChangeMs: safeNow,
    logicalMask: getPatternStepMask(pattern, 0),
  };
}

/**
 * Advances the sequencer state immutably for the current timestamp and inputs.
 * Priority: Full On (if enabled) > Blackout > Pattern sequence.
 */
export function stepSequencerEngine(
  state: SequencerEngineState,
  config: SequencerEngineConfig,
  inputs: SequencerEngineInputs
): SequencerEngineState {
  const potAdc = clampAdc(inputs.potAdc);
  const nowMs = Number.isFinite(inputs.nowMs) ? inputs.nowMs : state.lastStepChangeMs;
  const wasFrozen = state.isFrozen;
  const isFrozen = isPotentiometerFrozen(potAdc);
  const currentIntervalMs = computeStepIntervalMs(potAdc);

  let stepIndex = state.stepIndex;
  let lastStepChangeMs = state.lastStepChangeMs;

  if (isFrozen) {
    lastStepChangeMs = nowMs;
  } else {
    if (wasFrozen) {
      lastStepChangeMs = nowMs;
    }
    if (nowMs - lastStepChangeMs >= currentIntervalMs) {
      stepIndex = (stepIndex + 1) % getPatternLength(state.pattern);
      lastStepChangeMs = nowMs;
    }
  }

  let logicalMask: number;
  if (config.enableFullOn && inputs.fullOnPressed) {
    logicalMask = MASK_ALL_ON;
  } else if (inputs.blackoutActive) {
    logicalMask = MASK_ALL_OFF;
  } else {
    logicalMask = getPatternStepMask(state.pattern, stepIndex);
  }

  return {
    pattern: state.pattern,
    stepIndex,
    lastStepChangeMs,
    isFrozen,
    currentIntervalMs,
    logicalMask,
  };
}
