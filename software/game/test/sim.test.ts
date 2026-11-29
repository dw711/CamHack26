import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { drunkenness, inputDelayMs, bac } from '../src/sim/drunk';
import { generateRoute } from '../src/sim/route';
import { createState, startRun, step } from '../src/sim/sim';
import type { Action, GameState, InputEvent } from '../src/sim/state';
import { rate } from '../src/sim/sync';
import { logLane, sdlpCm } from '../src/sim/sdlp';
import { crash } from '../src/sim/health';
import { topSpeedFactor, windowScale } from '../src/sim/modes';

const DT = 1 / 60;
const TICK = 1000 / 60;

/** Tiny driver: run ticks, feeding scheduled key events at their times. */
function harness(seed = 1, difficulty: 'easy' | 'hard' = 'hard') {
  const s = createState(seed, 0, 'driveHome', difficulty);
  // Empty road so tests aren't hit by obstacles or corner misses.
  s.route.obstacles = [];
  s.route.markers = [];
  s.route.chunks.forEach((c) => (c.curvature = 0));
  startRun(s, 0);
  let now = 0;
  const queue: InputEvent[] = [];
  return {
    s,
    key(action: Action, down: boolean, at: number) {
      queue.push({ action, down, t: at });
      queue.sort((a, b) => a.t - b.t);
    },
    until(t: number) {
      while (now + TICK <= t) {
        now += TICK;
        const evs: InputEvent[] = [];
        while (queue.length && queue[0].t <= now) evs.push(queue.shift()!);
        step(s, evs, DT, now);
      }
    },
  };
}

function last(s: GameState) {
  return s.ratings[s.ratings.length - 1];
}

describe('rating windows', () => {
  it('splits the window into thirds', () => {
    expect(rate(50, 300)).toBe('PERFECT');
    expect(rate(150, 300)).toBe('GREAT');
    expect(rate(250, 300)).toBe('GOOD');
    expect(rate(301, 300)).toBe('MISS');
    expect(rate(-1, 300)).toBe('MISS');
  });
});

describe('drunk model', () => {
  it('d = 1 - sync/100, full delay when fully drunk, BAC 0.02..0.16', () => {
    expect(drunkenness(100)).toBe(0);
    expect(drunkenness(0)).toBe(1);
    expect(inputDelayMs(1)).toBe(CONFIG.maxInputDelayMs);
    expect(bac(0)).toBeCloseTo(0.02);
    expect(bac(1)).toBeCloseTo(0.16);
  });
});

describe('pull-away and gears', () => {
  it('clutch up then gas within the window pulls away', () => {
    const h = harness();
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.key('gas', true, 550);
    h.until(2000);
    expect(last(h.s).kind).toBe('pullaway');
    expect(last(h.s).rating).toBe('PERFECT');
    expect(h.s.car.connected).toBe(true);
    expect(h.s.car.speed).toBeGreaterThan(10);
  });

  it('clutch up with no gas stalls (a Miss)', () => {
    const h = harness();
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.until(1500);
    expect(last(h.s).rating).toBe('MISS');
    expect(h.s.car.engineOn).toBe(false);
  });

  it('gas cannot accelerate past the top of 1st (rev limiter)', () => {
    const h = harness();
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.key('gas', true, 520);
    h.until(8000);
    expect(h.s.car.speed).toBeCloseTo(CONFIG.gearBands[0][1], 0);
  });

  it('shift with clutch held is rated on the clutch→stick gap and changes gear', () => {
    const h = harness();
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.key('gas', true, 520);
    h.key('clutch', true, 3000);
    h.key('shiftUp', true, 3060);
    h.key('shiftUp', false, 3100);
    h.key('clutch', false, 3200);
    h.until(4000);
    const r = h.s.ratings.find((x) => x.kind === 'gear')!;
    expect(r.rating).toBe('PERFECT');
    expect(r.gapMs).toBe(60);
    expect(h.s.car.gear).toBe(2);
  });

  it('shift without the clutch grinds: Miss, no gear change, 10% speed lost', () => {
    const h = harness();
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.key('gas', true, 520);
    h.until(2500);
    h.s.sync = 100; // no drunk delay, so the grind lands this tick
    const before = h.s.car.speed;
    h.key('shiftUp', true, 2510);
    h.until(2510 + CONFIG.earlyShiftGraceMs + 20); // the clutch gets a short grace before it grinds
    const r = h.s.ratings.find((x) => x.kind === 'gear')!;
    expect(r.rating).toBe('MISS');
    expect(r.late).toBe('clutch');
    expect(h.s.car.gear).toBe(1);
    expect(h.s.car.speed).toBeLessThan(before * 0.95);
  });

  it('stick a hair before the clutch still shifts, rated GOOD', () => {
    const h = harness();
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.key('gas', true, 520);
    h.until(2500);
    h.s.sync = 100;
    h.key('shiftUp', true, 2510);
    h.key('clutch', true, 2540); // 30 ms late
    h.until(2700);
    const r = h.s.ratings.find((x) => x.kind === 'gear')!;
    expect(r.rating).toBe('GOOD');
    expect(r.note).toContain('early');
    expect(h.s.car.gear).toBe(2);
  });

  it('shift down in 1st is ignored with no penalty', () => {
    const h = harness();
    h.key('shiftDown', true, 100);
    h.until(300);
    expect(h.s.ratings.length).toBe(0);
  });
});

