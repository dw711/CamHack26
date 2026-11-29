import { describe, expect, it } from 'vitest';
import { band } from '../src/sim/car';
import { CONFIG } from '../src/sim/config';
import { botEvents, createBot } from '../src/sim/bot';
import { createState, startRun, step } from '../src/sim/sim';
import type { Action, GameState, InputEvent, Role } from '../src/sim/state';

const DT = 1 / CONFIG.tickHz;
const TICK = 1000 / CONFIG.tickHz;

/** Runs the sim; human (if given) plays like a person at the keyboard, returning key events. */
function run(s: GameState, seconds: number, human?: (s: GameState, now: number) => InputEvent[], onTick?: (s: GameState) => void) {
  startRun(s, 0);
  for (let i = 1; i <= seconds * CONFIG.tickHz && s.phase === 'playing'; i++) {
    const now = i * TICK;
    step(s, human ? human(s, now) : [], DT, now);
    onTick?.(s);
  }
}

const press = (s: GameState, a: Action, down: boolean, now: number): InputEvent[] => (s.raw[a] === down ? [] : [{ action: a, down, t: now }]);

describe('demo bot', () => {
  // The demo plays like a person: it gets round, but with uneven timing and the odd crash.
  const seeds = [1, 11, 42, 123, 300, 2024, 7, 8];
  const runs = seeds.map((seed) => {
    const s = createState(seed, 0, 'demo', 'easy');
    let maxSpeed = 0;
    run(s, 150, undefined, (st) => (maxSpeed = Math.max(maxSpeed, st.car.speed)));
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

// Stand-ins for a person who reacts REACT_MS after the bot's half.
const REACT_MS = 80;

const humans: Record<Role, () => (s: GameState, now: number) => InputEvent[]> = {
  stick: () => (s, now) => {
    const at = s.rawDownAt.clutch;
    if (s.raw.shiftUp) return press(s, 'shiftUp', false, now);
    if (s.raw.shiftDown) return press(s, 'shiftDown', false, now);
    if (!s.raw.clutch || s.shiftRatedThisClutch || at === null || now - at < REACT_MS) return [];
    const [lo, hi] = band(s.car.gear);
    if (s.car.speed >= hi - 8) return press(s, 'shiftUp', true, now);
    if (s.car.speed < lo + 8) return press(s, 'shiftDown', true, now);
    return [];
  },
  clutch: () => {
    let gasSeenAt: number | null = null;
    let shiftFrom = 0;
    return (s, now) => {
      const car = s.car;
      const stopped = car.speed < CONFIG.movingThreshold && !car.connected;
      if (!car.engineOn) return press(s, 'clutch', true, now);
      if (stopped) {
        if (!s.raw.clutch) return press(s, 'clutch', true, now);
        if (s.raw.gas) gasSeenAt ??= now;
        if (gasSeenAt !== null && now - gasSeenAt >= REACT_MS) {
          gasSeenAt = null;
          return press(s, 'clutch', false, now);
        }
        return [];
      }
      gasSeenAt = null;
      const bot = s.bot!;
      if (bot.stopAt !== null) return press(s, 'clutch', car.speed < 35, now); // clutch in for the stop
      const [lo, hi] = band(car.gear);
      if (!s.raw.clutch && ((car.gear < 4 && car.speed >= hi - 3) || (car.gear > 1 && car.speed < lo + 3))) {
        shiftFrom = car.gear;
        return press(s, 'clutch', true, now);
      }
      if (s.raw.clutch && car.gear !== shiftFrom) return press(s, 'clutch', false, now);
      return [];
    };
  },
  gas: () => {
    let brakeUntil = 0;
    return (s, now) => {
      const c = s.corner;
      if (c && c.steerAt !== null && c.brakeAt === null && now - c.steerAt >= REACT_MS) brakeUntil = now + 300;
      if (now < brakeUntil) return [...press(s, 'gas', false, now), ...press(s, 'brake', true, now)];
      const out = press(s, 'brake', false, now);
      const stopped = s.car.speed < CONFIG.movingThreshold && !s.car.connected;
      if (stopped && s.pullAwayClutchUpAt !== null && now - s.pullAwayClutchUpAt < REACT_MS) return out; // reaction time
      return [...out, ...press(s, 'gas', s.car.speed < 60, now)];
    };
  },
  steer: () => {
    // The steering part of the bot stands in for a person; it steers into bends as the cue opens.
    const helper = createBot(['steer']);
    return (s, now) => botEvents(s, helper, now);
  },
};

describe('practice', () => {
  for (const role of ['stick', 'clutch', 'gas', 'steer'] as Role[]) {
    it(`${role}: the bots play the rest and the person gets ${CONFIG.practice.attempts} rated attempts`, () => {
      const s = createState(3, 0, 'practice', 'hard', role);
      const human = humans[role]();
      run(s, 400, human);
      expect(s.result?.outcome).toBe('PRACTICE DONE');
      const mine = s.practice!.results;
      expect(mine.length).toBe(CONFIG.practice.attempts);
      // A person who reacts in time is rated well: most attempts are not Misses.
      expect(mine.filter((r) => r.rating === 'MISS').length).toBeLessThanOrEqual(2);
      expect(s.sync).toBe(CONFIG.practice.sync);
    });
  }

  it('ignores keys for the other roles', () => {
    const s = createState(3, 0, 'practice', 'hard', 'stick');
    startRun(s, 0);
    step(s, [{ action: 'brake', down: true, t: 1 }], DT, TICK);
    expect(s.raw.brake).toBe(false);
  });

  it('a stick that never comes is a Miss, after the window', () => {
    const s = createState(3, 0, 'practice', 'hard', 'stick');
    run(s, 60); // nobody on the stick
    const mine = s.practice!.results;
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((r) => r.rating === 'MISS')).toBe(true);
  });
});
