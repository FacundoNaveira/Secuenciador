#include <Arduino.h>
#include <cassert>
#include <cstdio>

#ifdef TINKERCAD_INO_PATH
#include TINKERCAD_INO_PATH
#else
#include "../tinkercad/secuenciador_tinkercad.ino"
#endif

int main() {
  arduino_mock::reset();
  setup();

  // 1. Arranque seguro: D2..D5 en LOW y pines configurados correctamente
  assert(arduino_mock::serialBaud == 9600);
  for (uint8_t pin = 2; pin <= 5; ++pin) {
    assert(arduino_mock::pinModes[pin] == OUTPUT);
    assert(arduino_mock::digitalStates[pin] == LOW);
  }
  assert(arduino_mock::pinModes[6] == INPUT_PULLUP);
  assert(arduino_mock::pinModes[7] == INPUT_PULLUP);
  assert(arduino_mock::pinModes[8] == INPUT_PULLUP);

  // 2. Freeze (A0 = 20): primer loop enciende D2 (0001) y tras 5000 ms sigue fijo
  arduino_mock::analogValues[A0] = 20;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == HIGH);
  assert(arduino_mock::digitalStates[PIN_CH2] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH3] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH4] == LOW);

  arduino_mock::currentMillis = 5000;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == HIGH);
  assert(arduino_mock::digitalStates[PIN_CH2] == LOW);

  // 3. Subir A0 = 1023 (80 ms): al salir de freeze reinicia timer; tras 85 ms pasa a D3 (0010)
  arduino_mock::analogValues[A0] = 1023;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == HIGH);

  arduino_mock::currentMillis += 85;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH2] == HIGH);
  assert(arduino_mock::digitalStates[PIN_CH3] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH4] == LOW);

  // 4. Blackout (D6 = LOW) apaga todo; Full On (D7 = LOW) pisa Blackout (1111); soltar D7 vuelve a apagado
  arduino_mock::digitalStates[PIN_SW_BLACKOUT] = LOW;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH2] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH3] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH4] == LOW);

  arduino_mock::digitalStates[PIN_BTN_FULL_ON] = LOW;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == HIGH);
  assert(arduino_mock::digitalStates[PIN_CH2] == HIGH);
  assert(arduino_mock::digitalStates[PIN_CH3] == HIGH);
  assert(arduino_mock::digitalStates[PIN_CH4] == HIGH);

  arduino_mock::digitalStates[PIN_BTN_FULL_ON] = HIGH;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH2] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH3] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH4] == LOW);

  // 5. Cambio de patron con D8 = LOW (antirrebote >= 35 ms) -> PATTERN_REVERSE (1000 => D5 HIGH)
  arduino_mock::digitalStates[PIN_SW_BLACKOUT] = HIGH;
  arduino_mock::digitalStates[PIN_BTN_PATTERN] = LOW;
  loop();
  arduino_mock::currentMillis += 40;
  loop();
  assert(arduino_mock::digitalStates[PIN_CH1] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH2] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH3] == LOW);
  assert(arduino_mock::digitalStates[PIN_CH4] == HIGH);

  // 6. Validacion directa de clamping e interpolacion en 32 bits
  assert(isPotentiometerFrozen(-10) == true);
  assert(isPotentiometerFrozen(49) == true);
  assert(isPotentiometerFrozen(50) == false);
  assert(isPotentiometerFrozen(2000) == false);
  assert(computeStepIntervalMs(-5) == MAX_STEP_MS);
  assert(computeStepIntervalMs(50) == MAX_STEP_MS);
  assert(computeStepIntervalMs(1023) == MIN_STEP_MS);
  assert(computeStepIntervalMs(2000) == MIN_STEP_MS);

  std::printf("ALL TINKERCAD SKETCH INTEGRATION TESTS PASSED\n");
  return 0;
}