describe('sync', () => {
  it('drains 1 per second and clamps at 0', () => {
    const h = harness();
    h.until(10_000);
    expect(h.s.sync).toBeCloseTo(CONFIG.startSync - 10, 0);
    h.s.sync = 0.5;
    h.until(12_000);
    expect(h.s.sync).toBe(0);
  });

  it('drunk delay holds the car back but ratings use real key times', () => {
    const h = harness();
    h.s.sync = 0; // d = 1, full input delay
    h.key('clutch', true, 100);
    h.key('clutch', false, 500);
    h.key('gas', true, 520);
    const delay = CONFIG.maxInputDelayMs;
    h.until(520 + delay / 2);
    expect(last(h.s).rating).toBe('PERFECT'); // rated at once on raw times
    expect(h.s.car.connected).toBe(false); // the car hasn't reacted yet
    h.until(520 + delay + 100);
    expect(h.s.car.connected).toBe(true);
  });
});

describe('route', () => {
  it('is deterministic for a seed', () => {
    expect(generateRoute(42)).toEqual(generateRoute(42));
    expect(generateRoute(42)).not.toEqual(generateRoute(43));
  });
});

describe('SDLP', () => {
  it('is 0 when the car holds the lane centre', () => {
    const h = harness();
    h.until(2000);
    expect(sdlpCm(h.s)).toBeLessThan(5);
  });
});

describe('tutorial mode', () => {
  it('has an empty straight road and no clock or sync drain', () => {
    const s = createState(5, 0, 'tutorial');
    expect(s.route.obstacles).toEqual([]);
    expect(s.route.markers).toEqual([]);
    startRun(s, 0);
    for (let i = 1; i <= 600; i++) step(s, [], DT, i * TICK);
    expect(s.clock).toBe(CONFIG.clockStartS);
    expect(s.sync).toBe(CONFIG.startSync);
    expect(s.phase).toBe('playing');
  });
});

describe('obstacles', () => {
  it('start after the clear stretch, keep coming, and never block both lanes', () => {
    for (const seed of [1, 2, 3, 42, 999]) {
      const r = generateRoute(seed);
      const fixed = r.obstacles.filter((o) => o.speed === 0).sort((a, b) => a.z - b.z);
      expect(fixed[0].z).toBeGreaterThanOrEqual(CONFIG.clearStartM);
      for (let i = 1; i < fixed.length; i++) expect(fixed[i].z - fixed[i - 1].z).toBeGreaterThanOrEqual(CONFIG.obstacleGapM);
      expect(r.obstacles.filter((o) => o.kind !== 'oncoming').length).toBeGreaterThanOrEqual(6);
    }
  });

  it('driving into roadworks cones costs health and speed', () => {
    const h = harness();
    h.s.route.obstacles = [{ id: 1, kind: 'cones', z: 20, x: h.s.car.x, w: 2.4, speed: 0, hit: false }];
    h.s.car.connected = true;
    h.s.car.speed = 30;
    h.key('gas', true, 10);
    h.until(4000);
    expect(h.s.health).toBe(CONFIG.startHealth - CONFIG.damage.cones);
    expect(h.s.route.obstacles[0].hit).toBe(true);
  });
});

