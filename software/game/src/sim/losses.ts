// What lost the team points: every Miss (sync) and every hit (car health), so the HUD can
// list them as they happen and the end screen can total them by cause. Pure logic.

import type { GameState } from './state';
import { markTrace } from './trace';

export interface Loss {
  id: number;
  t: number; // ms
  what: 'sync' | 'car'; // which meter it came off
  amount: number; // how much was lost (positive)
  cause: string; // short label, also the key the end screen totals by, e.g. "SHIFT", "POTHOLE"
  note: string; // detail, e.g. "stick 410 ms late"
  streakLost: number; // streak broken by this loss (0 if none)
}

const MAX_LOSSES = 40; // kept for the HUD list; the totals keep counting past this

export function recordLoss(s: GameState, what: Loss['what'], amount: number, cause: string, note = '', streakLost = 0): void {
  if (amount <= 0 && streakLost === 0) return;
  s.losses.push({ id: s.nextLossId++, t: s.now, what, amount, cause, note, streakLost });
  if (s.losses.length > MAX_LOSSES) s.losses.shift();
  const tally = (s.lossTally[cause] ??= { count: 0, sync: 0, car: 0 });
  tally.count += 1;
  tally[what] += amount;
  if (amount > 0) markTrace(s, what, cause, amount);
}

/** The causes that cost the most, worst first: by count, then by amount. */
export function worstCauses(s: GameState, n = 4): { cause: string; count: number; sync: number; car: number }[] {
  return Object.entries(s.lossTally)
    .map(([cause, v]) => ({ cause, ...v }))
    .sort((a, b) => b.count - a.count || b.sync + b.car - (a.sync + a.car))
    .slice(0, n);
}
