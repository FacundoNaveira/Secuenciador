#include <cassert>
#include <cstdint>
#include <cstdio>

#include "../secuenciador/sequencer_core.h"

using namespace sequencer;

namespace {

SequencerConfig defaultConfig(bool enableFullOn = true, bool activeLow = false) {
  SequencerConfig cfg{};
  cfg.enableFullOn = enableFullOn;
  cfg.activeLowOutputs = activeLow;
  cfg.debounceMs = DEBOUNCE_MS;
  return cfg;
}

void testFreezeAndAdcBoundaries() {
  assert(isPotentiometerFrozen(0) == true);
  assert(isPotentiometerFrozen(49) == true);
  assert(isPotentiometerFrozen(50) == false);
  assert(isPotentiometerFrozen(1023) == false);

  assert(computeStepIntervalMs(0) == MAX_STEP_MS);
  assert(computeStepIntervalMs(49) == MAX_STEP_MS);
  assert(computeStepIntervalMs(50) == MAX_STEP_MS);
  assert(computeStepIntervalMs(1023) == MIN_STEP_MS);
  assert(computeStepIntervalMs(5000) == MIN_STEP_MS);
  assert(computeStepIntervalMs(65535) == MIN_STEP_MS);

  // Midpoint check (ensure 32-bit math doesn't overflow on 16-bit-like values)
  const uint16_t mid = computeStepIntervalMs(536);
  assert(mid > MIN_STEP_MS && mid < MAX_STEP_MS);

  SequencerState state{};
  sequencerInit(state, 0);
  const SequencerConfig cfg = defaultConfig();

  // First update at t=0 with adc=0 => frozen on step 0 (0001)
  uint8_t mask = sequencerUpdate(state, cfg, {0, false, false, false, 0});
  assert(state.isFrozen == true);
  assert(mask == 0x01);

  // Even after 10000 ms in freeze (adc=49), step must not advance
  mask = sequencerUpdate(state, cfg, {49, false, false, false, 10000});
  assert(state.isFrozen == true);
  assert(state.stepIndex == 0);
  assert(mask == 0x01);

  // Leaving freeze at t=10100 with adc=1023 (80 ms interval) must reset timer, not jump
  mask = sequencerUpdate(state, cfg, {1023, false, false, false, 10100});
  assert(state.isFrozen == false);
  assert(state.stepIndex == 0);
  assert(mask == 0x01);

  // After 80 ms (t=10180) it advances to step 1 (0010)
  mask = sequencerUpdate(state, cfg, {1023, false, false, false, 10180});
  assert(state.stepIndex == 1);
  assert(mask == 0x02);
}

void testBitwisePatterns() {
  assert(patternLength(PATTERN_NORMAL) == 4);
  assert(patternLength(PATTERN_REVERSE) == 4);
  assert(patternLength(PATTERN_BOUNCE) == 6);

  const uint8_t normalExpected[5] = {0x01, 0x02, 0x04, 0x08, 0x01};
  for (uint8_t i = 0; i < 5; ++i) {
    assert(patternStepMask(PATTERN_NORMAL, i) == normalExpected[i]);
  }

  const uint8_t reverseExpected[5] = {0x08, 0x04, 0x02, 0x01, 0x08};
  for (uint8_t i = 0; i < 5; ++i) {
    assert(patternStepMask(PATTERN_REVERSE, i) == reverseExpected[i]);
  }

  const uint8_t bounceExpected[7] = {0x01, 0x02, 0x04, 0x08, 0x04, 0x02, 0x01};
  for (uint8_t i = 0; i < 7; ++i) {
    assert(patternStepMask(PATTERN_BOUNCE, i) == bounceExpected[i]);
  }
}

void testPriorityHierarchy() {
  SequencerState state{};
  sequencerInit(state, 0);

  // 1. Blackout active => 0x00
  SequencerConfig cfg = defaultConfig(true, false);
  uint8_t mask = sequencerUpdate(state, cfg, {500, true, false, false, 10});
  assert(mask == MASK_ALL_OFF);

  // 2. Full On overrides Blackout when enableFullOn == true => 0x0F
  mask = sequencerUpdate(state, cfg, {500, true, true, false, 20});
  assert(mask == MASK_ALL_ON);

  // 3. Releasing Full On while Blackout is still active => returns to 0x00
  mask = sequencerUpdate(state, cfg, {500, true, false, false, 30});
  assert(mask == MASK_ALL_OFF);

  // 4. enableFullOn == false ignores fullOnPressed and keeps 25% sequence when blackout is off
  SequencerConfig cfgNoFullOn = defaultConfig(false, false);
  mask = sequencerUpdate(state, cfgNoFullOn, {500, false, true, false, 40});
  assert(mask == 0x01);

  // 5. enableFullOn == false with blackoutActive == true => 0x00 even if fullOnPressed == true
  mask = sequencerUpdate(state, cfgNoFullOn, {500, true, true, false, 50});
  assert(mask == MASK_ALL_OFF);
}

void testDebounceAndMillisWrapAround() {
  SequencerState state{};
  sequencerInit(state, 100);
  const SequencerConfig cfg = defaultConfig();

  // Short bounce (< 35 ms) must not change pattern
  sequencerUpdate(state, cfg, {500, false, false, true, 105});
  sequencerUpdate(state, cfg, {500, false, false, true, 130});
  sequencerUpdate(state, cfg, {500, false, false, false, 135});
  assert(state.pattern == PATTERN_NORMAL);

  // Valid press >= 35 ms cycles 0 -> 1 -> 2 -> 0
  sequencerUpdate(state, cfg, {500, false, false, true, 200});
  sequencerUpdate(state, cfg, {500, false, false, true, 235});
  assert(state.pattern == PATTERN_REVERSE);
  sequencerUpdate(state, cfg, {500, false, false, false, 300});
  sequencerUpdate(state, cfg, {500, false, false, false, 335});

  sequencerUpdate(state, cfg, {500, false, false, true, 400});
  sequencerUpdate(state, cfg, {500, false, false, true, 435});
  assert(state.pattern == PATTERN_BOUNCE);
  sequencerUpdate(state, cfg, {500, false, false, false, 500});
  sequencerUpdate(state, cfg, {500, false, false, false, 535});

  sequencerUpdate(state, cfg, {500, false, false, true, 600});
  sequencerUpdate(state, cfg, {500, false, false, true, 635});
  assert(state.pattern == PATTERN_NORMAL);

  // Wrap-around of millis() across UINT32_MAX (0xFFFFFFF0 -> 0x00000050 = 96 ms elapsed)
  SequencerState wrapState{};
  sequencerInit(wrapState, 0xFFFFFFF0U);
  uint8_t mask = sequencerUpdate(wrapState, cfg, {1023, false, false, false, 0xFFFFFFF0U});
  assert(mask == 0x01);

  mask = sequencerUpdate(wrapState, cfg, {1023, false, false, false, 0x00000050U});
  assert(wrapState.stepIndex == 1);
  assert(mask == 0x02);
}

void testOutputPolarity() {
  assert(applyOutputPolarity(0x01, true) == 0x0E);
  assert(applyOutputPolarity(0x01, false) == 0x01);
  assert(applyOutputPolarity(0x0F, true) == 0x00);
  assert(applyOutputPolarity(0x00, true) == 0x0F);
  assert(applyOutputPolarity(0xFF, false) == 0x0F);
}

} // namespace

int main() {
  testFreezeAndAdcBoundaries();
  testBitwisePatterns();
  testPriorityHierarchy();
  testDebounceAndMillisWrapAround();
  testOutputPolarity();

  std::printf("ALL SEQUENCER CORE C++ UNIT TESTS PASSED\n");
  return 0;
}
