import { CONFIG } from './config';
import type { GameState, Rating, Role, SyncKind } from './state';

/** Rate a gap (ms) against a window: thirds give PERFECT / GREAT / GOOD, outside is MISS. */
export function rate(gapMs: number, windowMs: number): Rating {
  if (gapMs < 0 || gapMs > windowMs) return 'MISS';
  if (gapMs < windowMs / 3) return 'PERFECT';
  if (gapMs < (2 * windowMs) / 3) return 'GREAT';
  return 'GOOD';
}

export function multiplier(streak: number): number {
  return Math.min(CONFIG.maxMultiplier, 1 + 0.5 * streak);
}

const MAX_RATINGS = 12;

/** Apply one rated sync event: sync, streak, points, and the pop for the late player. */
export function applyRating(
  s: GameState,
  kind: SyncKind,
  rating: Rating,
  late: Role,
  gapMs: number | null,
  t: number,
  note = '',
): void {
  s.sync = Math.min(100, Math.max(0, s.sync + CONFIG.syncDelta[rating]));
  if (rating === 'PERFECT' || rating === 'GREAT') s.streak += 1;
  else if (rating === 'MISS') s.streak = 0;
  s.bestStreak = Math.max(s.bestStreak, s.streak);
  s.syncPoints += Math.round(CONFIG.points[rating] * multiplier(s.streak));
  s.lateCounts[late] += 1;
  s.ratings.push({ id: s.nextRatingId++, kind, rating, late, gapMs, t, note });
  if (s.ratings.length > MAX_RATINGS) s.ratings.shift();
}

export function drainSync(s: GameState, dt: number): void {
  s.sync = Math.max(0, s.sync - CONFIG.syncDrainPerSec * dt);
}
