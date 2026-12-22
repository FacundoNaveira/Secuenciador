// Sketch Autocontenido para Tinkercad Circuits — Club Fortin Barracas
// Nota: NO agregar directivas de inclusion manual; Tinkercad inyecta Arduino.h automaticamente antes de los prototipos.

// Constantes del motor por operadores de bits (4 canales: 0001, 0010, 0100, 1000)
const int CHANNEL_COUNT = 4;
const int MASK_ALL_OFF = 0x00;
const int MASK_ALL_ON  = 0x0F;

const int ADC_MIN = 0;
const int ADC_MAX = 1023;
const int FREEZE_ADC_THRESHOLD = 50; // < 50 => Freeze (~5% inicial)

const unsigned int MIN_STEP_MS = 80;
const unsigned int MAX_STEP_MS = 1500;
const unsigned int DEBOUNCE_MS = 35;

const int PATTERN_NORMAL  = 0; // 0001 -> 0010 -> 0100 -> 1000
const int PATTERN_REVERSE = 1; // 1000 -> 0100 -> 0010 -> 0001
const int PATTERN_BOUNCE  = 2; // 0001 -> 0010 -> 0100 -> 1000 -> 0100 -> 0010
const int PATTERN_COUNT   = 3;

// Pinout Oficial (Arduino Uno / Nano)
const int PIN_CH1 = 2;
const int PIN_CH2 = 3;
const int PIN_CH3 = 4;
const int PIN_CH4 = 5;
const int CHANNEL_PINS[4] = { 2, 3, 4, 5 };

const int PIN_POT_SPEED   = A0; // Potenciometro 10kOhm (Izq: GND | Centro: A0 | Der: 5V -> giro horario acelera)
const int PIN_SW_BLACKOUT = 6;
const int PIN_BTN_FULL_ON = 7;
const int PIN_BTN_PATTERN = 8;

const bool ENABLE_FULL_ON     = true;
const bool ACTIVE_LOW_OUTPUTS = false;
const bool ENABLE_SERIAL_LOG  = true;

// Estado interno del secuenciador (tipos nativos C++ sin structs ni stdint)
static int gPattern = PATTERN_NORMAL;
static int gStepIndex = 0;
static unsigned long gLastStepChangeMs = 0UL;
static bool gIsFrozen = false;
static unsigned int gCurrentIntervalMs = MAX_STEP_MS;
static int gLogicalMask = MASK_ALL_OFF;
static bool gLastPatternRawPressed = false;
static bool gDebouncedPatternPressed = false;
static unsigned long gLastPatternDebounceMs = 0UL;

static int gLastLoggedMask = 0xFF;
static int gLastLoggedPattern = PATTERN_COUNT;
static bool gLastLoggedFrozen = false;

bool isPotentiometerFrozen(int potAdc) {
  int clamped = potAdc;
  if (clamped < ADC_MIN) {
    clamped = ADC_MIN;
  } else if (clamped > ADC_MAX) {
    clamped = ADC_MAX;
  }
  return clamped < FREEZE_ADC_THRESHOLD;
}

unsigned int computeStepIntervalMs(int potAdc) {
  int clamped = potAdc;
  if (clamped < ADC_MIN) {
    clamped = ADC_MIN;
  } else if (clamped > ADC_MAX) {
    clamped = ADC_MAX;
  }
  if (clamped <= FREEZE_ADC_THRESHOLD) {
    return MAX_STEP_MS;
  }

  // Usar unsigned long (32 bits en AVR) para evitar overflow de 16 bits en (deltaAdc * spanMs)
  const unsigned long spanAdc = (unsigned long)(ADC_MAX - FREEZE_ADC_THRESHOLD);
  const unsigned long deltaAdc = (unsigned long)(clamped - FREEZE_ADC_THRESHOLD);
  const unsigned long spanMs = (unsigned long)(MAX_STEP_MS - MIN_STEP_MS);
  return (unsigned int)(MAX_STEP_MS - ((deltaAdc * spanMs) / spanAdc));
}

int patternLength(int mode) {
  return (mode == PATTERN_BOUNCE) ? 6 : 4;
}

int patternStepMask(int mode, int stepIndex) {
  const int safeStep = (stepIndex < 0) ? 0 : stepIndex;
  int shift = 0;
  if (mode == PATTERN_NORMAL) {
    shift = safeStep % 4;
  } else if (mode == PATTERN_REVERSE) {
    shift = 3 - (safeStep % 4);
  } else {
    const int idx = safeStep % 6;
    shift = (idx < 4) ? idx : (6 - idx);
  }
  return (1 << shift) & MASK_ALL_ON;
}

int applyOutputPolarity(int logicalMask, bool activeLow) {
  const int clean = logicalMask & MASK_ALL_ON;
  if (activeLow) {
    return (~clean) & MASK_ALL_ON;
  }
  return clean;
}

