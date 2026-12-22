import { PATTERN_ORDER, type PatternId } from './sequencerBitEngine';

export interface ParsedArduinoTelemetry {
  readonly logicalMask: number;
  readonly pattern: PatternId;
  readonly intervalMs: number;
  readonly isFrozen: boolean;
}

export interface SequencerControlSource {
  readonly id: string;
  readonly label: string;
  readonly isConnected: boolean;
}

const TELEMETRY_REGEX = /^MASK:([01]{4})\s+PAT:([012])\s+INT:(\d+)\s+FRZ:([01])$/;

/**
 * Checks whether the browser supports the Web Serial API.
 */
export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

/**
 * Parses a single telemetry line from the Arduino firmware:
 * e.g. "MASK:0001 PAT:0 INT:1500 FRZ:0"
 * Returns null cleanly if malformed or empty.
 */
export function parseArduinoTelemetryLine(line: string): ParsedArduinoTelemetry | null {
  const trimmed = line.trim();
  if (trimmed.length === 0) {
    return null;
  }

  const match = TELEMETRY_REGEX.exec(trimmed);
  if (!match) {
    return null;
  }

  const maskStr = match[1];
  const patStr = match[2];
  const intStr = match[3];
  const frzStr = match[4];

  if (!maskStr || !patStr || !intStr || !frzStr) {
    return null;
  }

  const logicalMask = Number.parseInt(maskStr, 2);
  const patIndex = Number.parseInt(patStr, 10);
  const intervalMs = Number.parseInt(intStr, 10);
  const pattern = PATTERN_ORDER[patIndex];

  if (!pattern || !Number.isFinite(intervalMs) || intervalMs < 0) {
    return null;
  }

  return {
    logicalMask,
    pattern,
    intervalMs,
    isFrozen: frzStr === '1',
  };
}
