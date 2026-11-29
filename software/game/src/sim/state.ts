import type { Bot } from './bot';
import type { Bonus, CrewGrade, Grade, Rank } from './rank';
// GameState: the contract between sim and render/HUD. The sim writes it every tick;
// render and HUD only read it. Change only with both software people agreeing.

import type { Loss } from './losses';

export type Role = 'steer' | 'gas' | 'stick' | 'clutch';
export type Action = 'steerLeft' | 'steerRight' | 'gas' | 'brake' | 'shiftUp' | 'shiftDown' | 'clutch';
export type Rating = 'PERFECT' | 'GREAT' | 'GOOD' | 'MISS';

export const ACTIONS: Action[] = ['steerLeft', 'steerRight', 'gas', 'brake', 'shiftUp', 'shiftDown', 'clutch'];
export const ROLE_OF: Record<Action, Role> = {
  steerLeft: 'steer',
  steerRight: 'steer',
  gas: 'gas',
  brake: 'gas',
  shiftUp: 'stick',
  shiftDown: 'stick',
  clutch: 'clutch',
};

/** One key change, timestamped with performance.now() (ms). */
export interface InputEvent {
  action: Action;
  down: boolean;
  t: number;
}

export type SyncKind = 'gear' | 'pullaway' | 'corner' | 'stall' | 'repair';

export interface RatingEvent {
  id: number;
  kind: SyncKind;
  rating: Rating;
  late: Role; // the player who was latest (where the pop appears)
  gapMs: number | null;
  t: number;
  note: string;
}

export type ObstacleKind = 'pothole' | 'cones' | 'car' | 'oncoming' | 'tree';
/** What last took health off the car: an obstacle, the road edge, or scraping a wall. */
export type HitKind = ObstacleKind | 'edge' | 'wall';

export interface Obstacle {
  id: number;
  kind: ObstacleKind;
  z: number; // metres along the route
  x: number; // metres from the road centre, negative = left
  w: number; // width across the road
  speed: number; // km/h along the route (negative = oncoming)
  hit: boolean;
  hitAt?: number; // ms, for the crash animation
  hitSide?: number; // -1 / 1: which way the obstacle was knocked
  hitSpeed?: number; // km/h of our car at impact
}

export interface Chunk {
  start: number;
  length: number;
  curvature: number; // 1/m, positive = bends left
}

export interface CornerMarker {
  z: number;
  dir: -1 | 1; // -1 left curve, 1 right curve
  endZ: number; // where the bend ends (m along the route)
}

/**
 * A solid roadside thing (tree, lamp post, cactus, building...). The renderer records these as it
 * places the scenery (render/scenery.ts) and hands them to the sim; hitting one ends the run.
 */
export interface Prop {
  z: number; // metres along the route
  x: number; // metres from the road centre, negative = left
  r: number; // collision radius, m
  name: string; // for the end screen: 'A TREE', 'A LAMP POST'...
}

/**
 * A solid thing that runs along the road (rock face, guard rail, fence, tunnel wall).
 * x is its face nearest the road. ends = true: hitting it ends the run; false: the car scrapes
 * along it, losing health, and can't get past.
 */
export interface Wall {
  from: number;
  to: number;
  x: number;
  name: string;
  ends: boolean;
}

export interface Route {
  seed: number;
  props: Prop[]; // sorted by z; empty until the renderer builds the scenery
  walls: Wall[];
  length: number;
  chunks: Chunk[];
  markers: CornerMarker[];
  checkpoints: number[];
  obstacles: Obstacle[];
  nextId: number;
}

export type Held = Record<Action, boolean>;

/** Easy gas hold: what the players really pressed, and whether the sim is holding the gas for them. */
export interface GasHold {
  on: boolean; // the sim is holding gas down
  until: number; // ms: gas lets go at this time (unless W or the clutch is held)
  wHeld: boolean; // the real gas key is down
  clutchHeld: boolean; // the real clutch key is down
}

export interface CarState {
  z: number;
  x: number;
  vx: number;
  heading: number; // rad relative to the road direction, positive = pointing right
  speed: number; // km/h
  gear: number; // 1..4
  engineOn: boolean;
  connected: boolean; // driveline engaged after a pull-away
  steer: number; // -1..1 (can exceed by overshoot)
  drift: number;
  lugging: boolean;
  wheelsOff: number;
}

/** Something that happens to the car after the drunk input delay. */
export type Effect =
  | { kind: 'input'; ev: InputEvent }
  | { kind: 'shift'; dir: 1 | -1 }
  | { kind: 'grind' }
  | { kind: 'pullaway'; lurch: boolean }
  | { kind: 'stall' };
export type Pending = Effect & { at: number };

