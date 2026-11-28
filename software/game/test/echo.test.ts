import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { nextDrunkSend } from '../src/echo/relay';

describe('nextDrunkSend', () => {
  const gap = CONFIG.echo.minGapMs;
  it('sends the first value, rounded to a step', () => {
    expect(nextDrunkSend(null, -Infinity, 0.33, 0)).toBe(0.3);
  });
  it('skips an unchanged step, even after the gap', () => {
    expect(nextDrunkSend(0.3, 0, 0.31, gap * 5)).toBeNull();
  });
  it('waits out the gap before sending a change', () => {
    expect(nextDrunkSend(0.3, 0, 0.6, gap - 1)).toBeNull();
    expect(nextDrunkSend(0.3, 0, 0.6, gap)).toBe(0.6);
  });
  it('sends 0 when the run ends', () => {
    expect(nextDrunkSend(0.7, 0, 0, gap)).toBe(0);
  });
});

describe('hazardLabel', () => {
  it('renames the sim cause for the scenery, and leaves others alone', async () => {
    const { hazardLabel } = await import('../src/render/scene');
    expect(hazardLabel('FALLEN TREE', 'snow')).toBe('SNOWDRIFT');
    expect(hazardLabel('POTHOLE', 'city')).toBe('OPEN MANHOLE');
    expect(hazardLabel('FALLEN TREE', 'forest')).toBe('FALLEN TREE');
    expect(hazardLabel('SHIFT', 'snow')).toBe('SHIFT');
  });
});
