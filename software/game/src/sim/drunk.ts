import { CONFIG } from './config';

/** Drunkenness d = 1 - sync/100, clamped to 0..1. */
export function drunkenness(sync: number): number {
  return Math.min(1, Math.max(0, 1 - sync / 100));
}

/** Extra ms between a key and the car reacting. */
export function inputDelayMs(d: number): number {
  return CONFIG.maxInputDelayMs * d;
}

export function bac(d: number): number {
  return CONFIG.bacSober + CONFIG.bacRange * d;
}

/** Visual effect levels for render and HUD (all 0..1 unless stated). */
export function effectLevels(d: number) {
  return {
    rollDeg: 10 * d,
    blurPx: 3 * d * d,
    tunnel: d,
    tint: d,
    storm: 0.25 + 0.75 * d,
  };
}
