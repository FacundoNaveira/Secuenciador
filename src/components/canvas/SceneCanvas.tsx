import {
  Component,
  memo,
  useState,
  type ErrorInfo,
  type JSX,
  type MutableRefObject,
  type ReactNode,
} from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
} from '@/constants/floorBoxesLayout';
import type { ChannelThermalLevels } from '@/engine/filamentThermal';
import { env } from '@/lib/env';
import { isWebGLAvailable } from '@/utils/webglSupport';
import { ClubBarracasVenue } from './ClubBarracasVenue';
import { FloorLightBoxesU } from './FloorLightBoxesU';
import { CameraRig, type VirtualCursorPosition } from './CameraRig';

const CANVAS_DPR: [number, number] = [1, 2];

const CANVAS_CAMERA_CONFIG = {
  position: [...CAMERA_PRESETS.front.position] as [number, number, number],
  fov: 50,
  near: 0.1,
  far: 120,
};

const CANVAS_GL_CONFIG: Partial<THREE.WebGLRendererParameters> & {
  toneMapping?: THREE.ToneMapping;
  toneMappingExposure?: number;
} = {
  antialias: true,
  toneMapping: THREE.ACESFilmicToneMapping,
  toneMappingExposure: 1.0,
};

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

export const SceneCanvas = memo(function SceneCanvas({
  thermalLevelsRef,
  activeCameraPreset,
  onManualCameraInteract,
  showAmbientWorkLights = false,
  bloomEnabled = env.VITE_ENABLE_BLOOM,
}: SceneCanvasProps): JSX.Element {
  const [virtualCursor, setVirtualCursor] =
    useState<VirtualCursorPosition | null>(null);

  if (!isWebGLAvailable()) {
    return <WebGLFallbackPanel />;
  }

  return (
    <CanvasErrorBoundary fallback={<WebGLFallbackPanel />}>
      <div
        data-testid="scene-canvas-wrapper"
        className="relative h-full w-full overflow-hidden bg-slate-950"
      >
        <Canvas
          dpr={CANVAS_DPR}
          camera={CANVAS_CAMERA_CONFIG}
          gl={CANVAS_GL_CONFIG}
        >
          <color attach="background" args={['#050811']} />
          <fog attach="fog" args={['#050811', 28, 62]} />

          <ClubBarracasVenue
            showAmbientWorkLights={showAmbientWorkLights}
            showLedScreenGlow
          />
          <FloorLightBoxesU
            thermalLevelsRef={thermalLevelsRef}
            enableGlowHalos={bloomEnabled}
          />
          <CameraRig
            activeCameraPreset={activeCameraPreset}
            onManualCameraInteract={onManualCameraInteract}
            onVirtualCursorChange={setVirtualCursor}
          />
        </Canvas>
        {virtualCursor && (
          <div
            data-testid="unity-virtual-cursor"
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 z-30 -translate-x-1/2 -translate-y-1/2"
            style={{
              transform: `translate3d(${virtualCursor.x}px, ${virtualCursor.y}px, 0)`,
            }}
          >
            <div className="h-3.5 w-3.5 rounded-full border border-sky-300/90 bg-slate-950/60 shadow-[0_0_8px_rgba(56,189,248,0.65)]" />
          </div>
        )}
      </div>
    </CanvasErrorBoundary>
  );
});
