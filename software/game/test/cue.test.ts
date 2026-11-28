import { describe, expect, it } from 'vitest';
import { activeCue } from '../src/hud/cue';
import { CONFIG } from '../src/sim/config';
import { createState, startRun } from '../src/sim/sim';

const fresh = () => {
  const s = createState(1, 0);
  startRun(s, 0);
  return s;
};

describe('timing cue', () => {
  it('is off when nothing is waiting', () => {
    expect(activeCue(fresh())).toBeNull();
  });

  it('after the clutch goes down while driving, cues the stick with the gear window', () => {
    const s = fresh();
    Object.assign(s.car, { connected: true, speed: 40, gear: 2 });
    s.raw.clutch = true;
    s.rawDownAt.clutch = 1000;
    expect(activeCue(s)).toMatchObject({ role: 'stick', startedAt: 1000, windowMs: CONFIG.gearWindowMs });
    s.shiftRatedThisClutch = true; // already shifted this press
    expect(activeCue(s)).toBeNull();
  });

  it('after the clutch comes up at a stop, cues the gas with the pull-away window', () => {
    const s = fresh();
    s.pullAwayClutchUpAt = 500;
    expect(activeCue(s)).toMatchObject({ role: 'gas', startedAt: 500, windowMs: CONFIG.pullAwayWindowMs });
  });

  it('in a bend, after the brake, cues the steer in the bend direction', () => {
    const s = fresh();
    Object.assign(s.car, { connected: true, speed: 60, gear: 3 });
    s.route.markers = [{ z: 0, dir: -1, endZ: 200 }];
    s.corner = { marker: 0, openAt: 0, brakeAt: 300, steerAt: null };
    expect(activeCue(s)).toMatchObject({ role: 'steer', startedAt: 300, windowMs: CONFIG.cornerWindowMs });
  });
});
