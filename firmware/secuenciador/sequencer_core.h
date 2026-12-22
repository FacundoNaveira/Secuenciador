#ifndef SEQUENCER_CORE_H
#define SEQUENCER_CORE_H

#include <stdint.h>

namespace sequencer {

constexpr uint8_t CHANNEL_COUNT = 4;
constexpr uint8_t MASK_ALL_OFF = 0x00; // 0b0000
constexpr uint8_t MASK_ALL_ON  = 0x0F; // 0b1111

constexpr uint16_t ADC_MIN = 0;
constexpr uint16_t ADC_MAX = 1023;
constexpr uint16_t FREEZE_ADC_THRESHOLD = 50; // < 50 => Freeze (primer ~5%)

constexpr uint16_t MIN_STEP_MS = 80;   // Velocidad maxima (ADC = 1023)
constexpr uint16_t MAX_STEP_MS = 1500; // Velocidad minima activa (ADC = 50)
constexpr uint16_t DEBOUNCE_MS = 35;

enum PatternMode : uint8_t {
  PATTERN_NORMAL  = 0, // 0001 -> 0010 -> 0100 -> 1000 (4 pasos)
  PATTERN_REVERSE = 1, // 1000 -> 0100 -> 0010 -> 0001 (4 pasos)
  PATTERN_BOUNCE  = 2, // 0001 -> 0010 -> 0100 -> 1000 -> 0100 -> 0010 (6 pasos)
  PATTERN_COUNT   = 3
};

struct SequencerConfig {
  bool enableFullOn;
  bool activeLowOutputs;
  uint16_t debounceMs;
};

struct SequencerInputs {
  uint16_t potAdc;           // Rango esperado 0..1023 (clampear si > 1023)
  bool blackoutActive;       // true cuando la llave Blackout esta activa
  bool fullOnPressed;        // true mientras se presiona el pulsador Full On
  bool patternButtonPressed; // true mientras se presiona el pulsador Patron
  uint32_t nowMs;            // Timestamp actual de millis()
};

struct SequencerState {
  PatternMode pattern;
  uint8_t stepIndex;              // Indice dentro del patron actual (0..3 o 0..5)
  uint32_t lastStepChangeMs;      // Ultimo avance de paso
  bool isFrozen;                  // true cuando potAdc < FREEZE_ADC_THRESHOLD
  uint16_t currentIntervalMs;     // Intervalo calculado en ms (MAX_STEP_MS si frozen)
  uint8_t logicalMask;            // Mascara logica de 4 bits (bit0=CH1 .. bit3=CH4)
  bool lastPatternRawPressed;     // Estado crudo previo del boton de patron
  bool debouncedPatternPressed;   // Estado estable del boton de patron
  uint32_t lastPatternDebounceMs; // Timestamp del ultimo cambio crudo del boton
};

inline bool isPotentiometerFrozen(uint16_t potAdc) {
  return potAdc < FREEZE_ADC_THRESHOLD;
}

inline uint16_t computeStepIntervalMs(uint16_t potAdc) {
  const uint16_t clamped = (potAdc > ADC_MAX) ? ADC_MAX : potAdc;
  if (clamped <= FREEZE_ADC_THRESHOLD) {
    return MAX_STEP_MS;
  }

  // Aritmetica entera en 32 bits para evitar overflow en AVR de 16 bits (973 * 1420 > 65535).
  const uint32_t spanAdc = static_cast<uint32_t>(ADC_MAX - FREEZE_ADC_THRESHOLD);
  const uint32_t deltaAdc = static_cast<uint32_t>(clamped - FREEZE_ADC_THRESHOLD);
  const uint32_t spanMs = static_cast<uint32_t>(MAX_STEP_MS - MIN_STEP_MS);
  return static_cast<uint16_t>(MAX_STEP_MS - ((deltaAdc * spanMs) / spanAdc));
}

inline uint8_t patternLength(PatternMode mode) {
  return (mode == PATTERN_BOUNCE) ? 6U : 4U;
}

inline uint8_t patternStepMask(PatternMode mode, uint8_t stepIndex) {
  uint8_t shift = 0U;
  if (mode == PATTERN_NORMAL) {
    shift = static_cast<uint8_t>(stepIndex % 4U);
  } else if (mode == PATTERN_REVERSE) {
    shift = static_cast<uint8_t>(3U - (stepIndex % 4U));
  } else {
    const uint8_t idx = static_cast<uint8_t>(stepIndex % 6U);
    shift = (idx < 4U) ? idx : static_cast<uint8_t>(6U - idx);
  }
  return static_cast<uint8_t>((1U << shift) & MASK_ALL_ON);
}

inline uint8_t applyOutputPolarity(uint8_t logicalMask, bool activeLow) {
  const uint8_t clean = static_cast<uint8_t>(logicalMask & MASK_ALL_ON);
  if (activeLow) {
    return static_cast<uint8_t>((~clean) & MASK_ALL_ON);
  }
  return clean;
}

inline void sequencerInit(SequencerState& state, uint32_t nowMs) {
  state.pattern = PATTERN_NORMAL;
  state.stepIndex = 0U;
  state.lastStepChangeMs = nowMs;
  state.isFrozen = false;
  state.currentIntervalMs = MAX_STEP_MS;
  state.logicalMask = MASK_ALL_OFF;
  state.lastPatternRawPressed = false;
  state.debouncedPatternPressed = false;
  state.lastPatternDebounceMs = nowMs;
}

inline uint8_t sequencerUpdate(
  SequencerState& state,
  const SequencerConfig& config,
  const SequencerInputs& inputs
) {
  if (inputs.patternButtonPressed != state.lastPatternRawPressed) {
    state.lastPatternRawPressed = inputs.patternButtonPressed;
    state.lastPatternDebounceMs = inputs.nowMs;
  }

  if ((static_cast<uint32_t>(inputs.nowMs - state.lastPatternDebounceMs) >= config.debounceMs) &&
      (state.debouncedPatternPressed != inputs.patternButtonPressed)) {
    state.debouncedPatternPressed = inputs.patternButtonPressed;
    if (state.debouncedPatternPressed) {
      state.pattern = static_cast<PatternMode>((static_cast<uint8_t>(state.pattern) + 1U) % PATTERN_COUNT);
      state.stepIndex = 0U;
      state.lastStepChangeMs = inputs.nowMs;
    }
  }

  const bool wasFrozen = state.isFrozen;
  state.isFrozen = isPotentiometerFrozen(inputs.potAdc);
  state.currentIntervalMs = computeStepIntervalMs(inputs.potAdc);

  if (state.isFrozen) {
    // Evita saltos acumulados al salir de la zona Freeze.
    state.lastStepChangeMs = inputs.nowMs;
  } else {
    if (wasFrozen) {
      state.lastStepChangeMs = inputs.nowMs;
    }
    if (static_cast<uint32_t>(inputs.nowMs - state.lastStepChangeMs) >= state.currentIntervalMs) {
      state.stepIndex = static_cast<uint8_t>((state.stepIndex + 1U) % patternLength(state.pattern));
      state.lastStepChangeMs = inputs.nowMs;
    }
  }

  if (config.enableFullOn && inputs.fullOnPressed) {
    state.logicalMask = MASK_ALL_ON;
  } else if (inputs.blackoutActive) {
    state.logicalMask = MASK_ALL_OFF;
  } else {
    state.logicalMask = patternStepMask(state.pattern, state.stepIndex);
  }

  return state.logicalMask;
}

} // namespace sequencer

#endif
