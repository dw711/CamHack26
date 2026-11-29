// Pure game logic. Never imports three.js. main.ts calls step() at a fixed 60 Hz.

import { CONFIG, LEFT_LANE_X } from './config';
import { band, grind, shift, updateCar, type StallReason } from './car';
import { bac, drunkenness, inputDelayMs } from './drunk';
import { updateEdge, updateObstacles, updateProps } from './health';
import { clockStartS, earlyShiftGraceMs, end, topSpeedFactor, updateDriveHome, updateEndless, windowScale } from './modes';
import { repairKey, updateRepair } from './repair';
import { generateRoute } from './route';
import { logLane } from './sdlp';
import { ACTIONS, type Action, type Difficulty, type GameState, type Held, type Effect, type InputEvent, type Mode, type Role } from './state';
import { botEvents, createBot } from './bot';
import { applyGasHold, gasHoldActive } from './gashold';
import { applyRating, drainSync, rate } from './sync';

const noKeys = (): Held => Object.fromEntries(ACTIONS.map((a) => [a, false])) as Held;

export function createState(seed: number, now = 0, mode: Mode = 'driveHome', difficulty: Difficulty = 'hard'): GameState {
  const endless = mode === 'endless';
  const route = endless ? generateRoute(seed, CONFIG.endlessLengthM, false) : generateRoute(seed);
  if (endless || mode === 'demo') route.checkpoints = [];
  // Demo: a Drive Home road, obstacles and all, but with fewer oncoming cars so the bot finds gaps to overtake in.
  if (mode === 'demo') {
    let n = 0;
    route.obstacles = route.obstacles.filter((o) => o.kind !== 'oncoming' || n++ % CONFIG.bot.demoOncomingEvery === 0);
  }
  // Tutorial: a straight, empty road with no corner markers.
  if (mode === 'tutorial') {
    route.obstacles = [];
    route.markers = [];
    route.chunks.forEach((c) => (c.curvature = 0));
  }
  return {
    mode,
    difficulty,
    stalledAt: null,
    phase: 'title',
    now,
    runTime: 0,
    car: { z: 0, x: LEFT_LANE_X, vx: 0, heading: 0, speed: 0, gear: 1, engineOn: true, connected: false, steer: 0, drift: 0, lugging: false, wheelsOff: 0 },
    raw: noKeys(),
    rawDownAt: Object.fromEntries(ACTIONS.map((a) => [a, null])) as Record<Action, number | null>,
    delayed: noKeys(),
    pending: [],
    lastScheduledAt: 0,
    sync: CONFIG.startSync,
    streak: 0,
    bestStreak: 0,
    syncPoints: 0,
    peakBac: bac(drunkenness(CONFIG.startSync)),
    ratings: [],
    nextRatingId: 1,
    lateCounts: { steer: 0, gas: 0, stick: 0, clutch: 0 },
    roleTally: { steer: { events: 0, late: 0 }, gas: { events: 0, late: 0 }, stick: { events: 0, late: 0 }, clutch: { events: 0, late: 0 } },
    stalls: 0,
    syncSum: 0,
    syncTicks: 0,
    pullAwayClutchUpAt: null,
    shiftRatedThisClutch: false,
    earlyShift: null,
    lastGearRatedAt: -1e9,
    corner: null,
    cornerWatch: null,
    nextMarker: 0,
    health: CONFIG.startHealth,
    edgeMax: 0,
    lastHitAt: -1e9,
    lastHitKind: null,
    lastHitSeverity: 0,
    clock: mode === 'demo' ? CONFIG.bot.demoClockS : clockStartS(difficulty),
    repair: null,
    level: 0,
    spawnedTo: CONFIG.clearStartM,
    nextCheckpoint: 0,
    banner: null,
    sdlp: { n: 0, sum: 0, sumSq: 0 },
    route,
    rng: seed ^ 0x9e3779b9,
    result: null,
    headOn: null,
    propCrash: null,
    wallContact: false,
    clutchDownAt: null,
    gasHold: { on: false, until: -1e9, wHeld: false, clutchHeld: false },
    arrivedAt: null,
    losses: [],
    nextLossId: 1,
    lossTally: {},
    bot: mode === 'demo' ? createBot(['steer', 'gas', 'stick', 'clutch'], { avoid: true, human: true }) : null,
  };
}

