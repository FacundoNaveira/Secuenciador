import { useCallback, useEffect, useRef, useState } from 'react';
import { SceneCanvas } from '@/components/canvas/SceneCanvas';
import { CameraPresetBar } from '@/components/hud/CameraPresetBar';
import { SequencerConsoleHUD } from '@/components/hud/SequencerConsoleHUD';
import type { CameraPresetId } from '@/constants/floorBoxesLayout';
import {
  stepFilamentThermalLevels,
  type ChannelThermalLevels,
} from '@/engine/filamentThermal';
import {
  createInitialSequencerState,
  cycleSequencerPattern,
  describeBitwiseExpression,
  stepSequencerEngine,
  type SequencerEngineState,
} from '@/engine/sequencerBitEngine';
import { isWebSerialSupported } from '@/engine/serialBridge';
import { env } from '@/lib/env';

export function App() {
  const [potAdc, setPotAdc] = useState<number>(420);
  const [blackoutActive, setBlackoutActive] = useState<boolean>(false);
  const [fullOnPressed, setFullOnPressed] = useState<boolean>(false);
  const [enableFullOn, setEnableFullOn] = useState<boolean>(true);
  const [activeCameraPreset, setActiveCameraPreset] =
    useState<CameraPresetId>('front');
  const [showAmbientWorkLights, setShowAmbientWorkLights] =
    useState<boolean>(false);
  const [floronesEnabled, setFloronesEnabled] = useState<boolean>(true);

  const [engineState, setEngineState] = useState<SequencerEngineState>(() =>
    stepSequencerEngine(
      createInitialSequencerState(0),
      { enableFullOn: true },
      { potAdc: 420, blackoutActive: false, fullOnPressed: false, nowMs: 0 }
    )
  );

  const engineStateRef = useRef<SequencerEngineState>(engineState);
  const thermalLevelsRef = useRef<ChannelThermalLevels>([0, 0, 0, 0]);
  const inputsRef = useRef({
    potAdc,
    blackoutActive,
    fullOnPressed,
    enableFullOn,
  });

  inputsRef.current = {
    potAdc,
    blackoutActive,
    fullOnPressed,
    enableFullOn,
  };

  // Global pointerup safeguard so Full On never stays stuck
  useEffect(() => {
    const releaseFullOn = () => {
      setFullOnPressed(false);
    };
    window.addEventListener('pointerup', releaseFullOn);
    window.addEventListener('blur', releaseFullOn);
    return () => {
      window.removeEventListener('pointerup', releaseFullOn);
      window.removeEventListener('blur', releaseFullOn);
    };
  }, []);

  const handleCyclePattern = useCallback(() => {
    const nowMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();
    const next = cycleSequencerPattern(engineStateRef.current, nowMs);
    engineStateRef.current = next;
    setEngineState(next);
  }, []);

  const handleToggleBlackout = useCallback(() => {
    setBlackoutActive((prev) => !prev);
  }, []);

  const handleToggleEnableFullOn = useCallback(() => {
    setEnableFullOn((prev) => {
      if (prev) {
        setFullOnPressed(false);
      }
      return !prev;
    });
  }, []);

  const handleManualCameraInteract = useCallback(() => {
    setActiveCameraPreset('free');
  }, []);

  // Real-time 60 FPS loop: updates thermal ref without triggering 60Hz React re-renders
  useEffect(() => {
    let animationFrameId = 0;
    let lastTimeMs =
      typeof performance !== 'undefined' ? performance.now() : Date.now();

    const tick = (nowMs: number) => {
      const deltaMs = Math.max(0, nowMs - lastTimeMs);
      lastTimeMs = nowMs;

      const currentInputs = inputsRef.current;
      const prev = engineStateRef.current;
      const next = stepSequencerEngine(
        prev,
        { enableFullOn: currentInputs.enableFullOn },
        {
          potAdc: currentInputs.potAdc,
          blackoutActive: currentInputs.blackoutActive,
          fullOnPressed: currentInputs.fullOnPressed,
          nowMs,
        }
      );

      engineStateRef.current = next;
      thermalLevelsRef.current = stepFilamentThermalLevels(
        thermalLevelsRef.current,
        next.logicalMask,
        deltaMs
      );

      if (
        next.logicalMask !== prev.logicalMask ||
        next.pattern !== prev.pattern ||
        next.stepIndex !== prev.stepIndex ||
        next.isFrozen !== prev.isFrozen ||
        next.currentIntervalMs !== prev.currentIntervalMs
      ) {
        setEngineState(next);
      }

      animationFrameId = window.requestAnimationFrame(tick);
    };

    animationFrameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animationFrameId);
    };
  }, []);

  // Safe keyboard shortcuts (B = Blackout, P = Pattern, F = momentary Full On)
  useEffect(() => {
    const isInputFocused = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) {
        return false;
      }
      const tag = target.tagName;
      return (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target.isContentEditable
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || isInputFocused(e.target)) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === 'b' && !e.repeat) {
        handleToggleBlackout();
      } else if (key === 'p' && !e.repeat) {
        handleCyclePattern();
      } else if (key === 'f' && !e.repeat && inputsRef.current.enableFullOn) {
        setFullOnPressed(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'f') {
        setFullOnPressed(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleCyclePattern, handleToggleBlackout]);

  const bitwiseExpression = describeBitwiseExpression(
    engineState,
    { blackoutActive, fullOnPressed },
    { enableFullOn }
  );

  const webSerialAvailable = isWebSerialSupported();

  return (
    <div
      data-testid="app-root"
      className="flex h-screen w-screen select-none flex-col overflow-hidden bg-slate-950 text-slate-100"
    >
      <header
        data-testid="app-header"
        className="flex h-12 shrink-0 items-center justify-between border-b border-slate-800/80 bg-slate-900/90 px-4 backdrop-blur-md"
      >
        <h1 className="truncate text-sm font-semibold tracking-wide text-slate-100 sm:text-base">
          {env.VITE_APP_TITLE}
        </h1>
        <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 text-xs font-medium text-blue-300">
          15 Cajones en &ldquo;U&rdquo; • 105 Lámparas
        </span>
      </header>

      <main
        data-testid="simulator-viewport"
        className="relative flex-1 overflow-hidden bg-slate-950"
      >
        <SceneCanvas
          thermalLevelsRef={thermalLevelsRef}
          activeCameraPreset={activeCameraPreset}
          onManualCameraInteract={handleManualCameraInteract}
          showAmbientWorkLights={showAmbientWorkLights}
          floronesEnabled={floronesEnabled}
        />

        {/* Overlay HUD */}
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-4">
          <div className="flex justify-center sm:justify-start">
            <CameraPresetBar
              activePreset={activeCameraPreset}
              showAmbientWorkLights={showAmbientWorkLights}
              floronesEnabled={floronesEnabled}
              onSelectPreset={setActiveCameraPreset}
              onToggleAmbientWorkLights={() =>
                setShowAmbientWorkLights((prev) => !prev)
              }
              onToggleFlorones={() => setFloronesEnabled((prev) => !prev)}
            />
          </div>

          <div className="flex justify-end">
            <SequencerConsoleHUD
              engineState={engineState}
              potAdc={potAdc}
              blackoutActive={blackoutActive}
              fullOnPressed={fullOnPressed}
              enableFullOn={enableFullOn}
              bitwiseExpression={bitwiseExpression}
              webSerialAvailable={webSerialAvailable}
              onPotAdcChange={setPotAdc}
              onToggleBlackout={handleToggleBlackout}
              onFullOnPressChange={setFullOnPressed}
              onToggleEnableFullOn={handleToggleEnableFullOn}
              onCyclePattern={handleCyclePattern}
            />
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
