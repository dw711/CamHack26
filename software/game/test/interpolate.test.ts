import { describe, expect, it } from 'vitest';
import { drawInterpolated, snapshot } from '../src/render/interpolate';
import { createState, startRun } from '../src/sim/sim';

describe('render interpolation', () => {
  it('draws partway between two ticks, then restores the true values', () => {
    const s = createState(1, 0, 'driveHome');
    startRun(s, 0);
    const prev = snapshot(s);
    s.car.z += 10;
    s.car.x += 2;
    const o = s.route.obstacles[0];
    const oz = o.z;
    o.z += 4;

    let seen = { z: 0, x: 0, oz: 0 };
    drawInterpolated(s, prev, 0.25, () => (seen = { z: s.car.z, x: s.car.x, oz: o.z }));

    expect(seen.z).toBeCloseTo(prev.z + 2.5);
    expect(seen.x).toBeCloseTo(prev.x + 0.5);
    expect(seen.oz).toBeCloseTo(oz + 1);
    // The sim must never see the in-between values.
    expect(s.car.z).toBeCloseTo(prev.z + 10);
    expect(o.z).toBeCloseTo(oz + 4);
  });

  it('draws as is without a usable previous tick', () => {
    const s = createState(2, 0, 'driveHome');
    startRun(s, 0);
    const other = snapshot(createState(3, 0, 'driveHome'));
    let z = -1;
    drawInterpolated(s, other, 0.5, () => (z = s.car.z));
    expect(z).toBe(s.car.z);
  });
});