describe('steering', () => {
  it('keeps its heading after the key is released instead of straightening', () => {
    const h = harness();
    h.s.sync = 100; // no drift, no delay
    h.s.car.connected = true;
    h.s.car.speed = 40;
    h.key('gas', true, 10);
    h.key('steerRight', true, 100);
    h.key('steerRight', false, 600);
    h.until(1500);
    const heading = h.s.car.heading;
    const x = h.s.car.x;
    expect(heading).toBeGreaterThan(0.02);
    h.until(2500);
    expect(h.s.car.heading).toBeCloseTo(heading, 3); // unchanged on a straight road
    expect(h.s.car.x).toBeGreaterThan(x); // still moving right
  });

  it('is grip-limited: full lock turns the car less sharply at high speed', () => {
    // How much heading 0.3 s of full right lock adds at a held speed (gear chosen to suit it).
    const turn = (kmh: number, gear: number) => {
      const h = harness();
      h.s.sync = 100;
      Object.assign(h.s.car, { connected: true, speed: kmh, gear });
      h.key('gas', true, 10);
      h.key('steerRight', true, 100);
      h.until(1000); // wheel fully over
      const before = h.s.car.heading;
      h.until(1300);
      return h.s.car.heading - before;
    };
    const slow = turn(50, 3);
    const fast = turn(120, 4);
    expect(fast).toBeGreaterThan(0);
    expect(fast).toBeLessThan(slow); // tightest radius grows as v^2 / grip
    // The tightest bend (143 m) can't be held at 120 km/h: full lock bends less than the road.
    const v = 120 / 3.6;
    expect(CONFIG.gripLateral / (v * v)).toBeLessThan(0.007);
  });
});

describe('multi-gear shift', () => {
  it('rates only the first shift in one clutch press', () => {
    const h = harness();
    h.s.car.gear = 3;
    h.key('clutch', true, 100);
    h.key('shiftDown', true, 150);
    h.key('shiftDown', false, 180);
    h.key('shiftDown', true, 700);
    h.key('shiftDown', false, 730);
    h.until(1200);
    expect(h.s.car.gear).toBe(1);
    expect(h.s.ratings.filter((r) => r.kind === 'gear').map((r) => r.rating)).toEqual(['PERFECT']);
  });
});

describe('crashes', () => {
  it('slow the car only slightly and knock it away from the obstacle', () => {
    for (const kind of ['pothole', 'cones', 'car', 'oncoming', 'tree'] as const) {
      const s = createState(1, 0);
      s.car.speed = 60;
      s.car.x = -2; // left of the obstacle centre, so it should be knocked further left
      crash(s, { id: 1, kind, z: 0, x: -1.5, w: 2, speed: 0, hit: false });
      expect(s.car.speed).toBeGreaterThanOrEqual(60 * CONFIG.crash[kind].keep);
      expect(s.car.speed).toBeLessThan(60);
      expect(s.car.heading).toBeLessThan(0);
      expect(s.health).toBe(CONFIG.startHealth - CONFIG.damage[kind]);
    }
  });

  it('a tree knocks harder than a pothole', () => {
    const hit = (kind: 'pothole' | 'tree') => {
      const s = createState(1, 0);
      s.car.speed = 60;
      crash(s, { id: 2, kind, z: 0, x: 0.5, w: 1, speed: 0, hit: false });
      return { speed: s.car.speed, heading: Math.abs(s.car.heading), severity: s.lastHitSeverity };
    };
    const p = hit('pothole');
    const t = hit('tree');
    expect(t.speed).toBeLessThan(p.speed);
    expect(t.heading).toBeGreaterThan(p.heading);
    expect(t.severity).toBeGreaterThan(p.severity);
  });
});

