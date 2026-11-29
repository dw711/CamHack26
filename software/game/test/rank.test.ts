import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { end } from '../src/sim/modes';
import { rankFromFraction, rankName, syncRank, timingPct } from '../src/sim/rank';
import { createState, startRun } from '../src/sim/sim';
import { applyRating } from '../src/sim/sync';
import type { GameState } from '../src/sim/state';

function run(mode: 'driveHome' | 'endless' = 'driveHome'): GameState {
  const s = createState(1, 0, mode, 'hard');
  startRun(s, 0);
  return s;
}

describe('drunk ranks', () => {
  it('names the five ranks', () => {
    expect([0, 1, 2, 3, 4].map((r) => rankName(r as 0))).toEqual(['SOBER', 'ADDLED', 'BOOZY', 'COOKED', 'DROP-DEAD DRUNK']);
  });
  it('drops one rank every 20% of sync', () => {
    expect([100, 80, 79.9, 60, 59, 40, 39, 20, 19.9, 0].map(syncRank)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
    expect(rankFromFraction(0.8)).toBe(0);
  });
});

describe('per-player timing', () => {
  it('counts each player in the events they take part in, and the late one on a Miss', () => {
    const s = run();
    applyRating(s, 'gear', 'PERFECT', 'stick', 10, 0); // clutch + stick
    applyRating(s, 'gear', 'MISS', 'stick', null, 0);
    applyRating(s, 'corner', 'GOOD', 'steer', 100, 0); // gas + steer
    expect(s.roleTally.stick).toEqual({ events: 2, late: 1 });
    expect(s.roleTally.clutch).toEqual({ events: 2, late: 0 });
    expect(s.roleTally.steer).toEqual({ events: 1, late: 0 });
    expect(timingPct(s.roleTally.stick)).toBe(50);
    expect(timingPct({ events: 0, late: 0 })).toBe(0); // did nothing: D, not S
  });
});

describe('end-screen ranks', () => {
  it('Drive Home home safe: time, lane weaving, peak BAC, the limit challenge', () => {
    const s = run();
    s.clock = CONFIG.clockStartS * 0.5; // half the clock left: S
    s.peakBac = 0.05; // below the limit; d = (0.05 - 0.02) / 0.14 ≈ 0.21 → 0.79 sober → A
    s.bestStreak = 6;
    s.sdlp = { n: 0, sum: 0, sumSq: 0 }; // SDLP 0: S
    end(s, 'HOME SAFE');
    const r = s.result!;
    expect(r.grades.map((g) => g.label)).toEqual(['TIME', 'LANE WEAVING', 'PEAK BAC']);
    expect(r.grades.map((g) => g.rank)).toEqual([0, 0, 1]);
  });

  it('Drive Home: overall is the mean of the grades rounded down, and the challenge follows the limit', () => {
    const s = run();
    s.clock = CONFIG.clockStartS * 0.5;
    s.peakBac = 0.05;
    end(s, 'HOME SAFE');
    // grades S, S, A → (4 + 4 + 3) / 3 = 3.67 → 3 → A
    expect(s.result!.rank).toBe(1);
    expect(s.result!.challenge).toEqual({ text: 'STAY UNDER THE LIMIT', met: true });
  });

  it('Drive Home not home: distance replaces time and can be at best B', () => {
    const s = run();
    s.car.z = s.route.length * 0.95;
    s.peakBac = 0.12;
    end(s, 'OUT OF TIME');
    const r = s.result!;
    expect(r.grades[0].label).toBe('DISTANCE');
    expect(r.grades[0].rank).toBe(2);
    expect(r.challenge.met).toBe(false);
  });

  it('a head-on crash is always rank D, with its penalty in the bonuses', () => {
    const s = run();
    s.clock = CONFIG.clockStartS;
    end(s, 'HEAD-ON CRASH');
    const r = s.result!;
    expect(r.rank).toBe(4);
    expect(r.bonuses.some((b) => b.label === 'HEAD-ON CRASH' && b.pts === CONFIG.rank.bonus.headOn)).toBe(true);
    expect(r.total).toBe(r.score + r.bonuses.reduce((a, b) => a + b.pts, 0));
  });

  it('Endless has its own criteria and challenge', () => {
    const s = run('endless');
    s.car.z = 2100; // ≥ 2 km: A
    s.level = 5; // level 6: A
    s.syncSum = 70 * 100;
    s.syncTicks = 100; // average 70%: A
    end(s, 'WRECKED');
    const r = s.result!;
    expect(r.grades.map((g) => g.label)).toEqual(['DISTANCE', 'LEVEL REACHED', 'AVERAGE SYNC']);
    expect(r.grades.map((g) => g.rank)).toEqual([1, 1, 1]);
    expect(r.rank).toBe(1);
    expect(r.challenge).toEqual({ text: 'SURVIVE TO LEVEL 5', met: true });
    expect(r.bonuses.find((b) => b.label === 'LEVEL 6')?.pts).toBe(600);
  });

  it('no stalls earns a bonus; a stall removes it', () => {
    const s = run();
    end(s, 'HOME SAFE');
    expect(s.result!.bonuses.some((b) => b.label === 'NO STALLS')).toBe(true);
    const t = run();
    t.stalls = 1;
    end(t, 'HOME SAFE');
    expect(t.result!.bonuses.some((b) => b.label === 'NO STALLS')).toBe(false);
  });
});
