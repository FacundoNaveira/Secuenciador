import type { JSX } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Cpu,
  PowerOff,
  RefreshCw,
  ShieldCheck,
  Usb,
  Zap,
} from 'lucide-react';
import {
  CHANNEL_COUNT,
  formatMask4Bit,
  isChannelActive,
  type PatternId,
  type SequencerEngineState,
} from '@/engine/sequencerBitEngine';

export interface SequencerConsoleHUDProps {
  readonly engineState: SequencerEngineState;
  readonly potAdc: number;
  readonly blackoutActive: boolean;
  readonly fullOnPressed: boolean;
  readonly enableFullOn: boolean;
  readonly bitwiseExpression: string;
  readonly webSerialAvailable: boolean;
  readonly onPotAdcChange: (nextAdc: number) => void;
  readonly onToggleBlackout: () => void;
  readonly onFullOnPressChange: (pressed: boolean) => void;
  readonly onToggleEnableFullOn: () => void;
  readonly onCyclePattern: () => void;
}

export const PATTERN_LABELS: Readonly<Record<PatternId, string>> = {
  normal: 'Giro Normal (→)',
  reverse: 'Giro Invertido (←)',
  bounce: 'Rebote (↔)',
};

const CHANNEL_INDICES = [0, 1, 2, 3] as const;

