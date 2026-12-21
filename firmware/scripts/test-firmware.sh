#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
CORE_TEST_SRC="${REPO_ROOT}/firmware/tests/test_sequencer_core.cpp"
TINKERCAD_TEST_SRC="${REPO_ROOT}/firmware/tests/test_tinkercad_sketch.cpp"
CORE_TEST_BIN="/tmp/secuenciador_core_test"
TINKERCAD_TEST_BIN="/tmp/secuenciador_tinkercad_test"

cleanup() {
  rm -f "${CORE_TEST_BIN}" "${TINKERCAD_TEST_BIN}"
}
trap cleanup EXIT

g++ -std=c++17 -Wall -Wextra -Werror -pedantic -I"${REPO_ROOT}/firmware/secuenciador" "${CORE_TEST_SRC}" -o "${CORE_TEST_BIN}"
"${CORE_TEST_BIN}"

g++ -std=c++17 -Wall -Wextra -Werror -pedantic "${TINKERCAD_TEST_SRC}" -o "${TINKERCAD_TEST_BIN}"
"${TINKERCAD_TEST_BIN}"
