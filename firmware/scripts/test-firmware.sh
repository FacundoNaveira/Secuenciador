#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
TEST_SRC="${REPO_ROOT}/firmware/tests/test_sequencer_core.cpp"
TEST_BIN="/tmp/secuenciador_core_test"

cleanup() {
  rm -f "${TEST_BIN}"
}
trap cleanup EXIT

g++ -std=c++17 -Wall -Wextra -Werror -pedantic -I"${REPO_ROOT}/firmware/secuenciador" "${TEST_SRC}" -o "${TEST_BIN}"
"${TEST_BIN}"
