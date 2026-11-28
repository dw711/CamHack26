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
    expect(activeCue(s)).toMatchObject({ state: 'live', role: 'stick', startedAt: 1000, windowMs: CONFIG.gearWindowMs });
    s.shiftRatedThisClutch = true; // already shifted this press
    expect(activeCue(s)?.state).not.toBe('live');
  });

  it('after the clutch comes up at a stop, cues the gas with the pull-away window', () => {
    const s = fresh();
    s.pullAwayClutchUpAt = 500;
    expect(activeCue(s)).toMatchObject({ state: 'live', role: 'gas', startedAt: 500, windowMs: CONFIG.pullAwayWindowMs });
  });

  it('in a bend, after the brake, cues the steer in the bend direction', () => {
    const s = fresh();
    Object.assign(s.car, { connected: true, speed: 60, gear: 3 });
    s.route.markers = [{ z: 0, dir: -1, endZ: 200 }];
    s.corner = { marker: 0, openAt: 0, brakeAt: 300, steerAt: null };
    expect(activeCue(s)).toMatchObject({ state: 'live', role: 'steer', startedAt: 300, windowMs: CONFIG.cornerWindowMs });
  });

  it('shows a ready bar before the action: top of a gear, stopped with the clutch in, a bend ahead', () => {
    const top = fresh();
    Object.assign(top.car, { connected: true, speed: 28, gear: 1 });
    expect(activeCue(top)).toMatchObject({ state: 'ready', kind: 'gear', role: 'stick', startedAt: null });

    const stop = fresh();
    stop.raw.clutch = true;
    expect(activeCue(stop)).toMatchObject({ state: 'ready', kind: 'pullaway', role: 'gas' });

    const bend = fresh();
    Object.assign(bend.car, { connected: true, speed: 50, gear: 3, z: 100 });
    bend.route.markers = [{ z: 140, dir: 1, endZ: 400 }];
    bend.nextMarker = 0;
    expect(activeCue(bend)).toMatchObject({ state: 'ready', kind: 'corner' });
  });
});