/** Enter during a cutscene: skip straight to the end screen. */
export function skipCutscene(s: GameState): void {
  if (s.phase === 'arriving') end(s, 'HOME SAFE');
  else if (s.phase === 'crashing') end(s, s.propCrash ? 'CRASHED' : 'HEAD-ON CRASH');
}

export function startRun(s: GameState, now: number): void {
  s.phase = 'playing';
  s.now = now;
  if (s.mode !== 'tutorial') s.banner = { text: 'HOLD CLUTCH, THEN HOLD GAS AS IT COMES UP', at: now };
}

/** Effects land after the drunk delay. keyDelay is fixed at key time, before that key's own rating moves sync. */
function schedule(s: GameState, t: number, p: Effect, keyDelay = inputDelayMs(drunkenness(s.sync))): void {
  // Never reorder effects.
  const at = Math.max(t + keyDelay, s.lastScheduledAt);
  s.lastScheduledAt = at;
  s.pending.push({ ...p, at });
}

function stallMiss(s: GameState, late: Role, t: number, note: string, keyDelay?: number): void {
  rateStall(s, late, t, note);
  schedule(s, t, { kind: 'stall' }, keyDelay);
}

/** A stall is a Miss on Hard. On Easy it is only explained (and the engine restarts by itself). */
function rateStall(s: GameState, late: Role, t: number, note: string): void {
  s.stalls += 1;
  if (s.difficulty === 'easy') s.banner = { text: `${note.toUpperCase()} · NO PENALTY ON EASY`, at: t };
  else applyRating(s, 'stall', 'MISS', late, null, t, note);
}

