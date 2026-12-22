#ifndef MOCK_ARDUINO_H
#define MOCK_ARDUINO_H

#include <stdint.h>

// Constantes oficiales del core AVR 1.8.8
#define LOW 0x0
#define HIGH 0x1
#define INPUT 0x0
#define OUTPUT 0x1
#define INPUT_PULLUP 0x2
#define A0 14

#ifdef __cplusplus
extern "C" {
#endif

void setup(void);
void loop(void);

#ifdef __cplusplus
} // extern "C"
#endif

namespace arduino_mock {

static uint8_t pinModes[20] = {0};
static uint8_t digitalStates[20] = {
  HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH,
  HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH
};
static uint16_t analogValues[20] = {0};
static uint32_t currentMillis = 0;
static unsigned long serialBaud = 0;

inline void reset() {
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
};

static MockSerial Serial;

#endif
