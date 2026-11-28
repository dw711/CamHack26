// Render interpolation (ported from the MANI build).
//
// The sim ticks at a fixed 60 Hz, but the screen may refresh at 60-165 Hz and never
// exactly in step with it. Drawing only the newest tick makes motion judder: some frames
// show the car moved, the next shows it standing still. Instead, keep the values from
// before the last tick and draw partway between those and the newest values, by how far
// we are into the next tick (alpha). The picture runs at most one tick (~17 ms) behind.
//
// Only drawing changes: the sim never sees the in-between values.

import type { GameState } from '../sim/state';

/** The smoothly moving values the renderer reads. */
export interface Snapshot {
  state: GameState;
  z: number;
  x: number;
  heading: number;
  steer: number;
  speed: number;
  obstacleZ: Map<number, number>; // by obstacle id: Endless adds and prunes obstacles
}

export function snapshot(s: GameState): Snapshot {
  const c = s.car;
  return {
    state: s,
    z: c.z,
    x: c.x,
    heading: c.heading,
    steer: c.steer,
    speed: c.speed,
    obstacleZ: new Map(s.route.obstacles.map((o) => [o.id, o.z])),
  };
}

/**
 * Run draw() with the state's moving values set partway between prev and now (alpha 0..1),
 * then put the true values back. Without a usable prev (new run, paused, title), draws as is.
 */
export function drawInterpolated(s: GameState, prev: Snapshot | null, alpha: number, draw: () => void): void {
  if (!prev || prev.state !== s || s.phase !== 'playing') {
    draw();
    return;
  }
  const now = snapshot(s);
  const lerp = (a: number, b: number) => a + (b - a) * alpha;
  const c = s.car;
  c.z = lerp(prev.z, now.z);
  c.x = lerp(prev.x, now.x);
  c.heading = lerp(prev.heading, now.heading);
  c.steer = lerp(prev.steer, now.steer);
  c.speed = lerp(prev.speed, now.speed);
  for (const o of s.route.obstacles) {
    const before = prev.obstacleZ.get(o.id);
    if (before !== undefined) o.z = lerp(before, o.z); // a newly spawned obstacle has no "before"
  }
  try {
    draw();
  } finally {
    c.z = now.z;
    c.x = now.x;
    c.heading = now.heading;
    c.steer = now.steer;
    c.speed = now.speed;
    for (const o of s.route.obstacles) o.z = now.obstacleZ.get(o.id)!;
  }
}