/** Ratings use the real key times, before any drunk delay (spec, "Sync events"). */
function onRawEvent(s: GameState, ev: InputEvent): void {
  const { action, down, t } = ev;
  if (s.raw[action] === down) return;
  s.raw[action] = down;
  s.rawDownAt[action] = down ? t : null;
  const delay = inputDelayMs(drunkenness(s.sync));
  schedule(s, t, { kind: 'input', ev }, delay);

  const car = s.car;
  if (action === 'clutch' && down) {
    s.pullAwayClutchUpAt = null;
    s.shiftRatedThisClutch = false;
    const early = s.earlyShift;
    if (early && t - early.t <= earlyShiftGraceMs(s)) {
      // The stick came a hair before the clutch: let it through as a GOOD shift (never a reward farm).
      s.earlyShift = null;
      const gap = t - early.t;
      if (t - s.lastGearRatedAt >= CONFIG.gearRewardCooldownMs && shiftFits(car.gear, early.dir, car.speed)) {
        applyRating(s, 'gear', 'GOOD', 'clutch', gap, t, `stick ${Math.round(gap)} ms early`);
        s.lastGearRatedAt = t;
      }
      s.shiftRatedThisClutch = true;
      schedule(s, t, { kind: 'shift', dir: early.dir }, delay);
    }
  } else if (action === 'clutch' && !down) {
    const stopped = car.speed < CONFIG.movingThreshold && !car.connected;
    if (stopped && car.engineOn) {
      if (car.gear > 1) stallMiss(s, 'stick', t, 'pull away in 1st', delay);
      else if (s.raw.gas) {
        const gap = t - (s.rawDownAt.gas ?? t);
        if (gap <= CONFIG.pullAwayWindowMs * windowScale(s)) {
          applyRating(s, 'pullaway', rate(gap, CONFIG.pullAwayWindowMs * windowScale(s)), 'clutch', gap, t, `clutch +${Math.round(gap)} ms`);
          schedule(s, t, { kind: 'pullaway', lurch: false }, delay);
        } else {
          // Lots of gas with a sudden release: the car lurches.
          applyRating(s, 'pullaway', 'MISS', 'clutch', gap, t, 'lurch!');
          schedule(s, t, { kind: 'pullaway', lurch: true }, delay);
        }
      } else s.pullAwayClutchUpAt = t;
    }
  } else if (action === 'gas' && down && s.pullAwayClutchUpAt !== null) {
    const gap = t - s.pullAwayClutchUpAt;
    s.pullAwayClutchUpAt = null;
    applyRating(s, 'pullaway', rate(gap, CONFIG.pullAwayWindowMs * windowScale(s)), 'gas', gap, t, `gas +${Math.round(gap)} ms`);
    schedule(s, t, { kind: 'pullaway', lurch: false }, delay);
  } else if ((action === 'shiftUp' || action === 'shiftDown') && down) {
    const dir = action === 'shiftUp' ? 1 : -1;
    if ((dir === 1 && car.gear === 4) || (dir === -1 && car.gear === 1)) return; // ignored, no penalty
    if (s.raw.clutch) {
      // Several shifts in one clutch press (3rd -> 1st) are fine; only the first is timed.
      // Anti-farming: only a shift the speed calls for, and at most one per cooldown, is rated.
      // Extra shifts still change gear; they just score nothing. A late clutch is still a Miss.
      const gap = t - (s.rawDownAt.clutch ?? t);
      const rating = rate(gap, CONFIG.gearWindowMs * windowScale(s));
      const fresh = t - s.lastGearRatedAt >= CONFIG.gearRewardCooldownMs;
      if (!s.shiftRatedThisClutch && (rating === 'MISS' || (fresh && shiftFits(car.gear, dir, car.speed)))) {
        applyRating(s, 'gear', rating, 'stick', gap, t, `stick +${Math.round(gap)} ms`);
        if (rating !== 'MISS') s.lastGearRatedAt = t;
      }
      s.shiftRatedThisClutch = true;
      schedule(s, t, { kind: 'shift', dir }, delay);
    } else {
      // No clutch yet: give it CONFIG.earlyShiftGraceMs to arrive before this grinds (see step).
      s.earlyShift = { dir, t };
    }
  }

  // Cornering: brake and steer (into the curve) both start after the marker.
  const c = s.corner;
  if (c && down) {
    const dir = s.route.markers[c.marker].dir;
    if (action === 'brake' && c.brakeAt === null) c.brakeAt = t;
    if (((action === 'steerLeft' && dir === -1) || (action === 'steerRight' && dir === 1)) && c.steerAt === null) c.steerAt = t;
    if (c.brakeAt !== null && c.steerAt !== null) {
      const gap = Math.abs(c.brakeAt - c.steerAt);
      const late: Role = c.brakeAt > c.steerAt ? 'gas' : 'steer';
      applyRating(s, 'corner', rate(gap, CONFIG.cornerWindowMs * windowScale(s)), late, gap, t, `${late === 'gas' ? 'brake' : 'steer'} +${Math.round(gap)} ms`);
      s.corner = null;
    }
  }
}

function applyPending(s: GameState): void {
  // Effects are scheduled in time order (lastScheduledAt), so the queue is sorted.
  while (s.pending.length && s.pending[0].at <= s.now) {
    const p = s.pending.shift()!;
    const car = s.car;
    if (p.kind === 'input') {
      s.delayed[p.ev.action] = p.ev.down;
      if (p.ev.action === 'clutch' && p.ev.down) s.clutchDownAt = p.at;
      // Clutch released while rolling: the driveline re-engages (low speed in a high gear will lug and stall).
      if (p.ev.action === 'clutch' && !p.ev.down && car.engineOn && car.speed >= CONFIG.movingThreshold) car.connected = true;
    } else if (p.kind === 'shift') shift(s, p.dir);
    else if (p.kind === 'grind') grind(s);
    else if (p.kind === 'pullaway') {
      if (car.engineOn) {
        car.connected = true;
        car.speed = Math.max(car.speed, p.lurch ? CONFIG.lurchSpeed : CONFIG.pullAwaySpeed);
      }
    } else if (p.kind === 'stall') {
      car.engineOn = false;
      car.connected = false;
    }
  }
}

