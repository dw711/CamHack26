import { CONFIG } from './config';
import { recordLoss } from './losses';
import type { GameState, Obstacle, ObstacleKind } from './state';

const HIT_CAUSE: Record<ObstacleKind | 'edge', string> = { pothole: 'POTHOLE', cones: 'ROADWORKS', car: 'SLOW CAR', oncoming: 'ONCOMING CAR', tree: 'FALLEN TREE', edge: 'OFF ROAD' };

function damage(s: GameState, amount: number, kind: ObstacleKind | 'edge', severity: number): void {
  const before = s.health;
  s.health = Math.max(0, s.health - amount);
  recordLoss(s, 'car', Math.round(before - s.health), HIT_CAUSE[kind]);
  s.lastHitAt = s.now;
  s.lastHitKind = kind;
  s.lastHitSeverity = severity;
}

/** Move traffic and check collisions with the car. */
export function updateObstacles(s: GameState, dt: number): void {
  const car = s.car;
  for (const o of s.route.obstacles) {
    if (o.speed !== 0 && !o.hit) {
      // Demo: slow traffic queues behind the demo car instead of driving into it.
      const queued = s.mode === 'demo' && o.speed > 0 && o.z < car.z && car.z - o.z < 8 && Math.abs(o.x - car.x) < 2.5 && car.speed < o.speed;
      if (!queued) o.z += (o.speed / 3.6) * dt;
    }
    if (o.hit || s.repair) continue; // a broken-down car can't take more damage
    if (s.mode === 'demo' && o.kind === 'oncoming') continue; // the demo hits things like a person, but never head-on (that would end it)
    const reach = o.kind === 'car' || o.kind === 'oncoming' ? 2.2 : o.kind === 'cones' ? 1.5 : 0.7;
    if (Math.abs(o.z - car.z) > reach) continue;
    if (Math.abs(o.x - car.x) > CONFIG.carHalfWidth + o.w / 2) continue;
    if (o.kind === 'oncoming') headOn(s, o);
    else crash(s, o);
    if (s.phase !== 'playing') return;
  }
}

/**
 * Head-on crash with an oncoming car: the run ends (spec, Health), in every mode.
 * The sim switches to 'crashing' so the renderer can play the crash animation first.
 */
export function headOn(s: GameState, o: Obstacle): void {
  o.hit = true;
  o.hitAt = s.now;
  o.hitSide = 1;
  o.hitSpeed = s.car.speed;
  s.headOn = { at: s.now, speed: s.car.speed, otherId: o.id };
  s.lastHitAt = s.now;
  s.lastHitKind = 'oncoming';
  s.lastHitSeverity = 1;
  s.phase = 'crashing';
}

/** Impact: slow the car a little, knock it away from the obstacle, and knock the obstacle the other way. */
export function crash(s: GameState, o: Obstacle): void {
  const car = s.car;
  const { keep, kick } = CONFIG.crash[o.kind];
  // Glancing blows (hitting the edge of something) knock you sideways more and slow you less.
  const off = (car.x - o.x) / (CONFIG.carHalfWidth + o.w / 2); // -1..1, 0 = dead centre
  const side = Math.abs(off) > 0.05 ? Math.sign(off) : o.id % 2 ? 1 : -1;
  const glance = Math.min(1, Math.abs(off));
  // Faster impacts are harder, but never more than the full kick.
  const force = Math.min(1, 0.4 + car.speed / 80);
  o.hit = true;
  o.hitAt = s.now;
  o.hitSide = -side;
  o.hitSpeed = car.speed;
  car.speed *= keep + (1 - keep) * glance * 0.5;
  car.heading = Math.max(-CONFIG.maxHeading, Math.min(CONFIG.maxHeading, car.heading + side * kick * force * (0.6 + 0.4 * glance)));
  car.drift += side * kick * force * 2; // sideways shove that fades out
  damage(s, CONFIG.damage[o.kind], o.kind, Math.min(1, (kick / CONFIG.crash.tree.kick) * force));
}

/** −5 per wheel over the edge line, charged once per excursion (more wheels over = more). */
export function updateEdge(s: GameState): void {
  const car = s.car;
  const edge = CONFIG.roadHalfWidth;
  const leftOut = car.x - CONFIG.carHalfWidth < -edge;
  const rightOut = car.x + CONFIG.carHalfWidth > edge;
  const fullyOut = Math.abs(car.x) - CONFIG.carHalfWidth > edge;
  const wheels = fullyOut ? 4 : leftOut || rightOut ? 2 : 0;
  car.wheelsOff = wheels;
  if (wheels === 0) {
    s.edgeMax = 0;
    return;
  }
  if (wheels > s.edgeMax) {
    damage(s, CONFIG.edgePerWheel * (wheels - s.edgeMax), 'edge', 0.25);
    car.speed *= CONFIG.edgeKeep;
    s.edgeMax = wheels;
  }
}
