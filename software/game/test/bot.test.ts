import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { createState, startRun, step } from '../src/sim/sim';
import type { GameState } from '../src/sim/state';

const DT = 1 / CONFIG.tickHz;
const TICK = 1000 / CONFIG.tickHz;

/** Runs the sim with no player input (the demo bot presses every key). */
function run(s: GameState, seconds: number, onTick?: (s: GameState) => void) {
  startRun(s, 0);
  for (let i = 1; i <= seconds * CONFIG.tickHz && s.phase === 'playing'; i++) {
    step(s, [], DT, i * TICK);
    onTick?.(s);
  }
}

describe('demo bot', () => {
  // The demo plays like a person: it gets round, but with uneven timing and the odd crash.
  const seeds = [1, 11, 42, 123, 300, 2024, 7, 8];
  const runs = seeds.map((seed) => {
    const s = createState(seed, 0, 'demo', 'easy');
    let maxSpeed = 0;
    run(s, 150, (st) => (maxSpeed = Math.max(maxSpeed, st.car.speed)));
    return { seed, s, maxSpeed };
  });

  for (const { seed, s, maxSpeed } of runs) {
    it(`gets round the lap, never head-on (seed ${seed})`, () => {
      expect(s.car.z).toBeGreaterThan(s.route.length - 100);
      expect(s.headOn).toBeNull(); // oncoming cars are always seen, and collisions with them stay off
      expect(s.phase).toBe('playing');
      expect(s.sync).toBeGreaterThanOrEqual(CONFIG.bot.demoMinSync);
      expect(maxSpeed).toBeLessThanOrEqual(CONFIG.bot.cruiseKmh + 5);
    });
  }

  it('is imperfect: some non-PERFECT ratings, some Misses, some hits', () => {
    const ratings = runs.flatMap((r) => r.s.ratings.map((x) => x.rating));
    expect(ratings.filter((r) => r !== 'PERFECT').length).toBeGreaterThan(ratings.length / 4);
    expect(ratings).toContain('MISS');
    expect(runs.filter((r) => r.s.route.obstacles.some((o) => o.hit)).length).toBeGreaterThanOrEqual(seeds.length / 2);
    expect(runs.every((r) => r.s.health > 0)).toBe(true);
  });
});