/** One fixed tick. events: raw key events since the last tick, in time order. now: ms on the same clock. */
export function step(s: GameState, events: InputEvent[], dt: number, now: number): void {
  if (s.phase === 'crashing') {
    // Head-on crash: nothing moves in the sim; wait for the animation, then end the run.
    s.now = now;
    if (s.headOn && now - s.headOn.at >= CONFIG.headOnAnimMs) end(s, 'HEAD-ON CRASH');
    if (s.propCrash && now - s.propCrash.at >= CONFIG.headOnAnimMs) end(s, 'CRASHED');
    return;
  }
  if (s.phase === 'arriving') {
    // Home reached: the clock and score are frozen; wait for the homecoming cutscene.
    s.now = now;
    if (s.arrivedAt !== null && now - s.arrivedAt >= CONFIG.homeCutsceneMs) end(s, 'HOME SAFE');
    return;
  }
  if (s.phase !== 'playing') return;
  s.now = now;
  s.runTime += dt;

  if (s.repair) {
    // Broken down: keys only count for the repair; the car just rolls to a stop.
    // The gas hold lets go: after the repair the gas is whatever the real key is doing.
    const g = s.gasHold;
    g.on = false;
    for (const ev of events) {
      if (ev.action === 'gas') g.wHeld = ev.down;
      if (ev.action === 'clutch') g.clutchHeld = ev.down;
      s.raw[ev.action] = ev.down;
      s.delayed[ev.action] = ev.down;
      s.rawDownAt[ev.action] = ev.down ? ev.t : null;
      if (s.repair) repairKey(s, ev);
    }
    if (s.repair) updateRepair(s, dt);
    updateObstacles(s, dt);
    drainSync(s, dt);
    s.peakBac = Math.max(s.peakBac, bac(drunkenness(s.sync)));
    updateDriveHome(s, dt);
    return;
  }
  if (gasHoldActive(s)) events = applyGasHold(s, events, now); // Easy: one W tap holds the gas
  if (s.bot) events = [...events, ...botEvents(s, s.bot, now)]; // demo: the bot presses keys like a player
  for (const ev of events) onRawEvent(s, ev);

  // A stick press whose clutch never came: the gears grind.
  if (s.earlyShift && now - s.earlyShift.t > earlyShiftGraceMs(s)) {
    const e = s.earlyShift;
    s.earlyShift = null;
    applyRating(s, 'gear', 'MISS', 'clutch', null, now, 'no clutch: grind');
    schedule(s, e.t, { kind: 'grind' });
  }

  // Pull-away timeout: clutch came up and the gas never followed.
  if (s.pullAwayClutchUpAt !== null && now - s.pullAwayClutchUpAt > CONFIG.pullAwayWindowMs * windowScale(s)) {
    s.pullAwayClutchUpAt = null;
    stallMiss(s, 'gas', now, 'stalled: no gas');
  }

  // Corner window opens at each marker and closes after 1.5 s.
  const markers = s.route.markers;
  if (s.nextMarker < markers.length && s.car.z >= markers[s.nextMarker].z) {
    if (s.corner) closeCorner(s);
    s.cornerWatch = null; // a new bend: the last one was survived
    s.corner = { marker: s.nextMarker, openAt: now, brakeAt: null, steerAt: null };
    s.nextMarker += 1;
  }
  if (s.corner && now - s.corner.openAt > CONFIG.cornerMarkerMs * windowScale(s)) closeCorner(s);

  const d = drunkenness(s.sync);
  const prevTarget = (s.delayed.steerRight ? 1 : 0) - (s.delayed.steerLeft ? 1 : 0);
  applyPending(s);
  const stall: StallReason | null = updateCar(s, dt, d, prevTarget, topSpeedFactor(s), s.difficulty === 'easy');
  if (stall) {
    const gearNow = s.car.gear;
    rateStall(s, stall === 'lugged' ? 'stick' : 'clutch', now, stall === 'lugged' ? `stalled: too slow for ${gearNow}${ordinal(gearNow)} (${band(gearNow)[0]}+ km/h)` : 'stalled: stopped without clutch');
  }

  autoRestart(s, now);

  updateObstacles(s, dt);
  updateEdge(s);
  updateProps(s);
  if (s.phase !== 'playing') return; // hit something solid: the crash animation takes over
  watchCorner(s, now);
  // Tutorial: no clock and no sync drain, so nobody is punished while learning.
  // Easy: a warm-up with no drain at the start of the run.
  const warmUp = s.difficulty === 'easy' && s.runTime < CONFIG.easy.warmUpS;
  if (s.mode === 'demo') {
    drainSync(s, dt);
    s.sync = Math.max(CONFIG.bot.demoMinSync, s.sync); // like a run, but with a floor the bot can still drive at
  } else if (s.mode !== 'tutorial' && !warmUp) drainSync(s, dt);
  s.peakBac = Math.max(s.peakBac, bac(drunkenness(s.sync)));
  s.syncSum += s.sync;
  s.syncTicks += 1;
  logLane(s);
  if (s.mode === 'driveHome') updateDriveHome(s, dt);
  else if (s.mode === 'demo') s.clock = Math.max(0, s.clock - dt); // looks like Drive Home, but never ends the run
  else if (s.mode === 'endless') updateEndless(s);
}

