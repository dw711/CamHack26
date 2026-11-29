import { CONFIG, LEFT_LANE_X, RIGHT_LANE_X } from './config';
import type { Chunk, CornerMarker, Obstacle, Route } from './state';

/** mulberry32: small seeded PRNG. Returns [value 0..1, next state]. */
export function rand(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  const next = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** Stateful wrapper for one-off generation. */
export function makeRng(seed: number) {
  let s = seed | 0;
  return () => {
    const [v, n] = rand(s);
    s = n;
    return v;
  };
}

const CHUNK_M = 100;
const STRAIGHT_START = 2; // chunks of straight road before the first curve

/** Seeded Drive Home route: road chunks, curve markers, obstacles, checkpoints. */
export function generateRoute(seed: number, length: number = CONFIG.routeLengthM, withObstacles = true): Route {
  const r = makeRng(seed);
  const chunks: Chunk[] = [];
  const markers: CornerMarker[] = [];
  const obstacles: Obstacle[] = [];
  let id = 1;

  // The road alternates straight sections and curve sections (ported from the MANI build).
  // A curve keeps one radius and one direction for its whole length, so it reads as a real
  // bend instead of the road wiggling every 100 m, and it gets one corner marker, not one per chunk.
  const randInt = ([lo, hi]: readonly [number, number]) => lo + Math.floor(r() * (hi - lo + 1));
  let sectionLeft = 0;
  let sectionIsCurve = true; // flips first, so the road starts with a straight section
  let sectionCurvature = 0;

  // Extra chunks past home so the road doesn't end in the fog.
  const total = Math.ceil(length / CHUNK_M) + 3;
  for (let i = 0; i < total; i++) {
    const start = i * CHUNK_M;
    let curvature = 0;
    if (i >= STRAIGHT_START && start < length) {
      if (sectionLeft <= 0) {
        sectionIsCurve = !sectionIsCurve;
        sectionLeft = randInt(sectionIsCurve ? CONFIG.curveSectionChunks : CONFIG.straightSectionChunks);
        const mag = 0.003 + r() * 0.004; // 1/m: radius 143-333 m
        sectionCurvature = sectionIsCurve ? (r() < 0.5 ? mag : -mag) : 0;
        if (sectionIsCurve) markers.push({ z: Math.max(0, start - 30), dir: sectionCurvature > 0 ? -1 : 1, endZ: start + sectionLeft * CHUNK_M });
      }
      curvature = sectionCurvature;
      sectionLeft--;
    }
    chunks.push({ start, length: CHUNK_M, curvature });

    if (withObstacles && start >= CONFIG.clearStartM && start < length - 50) id = spawnObstacles(obstacles, start, r, id);
  }

  const checkpoints: number[] = [];
  for (let k = 1; k <= CONFIG.checkpoints; k++) checkpoints.push((length * k) / (CONFIG.checkpoints + 1));

  return { seed, props: [], walls: [], length, chunks, markers, checkpoints, obstacles, nextId: id };
}

/** Obstacles for one 100 m chunk starting at `start`. Returns the next free id. extra: Endless adds more. */
export function spawnObstacles(obstacles: Obstacle[], start: number, r: () => number, id: number, extra = 0): number {
  const [lo, hi] = CONFIG.obstaclesPerChunk;
  const count = lo + Math.floor(r() * (hi - lo + 1)) + extra;
  for (let n = 0; n < count; n++) {
    const z = start + r() * CHUNK_M;
    // Keep a gap to every other static obstacle so the road is never blocked in both lanes.
    if (obstacles.some((o) => o.speed === 0 && Math.abs(o.z - z) < CONFIG.obstacleGapM)) continue;
    const lane = r() < 0.65 ? LEFT_LANE_X : RIGHT_LANE_X;
    const q = r();
    if (q < 0.3) obstacles.push({ id: id++, kind: 'pothole', z, x: lane + (r() - 0.5) * 1.2, w: 1.1, speed: 0, hit: false });
    else if (q < 0.55) obstacles.push({ id: id++, kind: 'cones', z, x: lane, w: 2.4, speed: 0, hit: false });
    else if (q < 0.8) obstacles.push({ id: id++, kind: 'car', z: z + 40, x: LEFT_LANE_X, w: 1.8, speed: 25, hit: false });
    else obstacles.push({ id: id++, kind: 'tree', z, x: lane, w: 3.2, speed: 0, hit: false });
  }
  if (r() < CONFIG.oncomingChance) {
    // Oncoming traffic in the right lane (UK). Starts far ahead and drives towards us.
    obstacles.push({ id: id++, kind: 'oncoming', z: start + 250 + r() * 60, x: RIGHT_LANE_X, w: 1.8, speed: -45, hit: false });
  }
  return id;
}

export function curvatureAt(route: Route, z: number): number {
  const i = Math.floor(z / CHUNK_M);
  const c = route.chunks[Math.max(0, Math.min(route.chunks.length - 1, i))];
  return c ? c.curvature : 0;
}
