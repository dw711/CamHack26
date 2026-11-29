import { CONFIG } from './config';
import { recordLoss } from './losses';
import type { GameState, HitKind, Obstacle } from './state';

const HIT_CAUSE: Record<HitKind, string> = { pothole: 'POTHOLE', cones: 'ROADWORKS', car: 'SLOW CAR', oncoming: 'ONCOMING CAR', tree: 'FALLEN TREE', edge: 'OFF ROAD', wall: 'SCRAPED THE BARRIER' };

function damage(s: GameState, amount: number, kind: HitKind, severity: number): void {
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

/**
 * Solid roadside things (Route.props and Route.walls, recorded by the renderer).
 * Hitting a prop, or a wall that ends the run (the rock face), crashes the car: the sim switches
 * to 'crashing' and the crash animation plays before the end screen. Other walls (guard rail,
 * fence, tunnel) stop the car going further sideways and cost health once per scrape.
 * Not in the demo (it would end) or the tutorial (nobody should lose a lesson to a lamp post).
 */
export function updateProps(s: GameState): void {
  if (s.mode === 'demo' || s.mode === 'tutorial' || s.repair) return;
  const car = s.car;
  const hw = CONFIG.carHalfWidth;
  const hl = CONFIG.carHalfLength;
  const props = s.route.props;
  // Props are sorted by z: binary search for the first one that could reach the car's back end.
  let lo = 0;
  let hi = props.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (props[mid].z < car.z - hl - 3) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < props.length && props[i].z < car.z + hl + 3; i++) {
    const p = props[i];
    if (Math.abs(p.z - car.z) < hl + p.r && Math.abs(p.x - car.x) < hw + p.r) return propCrash(s, p.name);
  }
  let scraping = false;
  for (const w of s.route.walls) {
    if (car.z < w.from || car.z > w.to) continue;
    // How far the car's side reaches past the wall's face (positive = into it).
    const into = w.x > 0 ? car.x + hw - w.x : w.x - (car.x - hw);
    if (into <= 0) continue;
    if (w.ends) return propCrash(s, w.name);
    car.x -= Math.sign(w.x) * into; // pushed back out: it can't get through
    car.heading = 0;
    scraping = true;
  }
  if (scraping && !s.wallContact) {
    damage(s, CONFIG.wallScrape, 'wall', 0.4);
    car.speed *= CONFIG.edgeKeep;
  }
  s.wallContact = scraping;
}

/** Hit something solid at the roadside: the run ends after the crash animation. */
function propCrash(s: GameState, name: string): void {
  s.propCrash = { at: s.now, speed: s.car.speed, name };
  s.lastHitAt = s.now;
  s.lastHitSeverity = 1;
  s.phase = 'crashing';
}