/**
 * The 1.5 s cue window closed without both brake and steer. That alone is not a Miss: a team
 * that keeps the car on the road through the bend without braking is fine. Watch the rest of
 * the bend instead (watchCorner).
 */
/** Easy: once a stalled car has stopped, the engine restarts by itself; the team still has to pull away. */
function autoRestart(s: GameState, now: number): void {
  const car = s.car;
  if (car.engineOn) {
    s.stalledAt = null;
    return;
  }
  s.stalledAt ??= now;
  if (s.difficulty === 'easy' && car.speed < 0.5 && now - s.stalledAt >= CONFIG.easy.autoRestartMs) {
    car.engineOn = true;
    car.connected = false;
    s.stalledAt = null;
    s.banner = { text: 'ENGINE RESTARTED: PULL AWAY IN 1ST', at: now };
  }
}

function closeCorner(s: GameState): void {
  const c = s.corner!;
  const late: Role = c.brakeAt === null ? 'gas' : 'steer';
  s.cornerWatch = {
    endZ: s.route.markers[c.marker].endZ,
    late,
    note: late === 'gas' ? 'ran wide: no brake into the bend' : 'ran wide: no steer into the bend',
  };
  s.corner = null;
}

/** Miss only if a wheel leaves the road before the end of an un-cued bend. */
function watchCorner(s: GameState, now: number): void {
  const w = s.cornerWatch;
  if (!w) return;
  if (s.car.wheelsOff > 0) {
    applyRating(s, 'corner', 'MISS', w.late, null, now, w.note);
    s.cornerWatch = null;
  } else if (s.car.z >= w.endZ) s.cornerWatch = null;
}

/** Does the speed call for this shift? Up: fast enough for the new gear. Down: not too fast for it. */
export function shiftFits(fromGear: number, dir: 1 | -1, speedKmh: number): boolean {
  const [lo, hi] = band(fromGear + dir);
  const m = CONFIG.gearFitMarginKmh;
  return dir === 1 ? speedKmh >= lo - m : speedKmh <= hi + m;
}

function ordinal(n: number): string {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}