void sequencerReset(unsigned long nowMs) {
  gPattern = PATTERN_NORMAL;
  gStepIndex = 0;
  gLastStepChangeMs = nowMs;
  gIsFrozen = false;
  gCurrentIntervalMs = MAX_STEP_MS;
  gLogicalMask = MASK_ALL_OFF;
  gLastPatternRawPressed = false;
  gDebouncedPatternPressed = false;
  gLastPatternDebounceMs = nowMs;
}

int sequencerStep(int potAdc, bool blackoutActive, bool fullOnPressed, bool patternButtonPressed, unsigned long nowMs) {
  if (patternButtonPressed != gLastPatternRawPressed) {
    gLastPatternRawPressed = patternButtonPressed;
    gLastPatternDebounceMs = nowMs;
  }

  if (((unsigned long)(nowMs - gLastPatternDebounceMs) >= DEBOUNCE_MS) &&
      (gDebouncedPatternPressed != patternButtonPressed)) {
    gDebouncedPatternPressed = patternButtonPressed;
    if (gDebouncedPatternPressed) {
      gPattern = (gPattern + 1) % PATTERN_COUNT;
      gStepIndex = 0;
      gLastStepChangeMs = nowMs;
    }
  }

  const bool wasFrozen = gIsFrozen;
  gIsFrozen = isPotentiometerFrozen(potAdc);
  gCurrentIntervalMs = computeStepIntervalMs(potAdc);

  if (gIsFrozen) {
    gLastStepChangeMs = nowMs;
  } else {
    if (wasFrozen) {
      gLastStepChangeMs = nowMs;
    }
    if ((unsigned long)(nowMs - gLastStepChangeMs) >= gCurrentIntervalMs) {
      gStepIndex = (gStepIndex + 1) % patternLength(gPattern);
      gLastStepChangeMs = nowMs;
    }
  }

  if (ENABLE_FULL_ON && fullOnPressed) {
    gLogicalMask = MASK_ALL_ON;
  } else if (blackoutActive) {
    gLogicalMask = MASK_ALL_OFF;
  } else {
    gLogicalMask = patternStepMask(gPattern, gStepIndex);
  }

  return gLogicalMask;
}

void logStateIfChanged(int logicalMask) {
  if (!ENABLE_SERIAL_LOG) {
    return;
  }
  if (logicalMask == gLastLoggedMask &&
      gPattern == gLastLoggedPattern &&
      gIsFrozen == gLastLoggedFrozen) {
    return;
  }

  gLastLoggedMask = logicalMask;
  gLastLoggedPattern = gPattern;
  gLastLoggedFrozen = gIsFrozen;

  Serial.print("MASK:");
  for (int bit = 3; bit >= 0; --bit) {
    Serial.print(((logicalMask >> bit) & 0x01) ? '1' : '0');
  }
  Serial.print(" PAT:");
  Serial.print(gPattern);
  Serial.print(" INT:");
  Serial.print((int)gCurrentIntervalMs);
  Serial.print(" FRZ:");
  Serial.println(gIsFrozen ? 1 : 0);
}

void writeOutputsMask(int physicalMask) {
  for (int i = 0; i < CHANNEL_COUNT; ++i) {
    const bool bitOn = ((physicalMask >> i) & 0x01) != 0;
    digitalWrite(CHANNEL_PINS[i], bitOn ? HIGH : LOW);
  }
}

void setup() {
  const int safeOffMask = applyOutputPolarity(MASK_ALL_OFF, ACTIVE_LOW_OUTPUTS);
  for (int i = 0; i < CHANNEL_COUNT; ++i) {
    digitalWrite(CHANNEL_PINS[i], ((safeOffMask >> i) & 1) ? HIGH : LOW);
    pinMode(CHANNEL_PINS[i], OUTPUT);
  }

  pinMode(PIN_SW_BLACKOUT, INPUT_PULLUP);
  pinMode(PIN_BTN_FULL_ON, INPUT_PULLUP);
  pinMode(PIN_BTN_PATTERN, INPUT_PULLUP);

  sequencerReset(millis());

  if (ENABLE_SERIAL_LOG) {
    Serial.begin(9600);
  }
}

void loop() {
  const int potAdc = analogRead(PIN_POT_SPEED);
  const bool blackoutActive = (digitalRead(PIN_SW_BLACKOUT) == LOW);
  const bool fullOnPressed = (digitalRead(PIN_BTN_FULL_ON) == LOW);
  const bool patternButtonPressed = (digitalRead(PIN_BTN_PATTERN) == LOW);
  const unsigned long nowMs = millis();

  const int logicalMask = sequencerStep(potAdc, blackoutActive, fullOnPressed, patternButtonPressed, nowMs);
  const int physicalMask = applyOutputPolarity(logicalMask, ACTIVE_LOW_OUTPUTS);
  writeOutputsMask(physicalMask);
  logStateIfChanged(logicalMask);
}
