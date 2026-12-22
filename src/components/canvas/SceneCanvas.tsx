import { Component, type ErrorInfo, type JSX, type MutableRefObject, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
} from '@/constants/floorBoxesLayout';
import type { ChannelThermalLevels } from '@/engine/filamentThermal';
import { env } from '@/lib/env';
import { isWebGLAvailable } from '@/utils/webglSupport';
import { ClubBarracasVenue } from './ClubBarracasVenue';
import { FloorLightBoxesU } from './FloorLightBoxesU';
import { CameraRig } from './CameraRig';

export interface SceneCanvasProps {
  readonly thermalLevelsRef: MutableRefObject<ChannelThermalLevels>;
  readonly activeCameraPreset: CameraPresetId;
  readonly onManualCameraInteract: () => void;
  readonly showAmbientWorkLights?: boolean;
  readonly bloomEnabled?: boolean;
}

interface ErrorBoundaryState {
  readonly hasError: boolean;
}

interface ErrorBoundaryProps {
  readonly fallback: ReactNode;
  readonly children: ReactNode;
}

class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Fallback UI handles WebGL context failures gracefully
  }

  public override render(): ReactNode {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function WebGLFallbackPanel(): JSX.Element {
  return (
    <div
      data-testid="webgl-fallback"
      role="status"
      className="flex h-full w-full items-center justify-center bg-slate-950 p-6"
    >
      <div className="max-w-md rounded-xl border border-slate-800 bg-slate-900/90 p-6 text-center shadow-2xl">
        <p className="text-sm font-semibold text-slate-100">
          Renderizado 3D WebGL no disponible en este entorno
        </p>
        <p className="mt-2 text-xs text-slate-400">
          El motor bit a bit 1:1, la consola de control y el monitor binario siguen
          operando normalmente en tiempo real.
        </p>
      </div>
    </div>
  );
}

export function SceneCanvas({
  thermalLevelsRef,
  activeCameraPreset,
  onManualCameraInteract,
  showAmbientWorkLights = false,
  bloomEnabled = env.VITE_ENABLE_BLOOM,
}: SceneCanvasProps): JSX.Element {
  if (!isWebGLAvailable()) {
    return <WebGLFallbackPanel />;
  }

  const initialPreset = CAMERA_PRESETS.front;

  return (
    <CanvasErrorBoundary fallback={<WebGLFallbackPanel />}>
      <div
        data-testid="scene-canvas-wrapper"
        className="relative h-full w-full bg-slate-950"
      >
        <Canvas
          dpr={[1, 2]}
          camera={{
            position: [...initialPreset.position],
            fov: 50,
            near: 0.1,
            far: 120,
          }}
          gl={{ antialias: true }}
        >
          <color attach="background" args={['#050811']} />
          <fog attach="fog" args={['#050811', 28, 62]} />

          <ClubBarracasVenue
            showAmbientWorkLights={showAmbientWorkLights}
            showLedScreenGlow
          />
          <FloorLightBoxesU thermalLevelsRef={thermalLevelsRef} />
          <CameraRig
            activeCameraPreset={activeCameraPreset}
            onManualCameraInteract={onManualCameraInteract}
          />

          {bloomEnabled && (
            <EffectComposer>
              <Bloom luminanceThreshold={1.0} mipmapBlur intensity={1.15} />
            </EffectComposer>
          )}
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}
