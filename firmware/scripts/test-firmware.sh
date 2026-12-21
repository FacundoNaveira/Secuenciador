#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
CORE_TEST_SRC="${REPO_ROOT}/firmware/tests/test_sequencer_core.cpp"
TINKERCAD_TEST_SRC="${REPO_ROOT}/firmware/tests/test_tinkercad_sketch.cpp"
TINKERCAD_INO="${REPO_ROOT}/firmware/tinkercad/secuenciador_tinkercad.ino"
MAIN_INO="${REPO_ROOT}/firmware/secuenciador/secuenciador.ino"
MOCK_ARDUINO_DIR="${REPO_ROOT}/firmware/tests/mock_arduino"

CORE_TEST_BIN="/tmp/secuenciador_core_test"
TINKERCAD_TEST_BIN="/tmp/secuenciador_tinkercad_test"
TINKERCAD_PREPROCESSED="/tmp/secuenciador_tinkercad_preprocessed.ino"

cleanup() {
  rm -f "${CORE_TEST_BIN}" "${TINKERCAD_TEST_BIN}" "${TINKERCAD_PREPROCESSED}"
}
trap cleanup EXIT

# 1. Validar reglas criticas de compatibilidad con arduino-builder AVR 1.8.8
FIRST_LINE="$(head -n 1 "${TINKERCAD_INO}" | tr -d '\r')"
if [ "${FIRST_LINE}" != "#include <Arduino.h>" ]; then
  echo "ERROR: La linea 1 de ${TINKERCAD_INO} debe ser exactamente '#include <Arduino.h>'" >&2
  exit 1
fi

if grep -Eq '^[[:space:]]*namespace\b' "${TINKERCAD_INO}"; then
  echo "ERROR: ${TINKERCAD_INO} no debe contener bloques 'namespace'" >&2
  exit 1
fi

if grep -Eq '^[[:space:]]*namespace\b' "${MAIN_INO}"; then
  echo "ERROR: ${MAIN_INO} no debe contener bloques 'namespace'" >&2
  exit 1
fi

# 2. Tests del motor puro en C++11 estricto
g++ -std=c++11 -Wall -Wextra -Werror -pedantic -I"${REPO_ROOT}/firmware/secuenciador" "${CORE_TEST_SRC}" -o "${CORE_TEST_BIN}"
"${CORE_TEST_BIN}"

# 3. Simulador de preprocesador arduino-builder 1.8.8 (hoisting de prototipos tras linea 1)
{
  echo "#include <Arduino.h>"
  echo "void logStateIfChanged(uint8_t logicalMask);"
  echo "void writeOutputsMask(uint8_t physicalMask);"
  echo "void setup();"
  echo "void loop();"
  tail -n +2 "${TINKERCAD_INO}"
} > "${TINKERCAD_PREPROCESSED}"

g++ -std=c++11 -Wall -Wextra -Werror -pedantic \
  -I"${MOCK_ARDUINO_DIR}" \
  -DTINKERCAD_INO_PATH="\"${TINKERCAD_PREPROCESSED}\"" \
  "${TINKERCAD_TEST_SRC}" -o "${TINKERCAD_TEST_BIN}"
"${TINKERCAD_TEST_BIN}"
