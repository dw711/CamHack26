import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CrashScene } from '../src/render/crash';

describe('head-on crash cinematic', () => {
  it('flings the driver forward, keeps the body together, and everything comes to rest', () => {
    const crash = new CrashScene();
    const camera = new THREE.PerspectiveCamera();
    crash.start({ x: 0, z: 0, yaw: 0, speedKmh: 90, kind: 'headOn', roadSide: 1 }, 0); // facing -z
    // 12 s of frames at 60 fps (the slow motion means about 3.6 s of crash time).
    for (let t = 16; t <= 12000; t += 16) crash.update(t, camera, new THREE.Vector3());

    const parts = crash.group.children.filter((c) => c.visible);
    for (const c of parts) {
      expect(Number.isFinite(c.position.x + c.position.y + c.position.z)).toBe(true);
      expect(c.position.y).toBeGreaterThan(-0.5); // nothing falls through the road
    }
    const [car, head] = crash.group.children;
    expect(head.position.z).toBeLessThan(car.position.z - 2); // thrown out ahead of the car
    expect(head.position.y).toBeLessThan(1); // lying on the road, not floating
    expect(car.position.y).toBeLessThan(1); // the car has landed
    // Bones keep their length: every limb mesh is no longer than ~1 m.
    for (const c of parts.slice(2)) expect(c.scale.y).toBeLessThan(1.1);
    expect(Number.isFinite(camera.position.x)).toBe(true);
  });
});

describe('roadside crash cinematic', () => {
  it('stops the car short, throws the driver ahead and towards the road, and settles', () => {
    const crash = new CrashScene();
    const camera = new THREE.PerspectiveCamera();
    crash.start({ x: 0, z: 0, yaw: 0, speedKmh: 60, kind: 'fixed', roadSide: -1 }, 0); // road to the left (-x)
    for (let t = 16; t <= 12000; t += 16) crash.update(t, camera, new THREE.Vector3());
    const [car, head] = crash.group.children;
    for (const c of crash.group.children) expect(Number.isFinite(c.position.x + c.position.y + c.position.z)).toBe(true);
    expect(Math.abs(car.position.z)).toBeLessThan(2); // stopped near where it hit
    expect(head.position.z).toBeLessThan(car.position.z - 2); // driver went through the windscreen
    expect(head.position.x).toBeLessThan(car.position.x); // and back towards the road
    expect(head.position.y).toBeLessThan(1);
    expect(car.position.y).toBeLessThan(1);
  });
});