describe('endless', () => {
  it('levels up every 20 s, tightens windows to a 40% floor, raises top speed', () => {
    const s = createState(3, 0, 'endless');
    startRun(s, 0);
    expect(windowScale(s)).toBe(1);
    s.level = 2;
    expect(windowScale(s)).toBeCloseTo(0.81);
    expect(topSpeedFactor(s)).toBeCloseTo(1.21);
    s.level = 30;
    expect(windowScale(s)).toBe(CONFIG.endlessWindowFloor);
  });

  it('spawns obstacles ahead, prunes them behind, and ends at 0 health', () => {
    const s = createState(3, 0, 'endless');
    startRun(s, 0);
    expect(s.route.obstacles.length).toBe(0);
    step(s, [], DT, TICK);
    expect(s.route.obstacles.length).toBeGreaterThan(0);
    expect(s.spawnedTo).toBeGreaterThanOrEqual(CONFIG.spawnAheadM);
    s.car.z = 2000;
    step(s, [], DT, 2 * TICK);
    expect(s.route.obstacles.every((o) => o.z > s.car.z - 60)).toBe(true);
    s.health = 0;
    step(s, [], DT, 3 * TICK);
    expect(s.phase).toBe('ended');
    expect(s.result!.outcome).toBe('WRECKED');
    expect(s.result!.score).toBe(Math.round(s.result!.distance) + s.syncPoints);
  });
});

describe('repair (Drive Home)', () => {
  const press = (h: ReturnType<typeof harness>, at: number, gaps = [0, 40, 80, 120]) => {
    (['steerRight', 'gas', 'shiftUp', 'clutch'] as const).forEach((a, i) => {
      h.key(a, true, at + gaps[i]);
      h.key(a, false, at + gaps[i] + 60);
    });
  };

  it('breaks down at 0 health; 3 synced presses restore 50 and need a pull-away', () => {
    const h = harness();
    h.s.health = 0;
    h.until(100);
    expect(h.s.repair).not.toBeNull();
    expect(h.s.car.engineOn).toBe(false);
    for (let i = 0; i < 3; i++) {
      const go = h.s.repair!.promptAt;
      press(h, go + 50);
      h.until(go + 400);
    }
    expect(h.s.repair).toBeNull();
    expect(h.s.health).toBe(CONFIG.repairRestore);
    expect(h.s.car.engineOn).toBe(true);
    expect(h.s.car.connected).toBe(false);
    expect(h.s.ratings.filter((r) => r.kind === 'repair').map((r) => r.rating)).toEqual(['PERFECT', 'PERFECT', 'PERFECT']);
  });

  it('a press before GO is a Miss and resets the count; the clock keeps running', () => {
    const h = harness();
    h.s.health = 0;
    h.until(100);
    const clock = h.s.clock;
    const go = h.s.repair!.promptAt;
    press(h, go + 50);
    h.until(go + 400);
    expect(h.s.repair!.good).toBe(1);
    h.key('gas', true, h.s.repair!.promptAt - 200);
    h.until(h.s.repair!.promptAt - 100);
    expect(h.s.repair!.good).toBe(0);
    expect(h.s.ratings[h.s.ratings.length - 1].note).toBe('too early');
    expect(h.s.clock).toBeLessThan(clock);
  });
});

describe('anti-farming', () => {
  it('spamming shifts earns one rating per cooldown, not one per shift', () => {
    const h = harness();
    h.s.car.connected = true;
    h.s.car.speed = 50;
    h.s.car.gear = 2;
    h.key('gas', true, 10);
    // 2 -> 3 -> 2 -> 3 ... every 400 ms, each a perfect 50 ms clutch-to-stick.
    for (let i = 0; i < 8; i++) {
      const t = 100 + i * 400;
      h.key('clutch', true, t);
      h.key(i % 2 ? 'shiftDown' : 'shiftUp', true, t + 50);
      h.key(i % 2 ? 'shiftDown' : 'shiftUp', false, t + 80);
      h.key('clutch', false, t + 150);
    }
    h.until(3500);
    const gear = h.s.ratings.filter((r) => r.kind === 'gear');
    expect(gear.length).toBe(1);
    expect(h.s.sync).toBeLessThan(CONFIG.startSync + CONFIG.syncDelta.PERFECT);
  });

  it('a shift the speed does not call for scores nothing', () => {
    const h = harness();
    h.s.car.connected = true;
    h.s.car.speed = 25; // fine in 1st; 3rd needs 45+
    h.s.car.gear = 2;
    h.key('clutch', true, 100);
    h.key('shiftUp', true, 150);
    h.until(400);
    expect(h.s.ratings.filter((r) => r.kind === 'gear')).toEqual([]);
    expect(h.s.car.gear).toBe(3); // the shift itself still happens
  });

  it('a late clutch is still a Miss even inside the cooldown', () => {
    const h = harness();
    h.s.car.connected = true;
    h.s.car.speed = 50;
    h.s.car.gear = 2;
    h.key('clutch', true, 100);
    h.key('shiftUp', true, 150);
    h.key('clutch', false, 300);
    h.key('clutch', true, 600);
    h.key('shiftDown', true, 1200); // 600 ms after the clutch
    h.until(1500);
    expect(h.s.ratings.filter((r) => r.kind === 'gear').map((r) => r.rating)).toEqual(['PERFECT', 'MISS']);
  });
});

