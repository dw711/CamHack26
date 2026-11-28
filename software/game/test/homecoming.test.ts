import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Homecoming, homeTimeline, SET } from '../src/render/homecoming';
import { CONFIG } from '../src/sim/config';
import { createState, skipCutscene, startRun, step } from '../src/sim/sim';

describe('homecoming cutscene', () => {
  it('fades out, says you made it home, reveals the pub, then the wrecked car', () => {
    expect(homeTimeline(0)).toMatchObject({ shot: 'drive', black: 0 });
    expect(homeTimeline(1500)).toMatchObject({ shot: 'black', black: 1, caption: 'You made it home.' });
    expect(homeTimeline(4500).shot).toBe('pub');
    expect(homeTimeline(4500).caption).toContain('pub');
    expect(homeTimeline(6500).shot).toBe('pan');
    expect(homeTimeline(8500)).toMatchObject({ shot: 'car', black: 0 });
    expect(homeTimeline(8500).caption).toContain('never left');
    expect(homeTimeline(CONFIG.homeCutsceneMs).black).toBe(1); // ends on black, behind the end screen
  });

  it('films the set without errors at every moment', () => {
    const h = new Homecoming();
    const cam = new THREE.PerspectiveCamera();
    for (let ms = 0; ms <= CONFIG.homeCutsceneMs; ms += 100) h.update(ms, homeTimeline(ms), cam, SET.clone());
    expect(Number.isFinite(cam.position.x + cam.position.y + cam.position.z)).toBe(true);
  });

  it('reaching home waits out the cutscene before HOME SAFE, and Enter skips it', () => {
    const go = () => {
      const s = createState(3, 0, 'driveHome');
      s.route.obstacles = [];
      s.route.markers = [];
      startRun(s, 0);
      Object.assign(s.car, { connected: true, speed: 60, gear: 3, z: s.route.length - 0.1 });
      step(s, [], 1 / 60, 1000);
      return s;
    };
    const s = go();
    expect(s.phase).toBe('arriving');
    const clock = s.clock;
    step(s, [], 1 / 60, 1000 + CONFIG.homeCutsceneMs - 1);
    expect(s.phase).toBe('arriving');
    expect(s.clock).toBe(clock); // the clock is frozen during the cutscene
    step(s, [], 1 / 60, 1000 + CONFIG.homeCutsceneMs);
    expect(s.result?.outcome).toBe('HOME SAFE');

    const skipped = go();
    skipCutscene(skipped);
    expect(skipped.result?.outcome).toBe('HOME SAFE');
  });
});