export function SequencerConsoleHUD({
  engineState,
  potAdc,
  blackoutActive,
  fullOnPressed,
  enableFullOn,
  bitwiseExpression,
  webSerialAvailable,
  onPotAdcChange,
  onToggleBlackout,
  onFullOnPressChange,
  onToggleEnableFullOn,
  onCyclePattern,
}: SequencerConsoleHUDProps): JSX.Element {
  const binaryMask = formatMask4Bit(engineState.logicalMask);

  return (
    <motion.aside
      data-testid="sequencer-hud"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      aria-label="Consola del Secuenciador de 4 Canales"
      className="pointer-events-auto w-full max-w-sm rounded-2xl border border-slate-800/90 bg-slate-950/85 p-4 text-slate-100 shadow-2xl backdrop-blur-md"
    >
      {/* Cabecera de consola + Estado Web Serial */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-800/80 pb-2.5">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-blue-400" aria-hidden="true" />
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-200">
            Tablero Secuenciador 1:1
          </span>
        </div>
        <span
          className="inline-flex items-center gap-1 rounded-full border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 text-[11px] text-slate-300"
          title={
            webSerialAvailable
              ? 'Web Serial API disponible para conectar Arduino USB'
              : 'Web Serial API no disponible en este navegador'
          }
        >
          <Usb className="h-3 w-3 text-sky-400" aria-hidden="true" />
          {webSerialAvailable ? 'USB Listo' : 'Simulación'}
        </span>
      </div>

      {/* Monitor Binario Tinkercad en Vivo */}
      <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/90 p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Monitor Binario (CH4..CH1)
          </span>
          <span
            data-testid="binary-mask-display"
            className="font-mono text-lg font-bold tracking-[0.2em] text-amber-300"
          >
            {binaryMask}
          </span>
        </div>

        {/* 4 LEDs virtuales CH1..CH4 */}
        <div className="mt-2.5 grid grid-cols-4 gap-2">
          {CHANNEL_INDICES.map((ch) => {
            const active = isChannelActive(engineState.logicalMask, ch);
            return (
              <div
                key={ch}
                data-testid={`channel-led-${ch}`}
                data-active={active ? 'true' : 'false'}
                className={`flex flex-col items-center justify-center rounded-lg border py-1.5 transition-colors ${
                  active
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.35)]'
                    : 'border-slate-800 bg-slate-950/70 text-slate-400'
                }`}
              >
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    active ? 'bg-amber-400' : 'bg-slate-700'
                  }`}
                />
                <span className="mt-1 font-mono text-[10px] font-semibold">
                  CH{ch + 1}
                </span>
              </div>
            );
          })}
        </div>

        <p
          data-testid="bitwise-expr-display"
          className="mt-2 truncate font-mono text-[11px] text-sky-300"
          title={bitwiseExpression}
        >
          {bitwiseExpression}
        </p>
      </div>

      {/* Potenciómetro A0 (0..1023) + Zona Freeze */}
      <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="pot-speed-slider"
            className="text-xs font-medium text-slate-200"
          >
            Velocidad (A0: {potAdc})
          </label>
          <span
            data-testid="speed-status-badge"
            className={`rounded-md px-2 py-0.5 font-mono text-xs font-semibold ${
              engineState.isFrozen
                ? 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                : 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
            }`}
          >
            {engineState.isFrozen
              ? 'FREEZE (Quieto)'
              : `${engineState.currentIntervalMs} ms`}
          </span>
        </div>

        <input
          id="pot-speed-slider"
          data-testid="pot-speed-slider"
          type="range"
          min={0}
          max={1023}
          step={1}
          value={potAdc}
          onChange={(e) => onPotAdcChange(Number(e.target.value))}
          aria-label="Potenciómetro de velocidad del secuenciador"
          className="mt-2 h-2 w-full cursor-pointer accent-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        />
        <div className="mt-1 flex justify-between text-[10px] text-slate-400">
          <span>0 (Freeze &lt;50)</span>
          <span>512</span>
          <span>1023 (80 ms)</span>
        </div>
      </div>

      {/* Patrón + Blackout + Full On */}
      <div className="mt-3 space-y-2">
        <button
          type="button"
          data-testid="btn-cycle-pattern"
          onClick={onCyclePattern}
          aria-label="Cambiar patrón de secuencia (Atajo P)"
          className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-blue-500/60 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <span className="flex items-center gap-2">
            <RefreshCw className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
            Patrón: {PATTERN_LABELS[engineState.pattern]}
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
            P
          </span>
        </button>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="btn-blackout"
            aria-pressed={blackoutActive}
            onClick={onToggleBlackout}
            aria-label="Activar o desactivar Blackout (Atajo B)"
            className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 ${
              blackoutActive
                ? 'border-rose-500 bg-rose-600/30 text-rose-100 shadow-[0_0_15px_rgba(244,63,94,0.3)]'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
            }`}
          >
            <PowerOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Blackout</span>
            <kbd className="rounded bg-slate-800/90 px-1 text-[10px] text-slate-300">
              B
            </kbd>
          </button>

          <button
            type="button"
            data-testid="btn-full-on"
            disabled={!enableFullOn}
            onPointerDown={(e) => {
              e.preventDefault();
              if (enableFullOn) {
                onFullOnPressChange(true);
              }
            }}
            onPointerUp={() => onFullOnPressChange(false)}
            onPointerCancel={() => onFullOnPressChange(false)}
            onPointerLeave={() => onFullOnPressChange(false)}
            onBlur={() => onFullOnPressChange(false)}
            onKeyDown={(e) => {
              if (
                enableFullOn &&
                (e.key === ' ' || e.key === 'Enter') &&
                !e.repeat
              ) {
                e.preventDefault();
                onFullOnPressChange(true);
              }
            }}
            onKeyUp={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                onFullOnPressChange(false);
              }
            }}
            aria-pressed={enableFullOn && fullOnPressed}
            aria-label="Pulsador momentáneo Full On (Atajo F)"
            className={`flex select-none items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              !enableFullOn
                ? 'cursor-not-allowed border-slate-800 bg-slate-900/40 text-slate-500'
                : fullOnPressed
                  ? 'border-amber-400 bg-amber-500/35 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.45)]'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
            }`}
          >
            <Zap className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Full On</span>
            <kbd className="rounded bg-slate-800/90 px-1 text-[10px] text-amber-200">
              F
            </kbd>
          </button>
        </div>
      </div>

      {/* Seguro eléctrico ENABLE_FULL_ON + advertencia 4x */}
      <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-900/60 px-3 py-2">
        <div className="flex items-center gap-1.5 text-[11px] text-amber-300/90">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Full On = {CHANNEL_COUNT}x consumo térmica 220V</span>
        </div>
        <button
          type="button"
          data-testid="toggle-enable-full-on"
          role="switch"
          aria-checked={enableFullOn}
          onClick={onToggleEnableFullOn}
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
            enableFullOn
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
              : 'border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          {enableFullOn ? 'Habilitado' : 'Bloqueado'}
        </button>
      </div>
    </motion.aside>
  );
}
