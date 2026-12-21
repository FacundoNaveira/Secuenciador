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
TINKERCAD_PREPROCESSED="/tmp/tinkercad_sim.cpp"

cleanup() {
  rm -f "${CORE_TEST_BIN}" "${TINKERCAD_TEST_BIN}" "${TINKERCAD_PREPROCESSED}"
}
trap cleanup EXIT

# 1. Validar reglas criticas de compatibilidad con preprocesador nativo de Tinkercad Circuits
if grep -q '#include' "${TINKERCAD_INO}"; then
  echo "ERROR: ${TINKERCAD_INO} no debe contener directivas #include" >&2
  exit 1
fi

if grep -Eq '\b(namespace|struct|enum)\b' "${TINKERCAD_INO}"; then
  echo "ERROR: ${TINKERCAD_INO} no debe contener 'namespace', 'struct' ni 'enum'" >&2
  exit 1
fi

if grep -Eq '\bu?int(8|16|32|64)_t\b' "${TINKERCAD_INO}"; then
  echo "ERROR: ${TINKERCAD_INO} no debe contener tipos stdint (uint*_t / int*_t)" >&2
  exit 1
fi

if grep -Eq '^[[:space:]]*namespace\b' "${MAIN_INO}"; then
  echo "ERROR: ${MAIN_INO} no debe contener bloques 'namespace'" >&2
  exit 1
fi

# 2. Tests del motor puro en C++11 estricto
g++ -std=c++11 -Wall -Wextra -Werror -pedantic -I"${REPO_ROOT}/firmware/secuenciador" "${CORE_TEST_SRC}" -o "${CORE_TEST_BIN}"
"${CORE_TEST_BIN}"

# 3. Simulador exacto de Tinkercad: #include <Arduino.h> en linea 0 + todos los prototipos arriba + .ino completo
{
  echo "#include <Arduino.h>"
  echo "bool isPotentiometerFrozen(int potAdc);"
  echo "unsigned int computeStepIntervalMs(int potAdc);"
  echo "int patternLength(int mode);"
  echo "int patternStepMask(int mode, int stepIndex);"
  echo "int applyOutputPolarity(int logicalMask, bool activeLow);"
  echo "void sequencerReset(unsigned long nowMs);"
  echo "int sequencerStep(int potAdc, bool blackoutActive, bool fullOnPressed, bool patternButtonPressed, unsigned long nowMs);"
  echo "void logStateIfChanged(int logicalMask);"
  echo "void writeOutputsMask(int physicalMask);"
  echo "void setup();"
  echo "void loop();"
  cat "${TINKERCAD_INO}"
} > "${TINKERCAD_PREPROCESSED}"

g++ -std=c++11 -Wall -Wextra -Werror -pedantic \
  -I"${MOCK_ARDUINO_DIR}" \
  -DTINKERCAD_INO_PATH="\"${TINKERCAD_PREPROCESSED}\"" \
  "${TINKERCAD_TEST_SRC}" -o "${TINKERCAD_TEST_BIN}"
"${TINKERCAD_TEST_BIN}"
