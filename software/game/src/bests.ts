// Personal bests on this machine: furthest distance in Endless, fastest time home in Drive Home,
// kept separately for Easy and Hard. Stored in the browser (localStorage), so they belong to this
// laptop only and vanish if the browser data is cleared. Not a leaderboard (spec: no leaderboard).
//
// Storage can be missing or blocked (private window, previews), so every read and write is
// wrapped and the game works the same without it; bests are then just not remembered.

import type { Difficulty, GameState } from './sim/state';

const KEY = 'out-of-sync.bests.v1'; // bump the version if the stored shape changes

interface Stored {
  endless: Partial<Record<Difficulty, number>>; // metres, higher is better
  driveHome: Partial<Record<Difficulty, number>>; // seconds of play to get home, lower is better
}

/** What the end screen shows: the best before this run, this run, and whether it beat it. */
export interface BestLine {
  kind: 'distance' | 'time';
  best: number | null; // the best so far, including this run (null: none yet)
  yours: number | null; // this run (null: Drive Home not finished, so no time)
  isNew: boolean;
}

function load(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (raw && typeof raw === 'object') return { endless: raw.endless ?? {}, driveHome: raw.driveHome ?? {} };
  } catch {
    // Unreadable or blocked storage: start empty.
  }
  return { endless: {}, driveHome: {} };
}

function save(b: Stored): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(b));
  } catch {
    // Storage full or blocked: the best is just not remembered.
  }
}

/** Call once when a run ends. Saves a new best and returns the line for the end screen. */
export function recordRun(s: GameState): BestLine | null {
  const r = s.result;
  if (!r) return null;
  const b = load();
  if (s.mode === 'endless') {
    const prev = b.endless[s.difficulty] ?? null;
    const yours = Math.round(r.distance);
    const isNew = prev === null || yours > prev;
    if (isNew) save({ ...b, endless: { ...b.endless, [s.difficulty]: yours } });
    return { kind: 'distance', best: isNew ? yours : prev, yours, isNew };
  }
  if (s.mode === 'driveHome') {
    const prev = b.driveHome[s.difficulty] ?? null;
    // Only a run that got home has a time. runTime freezes at home (the cutscene doesn't count).
    const yours = r.outcome === 'HOME SAFE' ? Math.round(s.runTime * 10) / 10 : null;
    const isNew = yours !== null && (prev === null || yours < prev);
    if (isNew) save({ ...b, driveHome: { ...b.driveHome, [s.difficulty]: yours } });
    return { kind: 'time', best: isNew ? yours : prev, yours, isNew };
  }
  return null;
}

/** Wipes every best (K twice on the title screen), e.g. between demo days. */
export function clearBests(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing stored, or storage blocked: nothing to clear.
  }
}

/** 83.4 s -> "1:23.4". */
export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const rest = (sec - m * 60).toFixed(1).padStart(4, '0');
  return `${m}:${rest}`;
}