describe('road sections', () => {
  it('alternates straights and bends, with one marker per bend', () => {
    const r = generateRoute(7);
    const kinds = r.chunks.slice(2, 16).map((c) => Math.sign(c.curvature));
    // Within a bend the direction never flips chunk to chunk.
    for (let i = 1; i < kinds.length; i++) if (kinds[i] !== 0 && kinds[i - 1] !== 0) expect(kinds[i]).toBe(kinds[i - 1]);
    // Every marker sits 30 m before the first chunk of a bend.
    for (const m of r.markers) {
      const i = Math.round((m.z + 30) / 100);
      expect(r.chunks[i].curvature).not.toBe(0);
      expect(r.chunks[i - 1].curvature).toBe(0);
    }
  });
});

describe('head-on crash', () => {
  it('ends the run as HEAD-ON CRASH after the crash animation, in Drive Home and Endless', () => {
    for (const mode of ['driveHome', 'endless'] as const) {
      const s = createState(5, 0, mode);
      s.route.markers = [];
      startRun(s, 0);
      Object.assign(s.car, { connected: true, speed: 60, gear: 3, x: 1.75, z: 200 });
      s.route.obstacles = [{ id: 99, kind: 'oncoming', z: 201, x: 1.75, w: 1.8, speed: -45, hit: false }];
      const health = s.health;
      step(s, [], DT, 1000);
      expect(s.phase).toBe('crashing');
      expect(s.headOn?.speed).toBeCloseTo(60, 0);
      expect(s.health).toBe(health); // no damage: the run simply ends
      step(s, [], 0, 1000 + CONFIG.headOnAnimMs - 1);
      expect(s.phase).toBe('crashing');
      step(s, [], 0, 1000 + CONFIG.headOnAnimMs);
      expect(s.phase).toBe('ended');
      expect(s.result?.outcome).toBe('HEAD-ON CRASH');
    }
  });
});

describe('stalling in 1st', () => {
  const pullAway = (h: ReturnType<typeof harness>) => {
    h.s.sync = 100;
    h.key('clutch', true, 100);
    h.key('gas', true, 480);
    h.key('clutch', false, 500);
  };
  it('lifting off the gas after a pull-away idles forward instead of stalling', () => {
    const h = harness();
    pullAway(h);
    h.key('gas', false, 900);
    h.until(4000);
    expect(h.s.car.engineOn).toBe(true);
    expect(h.s.car.speed).toBeCloseTo(CONFIG.idleCreepKmh, 0);
    expect(h.s.ratings.some((r) => r.kind === 'stall')).toBe(false);
  });
  it('braking to a stop without the clutch still stalls', () => {
    const h = harness();
    pullAway(h);
    h.key('gas', false, 900);
    h.key('brake', true, 1500);
    h.until(4000);
    expect(h.s.car.engineOn).toBe(false);
    expect(last(h.s).note).toContain('stopped without clutch');
  });
});

describe('bends taken without the brake-and-steer cue', () => {
  const bend = (x: number, heading: number) => {
    const h = harness();
    h.s.sync = 100;
    h.s.route.markers = [{ z: 20, dir: 1, endZ: 250 }];
    Object.assign(h.s.car, { connected: true, speed: 60, gear: 3, x, heading });
    h.key('gas', true, 10);
    h.until(6000);
    return h.s.ratings.filter((r) => r.kind === 'corner');
  };
  it('are not a Miss if the car stays on the road', () => {
    expect(bend(-1.75, 0)).toEqual([]);
  });
  it('are a Miss if the car runs off the road before the bend ends', () => {
    const r = bend(-2.5, -0.05); // drifting left towards the verge
    expect(r).toHaveLength(1);
    expect(r[0].rating).toBe('MISS');
    expect(r[0].note).toContain('ran wide');
  });
});

