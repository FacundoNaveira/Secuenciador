export type ChannelThermalLevels = readonly [number, number, number, number];

export interface FilamentThermalConfig {
  readonly riseTauMs: number; // default 16
  readonly decayTauMs: number; // default 38
}

export const DEFAULT_FILAMENT_CONFIG: FilamentThermalConfig = {
  riseTauMs: 16,
  decayTauMs: 38,
};

function clamp01(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  if (value <= 0) {
    return 0;
  }
  if (value >= 1) {
    return 1;
  }
  return value;
}

/**
 * Advances incandescent filament thermal inertia for all 4 channels.
 * Fast rise (riseTauMs) and slower warm decay (decayTauMs).
 */
export function stepFilamentThermalLevels(
  previousLevels: ChannelThermalLevels,
  logicalMask: number,
  deltaMs: number,
  config: FilamentThermalConfig = DEFAULT_FILAMENT_CONFIG
): ChannelThermalLevels {
  if (!Number.isFinite(deltaMs) || deltaMs <= 0) {
    return [
      clamp01(previousLevels[0]),
      clamp01(previousLevels[1]),
      clamp01(previousLevels[2]),
      clamp01(previousLevels[3]),
    ];
  }

  const clampedDelta = Math.min(deltaMs, 1000);
  const riseTau = Math.max(1, config.riseTauMs);
  const decayTau = Math.max(1, config.decayTauMs);

  const nextLevels: [number, number, number, number] = [0, 0, 0, 0];

  for (let ch = 0; ch < 4; ch += 1) {
    const prev = clamp01(previousLevels[ch] ?? 0);
    const target = ((logicalMask >> ch) & 1) === 1 ? 1 : 0;
    const tau = target > prev ? riseTau : decayTau;
    const alpha = 1 - Math.exp(-clampedDelta / tau);
    let next = prev + (target - prev) * alpha;

    if (target === 0 && next < 0.02) {
      next = 0;
    } else if (target === 1 && next > 0.998) {
      next = 1;
    }

    nextLevels[ch] = clamp01(next);
  }

  return nextLevels;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Maps a normalized filament thermal level [0..1] to warm incandescent RGB [0..1].
 * 0.0  -> dark unlit bulb [0.014, 0.014, 0.018]
 * 0.35 -> amber/orange ember [0.85, 0.34, 0.04]
 * 1.0  -> vibrant warm yellow-orange incandescent filament [1.0, 0.66, 0.14]
 */
export function filamentLevelToRgb(level: number): readonly [number, number, number] {
  const t = clamp01(level);

  const off: readonly [number, number, number] = [0.014, 0.014, 0.018];
  const ember: readonly [number, number, number] = [0.85, 0.34, 0.04];
  const hot: readonly [number, number, number] = [1.0, 0.66, 0.14];

  const pivot = 0.35;
  if (t <= pivot) {
    const localT = t / pivot;
    return [
      lerp(off[0], ember[0], localT),
      lerp(off[1], ember[1], localT),
      lerp(off[2], ember[2], localT),
    ];
  }

  const localT = (t - pivot) / (1 - pivot);
  return [
    lerp(ember[0], hot[0], localT),
    lerp(ember[1], hot[1], localT),
    lerp(ember[2], hot[2], localT),
  ];
}
