#include <cassert>
#include <cstdint>
#include <cstdio>

// ============================================================================
// Mock minimalista de Arduino.h para probar secuenciador_tinkercad.ino en g++
// ============================================================================
constexpr uint8_t LOW = 0;
constexpr uint8_t HIGH = 1;
constexpr uint8_t OUTPUT = 1;
constexpr uint8_t INPUT_PULLUP = 2;
constexpr uint8_t A0 = 14;

namespace arduino_mock {

uint8_t pinModes[20] = {0};
uint8_t digitalStates[20] = {HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH,
                             HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH};
uint16_t analogValues[20] = {0};
uint32_t currentMillis = 0;
unsigned long serialBaud = 0;

void reset() {
  for (uint8_t i = 0; i < 20; ++i) {
    pinModes[i] = 0;
    digitalStates[i] = HIGH; // INPUT_PULLUP por defecto
    analogValues[i] = 0;
  }
  currentMillis = 0;
  serialBaud = 0;
}

} // namespace arduino_mock

inline void pinMode(uint8_t pin, uint8_t mode) {
  if (pin < 20) {
    arduino_mock::pinModes[pin] = mode;
  }
}

inline void digitalWrite(uint8_t pin, uint8_t val) {
  if (pin < 20) {
    arduino_mock::digitalStates[pin] = val;
  }
}

inline int digitalRead(uint8_t pin) {
  if (pin < 20) {
    return arduino_mock::digitalStates[pin];
  }
  return HIGH;
}

inline int analogRead(uint8_t pin) {
  if (pin < 20) {
    return arduino_mock::analogValues[pin];
  }
  return 0;
}

inline uint32_t millis() {
  return arduino_mock::currentMillis;
}

struct MockSerial {
  void begin(unsigned long baud) { arduino_mock::serialBaud = baud; }
  void print(const char*) {}
  void print(char) {}
  void print(uint8_t) {}
  void print(uint16_t) {}
  void print(int) {}
  void println(int) {}
} Serial;

#include "../tinkercad/secuenciador_tinkercad.ino"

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

  std::printf("ALL TINKERCAD SKETCH INTEGRATION TESTS PASSED\n");
  return 0;
}