describe('what lost you points', () => {
  it('records each Miss and each hit, and totals them by cause', () => {
    const h = harness();
    h.s.streak = 3;
    h.key('shiftUp', true, 100); // no clutch: a grind after the grace
    h.until(400);
    const miss = h.s.losses.find((l) => l.cause === 'SHIFT')!;
    expect(miss.what).toBe('sync');
    expect(miss.amount).toBe(-CONFIG.syncDelta.MISS);
    expect(miss.streakLost).toBe(3);
    crash(h.s, { id: 7, kind: 'pothole', z: 0, x: h.s.car.x, w: 1.1, speed: 0, hit: false });
    const hit = h.s.losses.find((l) => l.cause === 'POTHOLE')!;
    expect(hit).toMatchObject({ what: 'car', amount: CONFIG.damage.pothole });
    expect(h.s.lossTally.SHIFT.count).toBe(1);
    expect(h.s.lossTally.POTHOLE.car).toBe(CONFIG.damage.pothole);
  });
});

describe('easy difficulty', () => {
  it('has a warm-up with no sync drain; hard drains from the start', () => {
    const easy = harness(1, 'easy');
    const hard = harness(1, 'hard');
    easy.until(10000);
    hard.until(10000);
    expect(easy.s.sync).toBe(CONFIG.startSync);
    expect(hard.s.sync).toBeLessThan(CONFIG.startSync - 5);
  });

  it('stalls cost nothing and the engine restarts by itself', () => {
    const h = harness(1, 'easy');
    h.key('clutch', true, 100);
    h.key('clutch', false, 500); // no gas: stalls
    h.until(3000);
    expect(h.s.ratings.some((r) => r.kind === 'stall')).toBe(false);
    expect(h.s.sync).toBe(CONFIG.startSync);
    expect(h.s.car.engineOn).toBe(true); // restarted
    // The same on hard is a Miss and stays stalled.
    const hard = harness(1, 'hard');
    hard.key('clutch', true, 100);
    hard.key('clutch', false, 500);
    hard.until(3000);
    expect(hard.s.ratings.some((r) => r.kind === 'stall' && r.rating === 'MISS')).toBe(true);
    expect(hard.s.car.engineOn).toBe(false);
  });

  it('lane assist eases an unsteered car back to its lane', () => {
    const drift = (difficulty: 'easy' | 'hard') => {
      const h = harness(1, difficulty);
      h.s.sync = 100;
      Object.assign(h.s.car, { connected: true, speed: 50, gear: 3, x: -2.6, heading: 0 });
      h.key('gas', true, 10);
      h.until(6000);
      return Math.abs(h.s.car.x - -1.75);
    };
    expect(drift('easy')).toBeLessThan(0.3);
    expect(drift('hard')).toBeGreaterThan(0.6);
  });
});

describe('easy tuning', () => {
  it('widens every window, lengthens the clock, and leaves Hard alone', () => {
    const easy = createState(3, 0, 'driveHome', 'easy');
    const hard = createState(3, 0, 'driveHome', 'hard');
    expect(windowScale(easy)).toBe(CONFIG.easy.windowScale);
    expect(windowScale(hard)).toBe(1);
    expect(easy.clock).toBe(CONFIG.easy.clockStartS);
    expect(hard.clock).toBe(CONFIG.clockStartS);
  });

  it('lets a stick press 150 ms before the clutch shift on Easy but grind on Hard', () => {
    for (const difficulty of ['easy', 'hard'] as const) {
      const s = createState(3, 0, 'driveHome', difficulty);
      startRun(s, 0);
      s.car.gear = 2;
      s.car.speed = 50;
      s.car.connected = true;
      const ev = (action: Action, down: boolean, t: number): InputEvent => ({ action, down, t });
      step(s, [ev('shiftUp', true, 5000)], DT, 5000);
      step(s, [ev('clutch', true, 5150)], DT, 5150);
      for (let t = 5150; t < 5850; t += TICK) step(s, [], DT, t);
      expect(s.car.gear).toBe(difficulty === 'easy' ? 3 : 2);
    }
  });
});

