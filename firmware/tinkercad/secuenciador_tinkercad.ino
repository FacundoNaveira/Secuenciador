#include <Arduino.h>

// ============================================================================
// Motor Logico Puro (1:1 con firmware/secuenciador/sequencer_core.h)
// Encapsulado en struct SequencerCore para compatibilidad total con
// arduino-builder AVR 1.8.8 (Tinkercad) sin hoisting de prototipos.
// ============================================================================
struct SequencerCore {
  static const uint8_t CHANNEL_COUNT = 4;
  static const uint8_t MASK_ALL_OFF = 0x00; // 0b0000
  static const uint8_t MASK_ALL_ON  = 0x0F; // 0b1111

  static const uint16_t ADC_MIN = 0;
  static const uint16_t ADC_MAX = 1023;
  static const uint16_t FREEZE_ADC_THRESHOLD = 50; // < 50 => Freeze (primer ~5%)

  static const uint16_t MIN_STEP_MS = 80;   // Velocidad maxima (ADC = 1023)
  static const uint16_t MAX_STEP_MS = 1500; // Velocidad minima activa (ADC = 50)
  static const uint16_t DEBOUNCE_MS = 35;

  enum PatternMode : uint8_t {
    PATTERN_NORMAL  = 0, // 0001 -> 0010 -> 0100 -> 1000 (4 pasos)
    PATTERN_REVERSE = 1, // 1000 -> 0100 -> 0010 -> 0001 (4 pasos)
    PATTERN_BOUNCE  = 2, // 0001 -> 0010 -> 0100 -> 1000 -> 0100 -> 0010 (6 pasos)
    PATTERN_COUNT   = 3
  };

  struct Config {
    bool enableFullOn;
    bool activeLowOutputs;
    uint16_t debounceMs;
  };

  struct Inputs {
    uint16_t potAdc;           // Rango esperado 0..1023 (clampear si > 1023)
    bool blackoutActive;       // true cuando la llave Blackout esta activa
    bool fullOnPressed;        // true mientras se presiona el pulsador Full On
    bool patternButtonPressed; // true mientras se presiona el pulsador Patron
    uint32_t nowMs;            // Timestamp actual de millis()
  };

  struct State {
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

  static bool isPotentiometerFrozen(uint16_t potAdc) {
    return potAdc < FREEZE_ADC_THRESHOLD;
  }

  static uint16_t computeStepIntervalMs(uint16_t potAdc) {
    const uint16_t clamped = (potAdc > ADC_MAX) ? ADC_MAX : potAdc;
    if (clamped <= FREEZE_ADC_THRESHOLD) {
      return MAX_STEP_MS;
    }

    const uint32_t spanAdc = static_cast<uint32_t>(ADC_MAX - FREEZE_ADC_THRESHOLD);
    const uint32_t deltaAdc = static_cast<uint32_t>(clamped - FREEZE_ADC_THRESHOLD);
    const uint32_t spanMs = static_cast<uint32_t>(MAX_STEP_MS - MIN_STEP_MS);
    return static_cast<uint16_t>(MAX_STEP_MS - ((deltaAdc * spanMs) / spanAdc));
  }

  static uint8_t patternLength(PatternMode mode) {
    return (mode == PATTERN_BOUNCE) ? 6U : 4U;
  }

