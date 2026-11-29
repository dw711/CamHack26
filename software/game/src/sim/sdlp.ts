import { LEFT_LANE_X, RIGHT_LANE_X } from './config';
import type { GameState } from './state';

/**
 * Log the car's offset from the centre of the lane it is in, every sim tick.
 * (The spec measured from the left lane only, but then every overtake round an obstacle
 * counted as metres of weaving; now only wandering within a lane counts.)
 */
export function logLane(s: GameState): void {
  const off = s.car.x - (s.car.x < 0 ? LEFT_LANE_X : RIGHT_LANE_X);
  s.sdlp.n += 1;
  s.sdlp.sum += off;
  s.sdlp.sumSq += off * off;
}

/** Standard deviation of lateral position, in cm. */
export function sdlpCm(s: GameState): number {
  const { n, sum, sumSq } = s.sdlp;
  if (n < 2) return 0;
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sumSq / n - mean * mean)) * 100;
}

/** Plain-language verdict. Not a BAC mapping: that needs a source first (spec, "Still to answer"). */
export function sdlpVerdict(cm: number): string {
  if (cm < 25) return 'Steady in lane';
  if (cm < 45) return 'Noticeable weaving';
  if (cm < 80) return 'Weaving all over the lane';
  return 'All over the road';
}