/** Easy harness, already rolling in 2nd at 40 km/h with the driveline engaged. */
function rolling() {
  const h = harness(1, 'easy');
  Object.assign(h.s.car, { gear: 2, speed: 40, connected: true });
  return h;
}

describe('easy clutch', () => {
  it('keeps pushing for a moment after the clutch goes in, then coasts', () => {
    const h = rolling();
    h.key('gas', true, 100);
    h.until(500);
    h.key('clutch', true, 500);
    h.until(560); // inside the fade: still speeding up
    const during = h.s.car.speed;
    h.until(600);
    expect(h.s.car.speed).toBeGreaterThan(during);
    h.until(1200); // well past it: coasting
    const after = h.s.car.speed;
    h.until(1500);
    expect(h.s.car.speed).toBeLessThan(after);
  });

  it('cuts at once on Hard', () => {
    const h = harness(1, 'hard');
    Object.assign(h.s.car, { gear: 2, speed: 40, connected: true });
    h.key('gas', true, 100);
    h.key('clutch', true, 500);
    h.until(560);
    const v = h.s.car.speed;
    h.until(620);
    expect(h.s.car.speed).toBeLessThan(v);
  });
});

describe('easy gas hold', () => {
  it('one W tap keeps the gas on for gasHoldMs, then lets go', () => {
    const h = rolling();
    h.key('gas', true, 100);
    h.key('gas', false, 150);
    h.until(100 + CONFIG.easy.gasHoldMs - 100);
    expect(h.s.raw.gas).toBe(true);
    h.until(100 + CONFIG.easy.gasHoldMs + 50);
    expect(h.s.raw.gas).toBe(false);
  });

  it('another tap restarts the timer', () => {
    const h = rolling();
    h.key('gas', true, 100);
    h.key('gas', false, 150);
    h.key('gas', true, 1500);
    h.key('gas', false, 1550);
    h.until(1500 + CONFIG.easy.gasHoldMs - 100);
    expect(h.s.raw.gas).toBe(true);
  });

  it('S cancels the hold and W must be pressed again', () => {
    const h = rolling();
    h.key('gas', true, 100);
    h.key('gas', false, 150);
    h.key('brake', true, 500);
    h.key('brake', false, 700);
    h.until(800);
    expect(h.s.raw.gas).toBe(false);
  });

  it('never runs out while the clutch is held, and carries on after it', () => {
    const h = rolling();
    h.key('gas', true, 100);
    h.key('gas', false, 150);
    h.key('clutch', true, 1500);
    h.key('shiftUp', true, 1600);
    h.key('shiftUp', false, 1650);
    h.key('clutch', false, 3000); // timer ran out at 2100, mid-shift
    h.until(3500);
    expect(h.s.raw.gas).toBe(true);
    expect(h.s.car.gear).toBe(3);
    h.until(3000 + CONFIG.easy.gasHoldMs + 50);
    expect(h.s.raw.gas).toBe(false);
  });

  it('pulls away from a stop with a W tap while the clutch is down', () => {
    const h = harness(1, 'easy');
    h.key('clutch', true, 100);
    h.key('gas', true, 400);
    h.key('gas', false, 450);
    h.key('clutch', false, 600);
    h.until(2000);
    expect(last(h.s).kind).toBe('pullaway');
    expect(last(h.s).rating).not.toBe('MISS');
    expect(h.s.car.connected).toBe(true);
    expect(h.s.car.speed).toBeGreaterThan(CONFIG.pullAwaySpeed);
  });

  it('is off on Hard: releasing W releases the gas', () => {
    const h = harness(1, 'hard');
    h.key('gas', true, 100);
    h.key('gas', false, 150);
    h.until(300);
    expect(h.s.raw.gas).toBe(false);
  });
});

describe('lane weaving', () => {
  it('a clean move into the other lane does not count as weaving', () => {
    const s = createState(1, 0, 'driveHome', 'hard');
    for (let i = 0; i < 600; i++) {
      s.car.x = i < 300 ? -CONFIG.laneWidth / 2 : CONFIG.laneWidth / 2; // half the run in each lane, dead centre
      logLane(s);
    }
    expect(sdlpCm(s)).toBeLessThan(1);
  });
});
