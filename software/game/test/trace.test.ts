import { describe, expect, it } from 'vitest';
import { syncGraphSvg } from '../src/screens/syncGraph';
import { CONFIG } from '../src/sim/config';
import { recordLoss } from '../src/sim/losses';
import { createState, startRun, step } from '../src/sim/sim';
import { sampleSync } from '../src/sim/trace';

const fresh = () => {
  const s = createState(1, 0, 'endless');
  startRun(s, 0);
  return s;
};

describe('sync trace', () => {
  it('samples sync every 0.5 s of play', () => {
    const s = fresh();
    const dt = 1000 / CONFIG.tickHz;
    for (let i = 1; i <= CONFIG.tickHz * 10; i++) step(s, [], 1 / CONFIG.tickHz, i * dt);
    // 10 s of play: samples at 0, 0.5, ..., 10 s (give or take the last tick).
    expect(s.trace.stepS).toBe(CONFIG.trace.sampleS);
    expect(s.trace.values.length).toBeGreaterThanOrEqual(20);
    expect(s.trace.values.length).toBeLessThanOrEqual(21);
  });

  it('drops every other sample and doubles the gap when it is full, staying evenly spaced', () => {
    const s = fresh();
    // A long run: one sample per tick of runTime, well past maxPoints.
    for (let t = 0; t <= 600; t += 0.25) {
      s.runTime = t;
      s.sync = t % 100;
      sampleSync(s);
    }
    const tr = s.trace;
    expect(tr.values.length).toBeLessThanOrEqual(CONFIG.trace.maxPoints);
    expect(tr.stepS).toBeGreaterThan(CONFIG.trace.sampleS);
    // Still covers the whole run.
    expect((tr.values.length - 1) * tr.stepS).toBeGreaterThan(590);
    // Sample i really is sync at time i·stepS.
    expect(tr.values[7]).toBeCloseTo((7 * tr.stepS) % 100);
  });

  it('marks each loss at its play time, and the graph draws dots, ticks and labels', () => {
    const s = fresh();
    for (let t = 0; t <= 30; t += 0.5) {
      s.runTime = t;
      sampleSync(s);
      if (t === 10) recordLoss(s, 'sync', 15, 'SHIFT', 'stick late');
      if (t === 20) recordLoss(s, 'car', 20, 'POTHOLE');
    }
    expect(s.trace.marks).toEqual([
      { t: 10, what: 'sync', cause: 'SHIFT', amount: 15 },
      { t: 20, what: 'car', cause: 'POTHOLE', amount: 20 },
    ]);
    const svg = syncGraphSvg(s.trace, 30, (c) => c);
    expect(svg).toContain('<polyline');
    expect(svg.match(/class="sg-miss"/g)).toHaveLength(1);
    expect(svg.match(/class="sg-hit"/g)).toHaveLength(1);
    expect(svg).toContain('>SHIFT</text>');
    expect(svg).not.toContain('NaN');
  });

  it('draws nothing for a run too short to graph', () => {
    expect(syncGraphSvg(fresh().trace, 0, (c) => c)).toBe('');
  });
});
