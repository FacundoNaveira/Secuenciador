import type { JSX } from 'react';
import { Camera, Eye, Lightbulb } from 'lucide-react';
import {
  CAMERA_PRESETS,
  type CameraPresetId,
} from '@/constants/floorBoxesLayout';

export interface CameraPresetBarProps {
  readonly activePreset: CameraPresetId;
  readonly showAmbientWorkLights: boolean;
  readonly floronesEnabled?: boolean;
  readonly onSelectPreset: (preset: Exclude<CameraPresetId, 'free'>) => void;
  readonly onToggleAmbientWorkLights: () => void;
  readonly onToggleFlorones?: () => void;
}

const PRESET_ORDER: readonly Exclude<CameraPresetId, 'free'>[] = [
  'front',
  'operator',
  'top',
];

export function CameraPresetBar({
  activePreset,
  showAmbientWorkLights,
  floronesEnabled = true,
  onSelectPreset,
  onToggleAmbientWorkLights,
  onToggleFlorones,
}: CameraPresetBarProps): JSX.Element {
  return (
    <div
      role="toolbar"
      aria-label="Controles de cámara e iluminación de sala"
      className="pointer-events-auto flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800/90 bg-slate-950/85 p-1.5 shadow-xl backdrop-blur-md"
    >
      <span className="hidden items-center gap-1 px-2 text-[11px] font-medium text-slate-400 sm:inline-flex">
        <Camera className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
        Vista:
      </span>

      {PRESET_ORDER.map((presetId) => {
        const spec = CAMERA_PRESETS[presetId];
        const isActive = activePreset === presetId;
        return (
          <button
            key={presetId}
            type="button"
            data-testid={`camera-preset-${presetId}`}
            aria-pressed={isActive}
            title={spec.description}
            onClick={() => onSelectPreset(presetId)}
            className={`rounded-xl px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              isActive
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
            }`}
          >
            {spec.label}
          </button>
        );
      })}

      {activePreset === 'free' && (
        <span className="inline-flex items-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-[11px] font-medium text-sky-200">
          <Eye className="h-3 w-3" aria-hidden="true" />
          Libre
        </span>
      )}

      <div className="mx-0.5 h-5 w-px bg-slate-800" aria-hidden="true" />

      <button
        type="button"
        data-testid="toggle-florones"
        aria-pressed={floronesEnabled}
        onClick={onToggleFlorones}
        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          floronesEnabled
            ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200'
            : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
        }`}
      >
        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{floronesEnabled ? 'Florones ON' : 'Florones OFF'}</span>
      </button>

      <button
        type="button"
        data-testid="toggle-work-lights"
        aria-pressed={showAmbientWorkLights}
        onClick={onToggleAmbientWorkLights}
        className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
          showAmbientWorkLights
            ? 'border border-amber-400/50 bg-amber-500/20 text-amber-200'
            : 'text-slate-300 hover:bg-slate-800/90 hover:text-white'
        }`}
      >
        <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{showAmbientWorkLights ? 'Luz Sala: ON' : 'Modo Show'}</span>
      </button>

      <span
        data-testid="camera-controls-hint"
        className="hidden items-center rounded-xl border border-slate-800 bg-slate-900/80 px-2.5 py-1 text-[11px] font-medium text-slate-300 lg:inline-flex"
      >
        WASD / Flechas + Q/E • Mouse: Mirar
      </span>
    </div>
  );
}
