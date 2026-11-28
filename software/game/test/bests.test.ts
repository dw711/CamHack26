import { beforeEach, describe, expect, it } from 'vitest';
import { clearBests, formatTime, recordRun } from '../src/bests';
import { end } from '../src/sim/modes';
import { createState } from '../src/sim/sim';
import type { Difficulty, Mode, Outcome } from '../src/sim/state';

// A tiny in-memory stand-in for the browser's localStorage.
beforeEach(() => {
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  } as Storage;
});

function finished(mode: Mode, difficulty: Difficulty, outcome: Outcome, distance: number, runTime = 80) {
  const s = createState(1, 0, mode, difficulty);
  s.car.z = distance;
  s.runTime = runTime;
  end(s, outcome);
  return s;
}

describe('personal bests', () => {
  it('Endless keeps the furthest distance, separately for Easy and Hard', () => {
    expect(recordRun(finished('endless', 'hard', 'WRECKED', 1200))).toEqual({ kind: 'distance', best: 1200, yours: 1200, isNew: true });
    expect(recordRun(finished('endless', 'hard', 'WRECKED', 900))).toEqual({ kind: 'distance', best: 1200, yours: 900, isNew: false });
    // Easy has its own best.
    expect(recordRun(finished('endless', 'easy', 'WRECKED', 500))).toMatchObject({ best: 500, isNew: true });
    expect(recordRun(finished('endless', 'hard', 'WRECKED', 2340))).toMatchObject({ best: 2340, isNew: true });
  });

  it('Drive Home keeps the fastest time home; a run that did not get home has no time', () => {
    expect(recordRun(finished('driveHome', 'easy', 'HOME SAFE', 1500, 83.44))).toEqual({ kind: 'time', best: 83.4, yours: 83.4, isNew: true });
    expect(recordRun(finished('driveHome', 'easy', 'OUT OF TIME', 900, 95))).toEqual({ kind: 'time', best: 83.4, yours: null, isNew: false });
    expect(recordRun(finished('driveHome', 'easy', 'HOME SAFE', 1500, 90))).toMatchObject({ best: 83.4, isNew: false });
    expect(recordRun(finished('driveHome', 'easy', 'HOME SAFE', 1500, 70))).toMatchObject({ best: 70, isNew: true });
  });

  it('clears, and survives storage that throws', () => {
    recordRun(finished('endless', 'hard', 'WRECKED', 1200));
    clearBests();
    expect(recordRun(finished('endless', 'hard', 'WRECKED', 100))).toMatchObject({ best: 100, isNew: true });
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    } as unknown as Storage;
    expect(recordRun(finished('endless', 'hard', 'WRECKED', 50))).toMatchObject({ best: 50, isNew: true });
    expect(() => clearBests()).not.toThrow();
  });

  it('formats times as m:ss.s', () => {
    expect(formatTime(83.4)).toBe('1:23.4');
    expect(formatTime(9)).toBe('0:09.0');
  });
});
