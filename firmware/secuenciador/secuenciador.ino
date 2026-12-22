#include <Arduino.h>
#include "sequencer_core.h"

// Pinout Oficial Club Fortin Barracas (Arduino Uno / Nano)
static const uint8_t PIN_CH1 = 2; // D2 -> bit 0 (0001)
static const uint8_t PIN_CH2 = 3; // D3 -> bit 1 (0010)
static const uint8_t PIN_CH3 = 4; // D4 -> bit 2 (0100)
static const uint8_t PIN_CH4 = 5; // D5 -> bit 3 (1000)

static const uint8_t CHANNEL_PINS[4] = { PIN_CH1, PIN_CH2, PIN_CH3, PIN_CH4 };

static const uint8_t PIN_POT_SPEED    = A0; // Potenciometro 10kOhm (Izq: GND | Centro: A0 | Der: 5V -> giro horario acelera)
static const uint8_t PIN_SW_BLACKOUT  = 6;  // D6 (INPUT_PULLUP: cerrado a GND = Blackout activo)
static const uint8_t PIN_BTN_FULL_ON  = 7;  // D7 (INPUT_PULLUP: pulsado a GND = Full On momentaneo)
static const uint8_t PIN_BTN_PATTERN  = 8;  // D8 (INPUT_PULLUP: pulsado a GND = Ciclar patron)

// Configuracion de Seguridad Electrica
static const bool ENABLE_FULL_ON     = true;  // En Tinkercad true; en 220V real validar termica primero
static const bool ACTIVE_LOW_OUTPUTS = false; // false = HIGH enciende (LEDs Tinkercad / SSR DC+); true para modulos rele active-low
static const bool ENABLE_SERIAL_LOG  = true;  // Telemetria no bloqueante cada cambio de mascara/patron (9600 baud)

static const sequencer::SequencerConfig gConfig = {
  ENABLE_FULL_ON,
  ACTIVE_LOW_OUTPUTS,
  sequencer::DEBOUNCE_MS
};

static sequencer::SequencerState gState;
static uint8_t gLastLoggedMask = 0xFF;
static sequencer::PatternMode gLastLoggedPattern = sequencer::PATTERN_COUNT;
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
  for (uint8_t i = 0; i < sequencer::CHANNEL_COUNT; ++i) {
    const bool bitOn = ((physicalMask >> i) & 0x01U) != 0U;
    digitalWrite(CHANNEL_PINS[i], bitOn ? HIGH : LOW);
  }
}

void setup() {
  // Fijar nivel seguro apagado antes de configurar OUTPUT para evitar glitch inicial en SSR/reles.
  const uint8_t safeOffMask = sequencer::applyOutputPolarity(sequencer::MASK_ALL_OFF, ACTIVE_LOW_OUTPUTS);
  for (uint8_t i = 0; i < sequencer::CHANNEL_COUNT; ++i) {
    digitalWrite(CHANNEL_PINS[i], ((safeOffMask >> i) & 1U) ? HIGH : LOW);
    pinMode(CHANNEL_PINS[i], OUTPUT);
  }

  pinMode(PIN_SW_BLACKOUT, INPUT_PULLUP);
  pinMode(PIN_BTN_FULL_ON, INPUT_PULLUP);
  pinMode(PIN_BTN_PATTERN, INPUT_PULLUP);

  sequencer::sequencerInit(gState, millis());

  if (ENABLE_SERIAL_LOG) {
    Serial.begin(9600);
  }
}

void loop() {
  sequencer::SequencerInputs in;
  in.potAdc = static_cast<uint16_t>(analogRead(PIN_POT_SPEED));
  in.blackoutActive = (digitalRead(PIN_SW_BLACKOUT) == LOW);
  in.fullOnPressed = (digitalRead(PIN_BTN_FULL_ON) == LOW);
  in.patternButtonPressed = (digitalRead(PIN_BTN_PATTERN) == LOW);
  in.nowMs = millis();

  const uint8_t logicalMask = sequencer::sequencerUpdate(gState, gConfig, in);
  const uint8_t physicalMask = sequencer::applyOutputPolarity(logicalMask, ACTIVE_LOW_OUTPUTS);
  writeOutputsMask(physicalMask);
  logStateIfChanged(logicalMask);
}