  static uint8_t patternStepMask(PatternMode mode, uint8_t stepIndex) {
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

  static uint8_t applyOutputPolarity(uint8_t logicalMask, bool activeLow) {
    const uint8_t clean = static_cast<uint8_t>(logicalMask & MASK_ALL_ON);
    if (activeLow) {
      return static_cast<uint8_t>((~clean) & MASK_ALL_ON);
    }
    return clean;
  }

  static void init(State& state, uint32_t nowMs) {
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

  static uint8_t update(State& state, const Config& config, const Inputs& inputs) {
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
};

// ============================================================================
// Pinout Oficial Club Fortin Barracas (Arduino Uno / Nano)
// ============================================================================
static const uint8_t PIN_CH1 = 2; // D2 -> bit 0 (0001)
static const uint8_t PIN_CH2 = 3; // D3 -> bit 1 (0010)
static const uint8_t PIN_CH3 = 4; // D4 -> bit 2 (0100)
static const uint8_t PIN_CH4 = 5; // D5 -> bit 3 (1000)

static const uint8_t CHANNEL_PINS[4] = { PIN_CH1, PIN_CH2, PIN_CH3, PIN_CH4 };

static const uint8_t PIN_POT_SPEED    = A0; // Potenciometro 10kOhm (5V - A0 - GND)
static const uint8_t PIN_SW_BLACKOUT  = 6;  // D6 (INPUT_PULLUP: cerrado a GND = Blackout activo)
static const uint8_t PIN_BTN_FULL_ON  = 7;  // D7 (INPUT_PULLUP: pulsado a GND = Full On momentaneo)
static const uint8_t PIN_BTN_PATTERN  = 8;  // D8 (INPUT_PULLUP: pulsado a GND = Ciclar patron)

// Configuracion de Seguridad Electrica
static const bool ENABLE_FULL_ON     = true;  // En Tinkercad true; en 220V real validar termica primero
static const bool ACTIVE_LOW_OUTPUTS = false; // false = HIGH enciende (LEDs Tinkercad / SSR DC+); true para modulos rele active-low
static const bool ENABLE_SERIAL_LOG  = true;  // Telemetria no bloqueante cada cambio de mascara/patron (9600 baud)

static const SequencerCore::Config gConfig = {
  ENABLE_FULL_ON,
  ACTIVE_LOW_OUTPUTS,
  SequencerCore::DEBOUNCE_MS
};

static SequencerCore::State gState;
static uint8_t gLastLoggedMask = 0xFF;
static SequencerCore::PatternMode gLastLoggedPattern = SequencerCore::PATTERN_COUNT;
static bool gLastLoggedFrozen = false;

void logStateIfChanged(uint8_t logicalMask) {
  if (!ENABLE_SERIAL_LOG) {
    return;
  }
  if (logicalMask == gLastLoggedMask &&
      gState.pattern == gLastLoggedPattern &&
      gState.isFrozen == gLastLoggedFrozen) {
    return;
  }

  gLastLoggedMask = logicalMask;
  gLastLoggedPattern = gState.pattern;
  gLastLoggedFrozen = gState.isFrozen;

  Serial.print("MASK:");
  for (int8_t bit = 3; bit >= 0; --bit) {
    Serial.print(((logicalMask >> bit) & 0x01U) ? '1' : '0');
  }
  Serial.print(" PAT:");
  Serial.print(static_cast<uint8_t>(gState.pattern));
  Serial.print(" INT:");
  Serial.print(gState.currentIntervalMs);
  Serial.print(" FRZ:");
  Serial.println(gState.isFrozen ? 1 : 0);
}

void writeOutputsMask(uint8_t physicalMask) {
  for (uint8_t i = 0; i < SequencerCore::CHANNEL_COUNT; ++i) {
    const bool bitOn = ((physicalMask >> i) & 0x01U) != 0U;
    digitalWrite(CHANNEL_PINS[i], bitOn ? HIGH : LOW);
  }
}

void setup() {
  const uint8_t safeOffMask = SequencerCore::applyOutputPolarity(
    SequencerCore::MASK_ALL_OFF,
    ACTIVE_LOW_OUTPUTS
  );
  for (uint8_t i = 0; i < SequencerCore::CHANNEL_COUNT; ++i) {
    digitalWrite(CHANNEL_PINS[i], ((safeOffMask >> i) & 1U) ? HIGH : LOW);
    pinMode(CHANNEL_PINS[i], OUTPUT);
  }

  pinMode(PIN_SW_BLACKOUT, INPUT_PULLUP);
  pinMode(PIN_BTN_FULL_ON, INPUT_PULLUP);
  pinMode(PIN_BTN_PATTERN, INPUT_PULLUP);

  SequencerCore::init(gState, millis());

  if (ENABLE_SERIAL_LOG) {
    Serial.begin(9600);
  }
}

void loop() {
  SequencerCore::Inputs in;
  in.potAdc = static_cast<uint16_t>(analogRead(PIN_POT_SPEED));
  in.blackoutActive = (digitalRead(PIN_SW_BLACKOUT) == LOW);
  in.fullOnPressed = (digitalRead(PIN_BTN_FULL_ON) == LOW);
  in.patternButtonPressed = (digitalRead(PIN_BTN_PATTERN) == LOW);
  in.nowMs = millis();

  const uint8_t logicalMask = SequencerCore::update(gState, gConfig, in);
  const uint8_t physicalMask = SequencerCore::applyOutputPolarity(logicalMask, ACTIVE_LOW_OUTPUTS);
  writeOutputsMask(physicalMask);
  logStateIfChanged(logicalMask);
}
