// Sync over the run, for the end-screen graph (screens/syncGraph.ts). Pure logic.
//
// Sync is sampled at a flat interval of play time. When there are too many samples (a long
// Endless run), every other one is dropped and the interval doubles, so the trace always fits
// in a fixed size while staying evenly spaced.

import { CONFIG } from './config';
import type { GameState } from './state';

export interface TraceMark {
  t: number; // s of play time
  what: 'sync' | 'car'; // a Miss (sync) or a hit (car health)
  cause: string; // same labels as sim/losses.ts, e.g. "SHIFT", "POTHOLE"
  amount: number;
}

export interface SyncTrace {
  stepS: number; // play time between samples; doubles each time the trace is thinned
  values: number[]; // sync at t = 0, stepS, 2·stepS, ...
  marks: TraceMark[];
}

const MAX_MARKS = 400; // a very long run keeps its newest marks

export function newTrace(): SyncTrace {
  return { stepS: CONFIG.trace.sampleS, values: [], marks: [] };
}

/** Called every tick: takes a sample when the next one is due, thinning the trace if it is full. */
export function sampleSync(s: GameState): void {
  const tr = s.trace;
  while (tr.values.length * tr.stepS <= s.runTime) {
    tr.values.push(s.sync);
    if (tr.values.length > CONFIG.trace.maxPoints) {
      tr.values = tr.values.filter((_, i) => i % 2 === 0);
      tr.stepS *= 2;
    }
  }
}

/** Called for every loss (sim/losses.ts) so the graph can show where it happened. */
export function markTrace(s: GameState, what: TraceMark['what'], cause: string, amount: number): void {
  s.trace.marks.push({ t: s.runTime, what, cause, amount });
  if (s.trace.marks.length > MAX_MARKS) s.trace.marks.shift();
}