export type Outcome = 'HOME SAFE' | 'OUT OF TIME' | 'WRECKED' | 'HEAD-ON CRASH' | 'CRASHED' | 'END OF THE ROAD';

export interface Result {
  outcome: Outcome;
  score: number;
  bestStreak: number;
  mostLate: Role | null;
  peakBac: number;
  sdlpCm: number;
  distance: number;
  // End-screen ranks (sim/rank.ts)
  grades: Grade[];
  crew: CrewGrade[];
  rank: Rank;
  bonuses: Bonus[];
  total: number;
  challenge: { text: string; met: boolean };
}

// demo: the title-screen attract loop, all four roles played by the computer (sim/bot.ts).
export type Mode = 'driveHome' | 'endless' | 'tutorial' | 'demo';
/** Easy adds a warm-up, lane assist and forgiving stalls (CONFIG.easy). Hard is the spec as written. */
export type Difficulty = 'easy' | 'hard';

export interface Repair {
  promptAt: number; // GO time, ms
  presses: Partial<Record<Role, number>>;
  good: number; // good presses in a row
}

export interface GameState {
  mode: Mode;
  difficulty: Difficulty;
  stalledAt: number | null; // ms the engine cut out, for Easy's automatic restart
  // crashing: a head-on crash happened; the sim waits out the crash animation, then ends the run.
  // arriving: Drive Home reached home; the sim waits out the homecoming cutscene, then ends the run.
  phase: 'title' | 'calibrate' | 'playing' | 'crashing' | 'arriving' | 'paused' | 'ended';
  arrivedAt: number | null; // ms home was reached, for the homecoming cutscene
  now: number; // ms, same clock as InputEvent.t
  runTime: number; // s since the run started
  car: CarState;
  raw: Held; // what the players are pressing (ratings use this)
  rawDownAt: Record<Action, number | null>;
  delayed: Held; // what the car sees after the drunk delay
  pending: Pending[];
  lastScheduledAt: number;

  sync: number;
  streak: number; // consecutive PERFECT/GREAT
  bestStreak: number;
  syncPoints: number;
  peakBac: number;
  ratings: RatingEvent[]; // newest last, capped
  nextRatingId: number;
  lateCounts: Record<Role, number>;
  roleTally: Record<Role, { events: number; late: number }>; // per player: sync events taken part in, and Misses where they were late
  stalls: number;
  syncSum: number; // sum of sync over playing ticks, for the Endless average
  syncTicks: number;

  pullAwayClutchUpAt: number | null;
  shiftRatedThisClutch: boolean; // only the first shift per clutch press is rated
  /** Stick pressed without the clutch: waits CONFIG.earlyShiftGraceMs for the clutch before it grinds. */
  earlyShift: { dir: 1 | -1; t: number } | null;
  lastGearRatedAt: number; // anti-farming cooldown
  corner: { marker: number; openAt: number; brakeAt: number | null; steerAt: number | null } | null;
  /** A bend taken without the brake-and-steer cue: only a Miss if the car leaves the road before endZ. */
  cornerWatch: { endZ: number; late: Role; note: string } | null;
  nextMarker: number;

  health: number;
  edgeMax: number; // most wheels over the edge in the current excursion
  lastHitAt: number;
  lastHitKind: HitKind | null;
  lastHitSeverity: number; // 0..1, scales camera shake and the red flash

  clock: number;
  repair: Repair | null;
  level: number; // Endless difficulty level, 0 at the start
  spawnedTo: number; // Endless: obstacles exist up to this distance
  nextCheckpoint: number;
  banner: { text: string; at: number } | null;

  sdlp: { n: number; sum: number; sumSq: number };
  route: Route;
  rng: number;
  result: Result | null;
  losses: Loss[]; // what lost points, newest last, capped (sim/losses.ts)
  nextLossId: number;
  lossTally: Record<string, { count: number; sync: number; car: number }>; // by cause, whole run
  bot: Bot | null; // computer co-driver playing every role (the title-screen demo)
  /** Easy clutch: when the clutch (after the drunk delay) last went in, so engine power can fade out (CONFIG.easy.clutchBiteMs). */
  clutchDownAt: number | null;
  /** Easy gas hold (sim/gashold.ts): one W press keeps the gas on for a while. */
  gasHold: GasHold;
  /** Set when the car hits a solid roadside prop or wall: when, how fast (km/h), and what it was. */
  propCrash: { at: number; speed: number; name: string } | null;
  wallContact: boolean; // scraping a wall that doesn't end the run: charged once per contact
  /** Set at a head-on crash: when, how fast we were going (km/h), and which oncoming car. */
  headOn: { at: number; speed: number; otherId: number } | null;
}
