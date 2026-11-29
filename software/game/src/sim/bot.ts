// Computer "co-drivers": they press keys for the roles nobody is playing. Pure logic.
//
// Used two ways:
//  - Demo (title screen after 10 s idle): the bot plays all four roles, dodges obstacles and
//    drives a lap of the road at a medium speed.
//  - Practice: one person plays one role; the bot plays the other three.
//
// The bot presses keys exactly like a player: it returns InputEvents that go through the same
// sim code (drunk delay, ratings). In each paired action the bot always does the FIRST half and
// waits for the human to do the second, so the rating measures the human's timing only:
//   stick practice  -> bot presses the clutch, you tap the shift
//   clutch practice -> bot holds the gas at a stop, you let the clutch up
//   gas practice    -> bot lets the clutch up / steers into the bend, you press gas / brake
//   steer practice  -> bot brakes at the bend, you steer into it
// When the bot plays both halves it does them in the same tick (perfect).

import { CONFIG, LEFT_LANE_X, RIGHT_LANE_X } from './config';
import { band } from './car';
import { curvatureAt, rand } from './route';
import { windowScale } from './modes';
import type { Action, GameState, InputEvent, Obstacle, Role } from './state';

export interface Bot {
  roles: Role[]; // the roles the bot plays
  cruiseKmh: number; // the speed it drives at when nothing calls for slower
  /** Stick practice: swing the target speed between these, so every gear change comes up. */
  cycle: { lo: number; hi: number; up: boolean } | null;
  avoid: boolean; // demo: change lane round obstacles and traffic
  human: boolean; // demo: presses land a reaction time late, and some obstacles are seen late
  queue: InputEvent[]; // human: presses waiting out their reaction time
  sent: Partial<Record<Action, boolean>>; // human: what each key was last told to do (the queue may not have landed yet)
  lastDue: Partial<Record<Action, number>>; // human: due time of each key's last queued press, so a key's presses never swap order
  seenLate: Map<number, boolean>; // human: obstacle id -> only noticed late (decided once, when first looked at)
  stopEveryM: number | null; // clutch practice: come to a stop this often, so there are pull-aways
  stopHoldMs: number; // how long it waits at a stop before pulling away
  // Working state:
  laneX: number; // the lane it is aiming for
  passing: number | null; // demo: id of the obstacle it is overtaking
  steerHeld: -1 | 0 | 1; // which steer key it is holding (with hysteresis, so it doesn't chatter)
  stopAt: number | null; // z of the planned stop
  nextStopZ: number;
  stoppedSince: number | null; // ms the car came to rest (pull-away waits stopHoldMs)
  releasedClutchAt: number; // ms, so it doesn't grab the clutch again while the pull-away lands
  shiftClutchAt: number | null; // ms it pressed the clutch for a gear change
  brakeUntil: number; // ms, the short brake tap into a bend
  cornerDone: number; // marker index whose bend it has already started
  intoBendUntil: number; // ms, holds the into-bend steer key so the corner cue sees it
}

export function createBot(roles: Role[], opts: Partial<Pick<Bot, 'cruiseKmh' | 'cycle' | 'avoid' | 'human' | 'stopEveryM' | 'stopHoldMs'>> = {}): Bot {
  return {
    roles,
    cruiseKmh: opts.cruiseKmh ?? CONFIG.bot.cruiseKmh,
    cycle: opts.cycle ?? null,
    avoid: opts.avoid ?? false,
    human: opts.human ?? false,
    queue: [],
    sent: {},
    lastDue: {},
    seenLate: new Map(),
    stopEveryM: opts.stopEveryM ?? null,
    stopHoldMs: opts.stopHoldMs ?? CONFIG.bot.stopHoldMs,
    laneX: LEFT_LANE_X,
    passing: null,
    steerHeld: 0,
    stopAt: null,
    nextStopZ: opts.stopEveryM ?? Infinity,
    stoppedSince: null,
    releasedClutchAt: -Infinity,
    shiftClutchAt: null,
    brakeUntil: -Infinity,
    cornerDone: -1,
    intoBendUntil: -Infinity,
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** The gear the speed calls for, from the current one (with a margin so it doesn't hunt). */
function wantedGear(gear: number, speed: number, wantFaster: boolean): number {
  const m = CONFIG.bot.shiftMarginKmh;
  const [lo, hi] = band(gear);
  if (gear < 4 && speed >= hi - m && wantFaster) return gear + 1;
  if (gear > 1 && speed < lo + m) return gear - 1;
  return gear;
}

/** Gear after the shifts still waiting out the drunk delay. */
function gearAfterPending(s: GameState): number {
  let g = s.car.gear;
  for (const p of s.pending) if (p.kind === 'shift') g = clamp(g + p.dir, 1, 4);
  return g;
}

/** Every unhit obstacle ahead in the lane at x within range metres (see blockerIn). */
function blockersIn(s: GameState, x: number, range: number, unseen?: (o: Obstacle) => boolean): Obstacle[] {
  const car = s.car;
  return s.route.obstacles.filter((o) => {
    if (unseen?.(o)) return false;
    const dz = o.z - car.z;
    const reach = o.speed < 0 ? range * 2.5 : range;
    return !o.hit && dz >= -5 && dz <= reach && Math.abs(o.x - x) <= CONFIG.carHalfWidth + o.w / 2 + CONFIG.bot.dodgeMarginM;
  });
}

/** Nearest unhit obstacle ahead that sits in (or will reach) the lane at x, within range metres.
 *  margin: extra side clearance (the default leaves room to spare; 0 = only a real overlap). */
function blockerIn(s: GameState, x: number, range: number, margin: number = CONFIG.bot.dodgeMarginM, unseen?: (o: Obstacle) => boolean): Obstacle | null {
  const car = s.car;
  let best: Obstacle | null = null;
  for (const o of s.route.obstacles) {
    if (o.hit || unseen?.(o)) continue;
    const dz = o.z - car.z;
    // Oncoming cars close the gap fast, so look further for them.
    const reach = o.speed < 0 ? range * 2.5 : range;
    if (dz < -5 || dz > reach) continue;
    if (Math.abs(o.x - x) > CONFIG.carHalfWidth + o.w / 2 + margin) continue;
    if (!best || dz < best.z - car.z) best = o;
  }
  return best;
}

/**
 * Is the right lane clear long enough to get past this left-lane obstacle and back?
 * v: our speed now, cruise: the speed we'll pass at (m/s). Works out how long the pass takes and
 * how far we and any oncoming car travel in that time.
 */
function rightClearForPass(s: GameState, obstacle: Obstacle, v: number, cruise: number): boolean {
  const car = s.car;
  const vPass = Math.min(cruise, Math.max(v, CONFIG.bot.passSpeedMs)); // m/s while passing
  const extra = CONFIG.bot.passExtraM;
  const dz0 = obstacle.z - car.z;
  // Room to get across: the car turns a set angle per metre, so a lane change needs road.
  const sideways = obstacle.x + obstacle.w / 2 + CONFIG.carHalfWidth + 0.2 - car.x;
  if (dz0 < (sideways / Math.sin(CONFIG.bot.maxHeading)) * CONFIG.bot.pullOutSlack) return false;
  const u = Math.max(0, obstacle.speed / 3.6); // a slow car ahead moves on while we pass it
  const rel = vPass - u;
  if (rel < 2) return false; // can't get past something nearly as fast as us
  const passS = (dz0 + extra) / rel;
  const passDist = vPass * passS; // how far we travel during the pass
  for (const o of s.route.obstacles) {
    if (o.hit || o === obstacle) continue;
    if (Math.abs(o.x - RIGHT_LANE_X) > CONFIG.carHalfWidth + o.w / 2 + CONFIG.bot.dodgeMarginM) continue;
    const dz = o.z - car.z;
    if (dz < -5) continue;
    // Oncoming cars drive towards us while we pass; static things stay put.
    const closing = o.speed < 0 ? (-o.speed / 3.6) * passS : 0;
    if (dz < passDist + closing + extra) return false;
  }
  return true;
}

/** Would this oncoming car reach us before we're past the obstacle (and back)? */
function arrivesFirst(oncoming: Obstacle, target: Obstacle, carZ: number, v: number, cruise: number): boolean {
  const vPass = Math.min(cruise, Math.max(v, CONFIG.bot.passSpeedMs));
  const rel = Math.max(1, vPass - Math.max(0, target.speed / 3.6));
  const passLeftS = (target.z - carZ + CONFIG.bot.passExtraM) / rel;
  const meetS = (oncoming.z - carZ) / (vPass + -oncoming.speed / 3.6);
  return meetS < passLeftS;
}

/** Next value 0..1 from the sim's seeded RNG (keeps the demo reproducible in tests). */
function roll(s: GameState): number {
  const [v, n] = rand(s.rng);
  s.rng = n;
  return v;
}

/**
 * Human bot: an obstacle in our lane it missed (never an oncoming car). It doesn't steer or slow
 * for it; once it's demoNoticeM away it panic-brakes, usually too late, and hits it.
 */
function notSeen(s: GameState, bot: Bot, o: Obstacle): boolean {
  if (!bot.human || o.speed < 0) return false;
  let late = bot.seenLate.get(o.id);
  if (late === undefined) {
    late = roll(s) < CONFIG.bot.demoDistractChance;
    bot.seenLate.set(o.id, late);
  }
  const dz = o.z - s.car.z;
  const inPath = Math.abs(o.x - s.car.x) <= CONFIG.carHalfWidth + o.w / 2;
  if (late && !o.hit && inPath && dz > 0 && dz < CONFIG.bot.demoNoticeM) bot.brakeUntil = Math.max(bot.brakeUntil, s.now + CONFIG.bot.demoPanicBrakeMs);
  return late;
}

/** Human bot: how late this press lands, ms. */
function reactionMs(s: GameState): number {
  const b = CONFIG.bot;
  const [lo, hi] = roll(s) < b.demoSlowChance ? b.demoSlowMs : b.demoReactMs;
  return lo + roll(s) * (hi - lo);
}

/** One tick of bot key presses, as raw input events at time now. */
export function botEvents(s: GameState, bot: Bot, now: number): InputEvent[] {
  const car = s.car;
  const raw = s.raw;
  const own = (r: Role) => bot.roles.includes(r);
  const v = Math.max(1, car.speed / 3.6); // m/s
  const stopped = car.speed < CONFIG.movingThreshold && !car.connected;
  const gearNext = gearAfterPending(s);
  const want: Partial<Record<Action, boolean>> = {};

  // --- How fast should we go? soft = cruise (gas off above it), hard = must not exceed (brake) ---
  if (bot.cycle) {
    const c = bot.cycle;
    if (c.up && car.speed >= c.hi - 2) c.up = false;
    else if (!c.up && car.speed <= c.lo + 2) c.up = true;
  }
  const soft = bot.cycle ? (bot.cycle.up ? bot.cycle.hi : bot.cycle.lo) : bot.cruiseKmh;
  let hard = Infinity;
  // Bends ahead: slow enough that grip holds the line (with a margin).
  const look = Math.max(40, v * 3);
  let curv = 0;
  for (let dz = 0; dz <= look; dz += 10) curv = Math.max(curv, Math.abs(curvatureAt(s.route, car.z + dz)));
  if (curv > 0) hard = Math.min(hard, Math.sqrt((CONFIG.gripLateral * CONFIG.bot.gripShare) / curv) * 3.6);

  // Demo: keep left, follow or stop behind what's in the way, and overtake only when the right
  // lane stays clear for the whole pass. Braking never helps a lane change (the car turns a set
  // angle per metre of road, whatever the speed), so during a pass it doesn't brake for what it
  // is passing.
  if (bot.avoid) {
    const limitFor = (o: Obstacle) => {
      const gap = Math.max(0, o.z - car.z - (o.speed === 0 ? CONFIG.bot.followGapM : CONFIG.bot.followGapM / 2));
      const safe = Math.sqrt(2 * CONFIG.bot.stopDecel * gap) * 3.6; // speed we can still stop from
      return o.speed > 0 ? Math.max(Math.min(o.speed, safe + o.speed), Math.min(safe, soft)) : safe;
    };
    if (bot.passing === null) {
      bot.laneX = LEFT_LANE_X;
      const unseen = (o: Obstacle) => notSeen(s, bot, o);
      const mine = blockerIn(s, LEFT_LANE_X, look, undefined, unseen);
      if (mine && rightClearForPass(s, mine, v, soft / 3.6)) {
        bot.passing = mine.id;
        bot.laneX = RIGHT_LANE_X;
      } else for (const o of blockersIn(s, LEFT_LANE_X, look, unseen)) hard = Math.min(hard, limitFor(o)); // all of them: slow traffic drives through fallen trees
    }
    if (bot.passing !== null) {
      const target = s.route.obstacles.find((o) => o.id === bot.passing);
      const oncoming = blockerIn(s, RIGHT_LANE_X, look);
      const committed = car.x > 0; // over the centre line
      if (!target || target.hit || car.z > target.z + CONFIG.bot.passedM) {
        // Past it: back to the left lane once there's room beside us.
        if (!blockerIn(s, LEFT_LANE_X, CONFIG.bot.mergeGapM)) bot.passing = null;
      } else if (oncoming && oncoming.speed < 0 && !committed && arrivesFirst(oncoming, target, car.z, v, soft / 3.6)) {
        bot.passing = null; // not out yet: give up and wait behind
        bot.laneX = LEFT_LANE_X;
        hard = Math.min(hard, limitFor(target));
      }
      if (bot.passing !== null) {
        bot.laneX = RIGHT_LANE_X;
        const inRight = blockerIn(s, RIGHT_LANE_X, look);
        if (inRight && inRight.speed >= 0) hard = Math.min(hard, limitFor(inRight)); // never expected: the pass check looks for these
      } else bot.laneX = LEFT_LANE_X;
    }
  }

  // Clutch practice: stop every so often, so the human gets pull-aways to practise.
  if (bot.stopEveryM !== null && bot.stopAt === null && car.z >= bot.nextStopZ - CONFIG.bot.stopWarnM && !stopped) {
    bot.stopAt = bot.nextStopZ;
    s.banner = { text: 'STOPPING AHEAD: CLUTCH IN BEFORE WE STOP', at: now };
  }
  if (bot.stopAt !== null) {
    const gap = Math.max(0, bot.stopAt - car.z);
    hard = Math.min(hard, Math.sqrt(2 * CONFIG.bot.stopDecel * gap) * 3.6);
    if (car.speed < 0.5 && gap < 30) {
      bot.stopAt = null;
      bot.nextStopZ = car.z + (bot.stopEveryM ?? Infinity);
    }
  }
  const wantStop = hard < 3;

  // Rest at a stop before pulling away.
  if (stopped && car.speed < 0.5) bot.stoppedSince ??= now;
  else if (!stopped) bot.stoppedSince = null;
  const go = car.engineOn && stopped && !wantStop && bot.stoppedSince !== null && now - bot.stoppedSince >= bot.stopHoldMs;

  // --- Clutch ---
  if (own('clutch')) {
    let clutch = raw.clutch;
    if (!car.engineOn) clutch = true; // holding the clutch restarts a stalled engine
    else if (stopped) {
      if (now - bot.releasedClutchAt < CONFIG.bot.pullAwaySettleMs) clutch = false; // the pull-away is landing
      else if (!raw.clutch) clutch = true; // at rest: clutch in, ready to pull away
      // Pull away: let the clutch up when it's time, or straight away if the human gas came first.
      else if (car.gear === 1 && gearNext === 1 && (go || (!own('gas') && raw.gas))) {
        clutch = false;
        bot.releasedClutchAt = now;
      }
    } else if (wantStop || (bot.stopAt !== null && car.speed < CONFIG.bot.clutchForStopKmh)) clutch = true; // coming to a stop
    else if (bot.shiftClutchAt !== null) {
      // Gear change in progress: hold until the stick has done it (or give up after the window).
      const windowMs = CONFIG.gearWindowMs * windowScale(s) * 1.33 + CONFIG.bot.shiftGiveUpMs;
      const done = gearNext === wantedGear(gearNext, car.speed, soft > car.speed) && now - bot.shiftClutchAt > CONFIG.bot.shiftSettleMs;
      if (done || now - bot.shiftClutchAt > windowMs) {
        clutch = false;
        bot.shiftClutchAt = null;
        bot.releasedClutchAt = now;
      } else clutch = true;
    } else if (raw.clutch) clutch = false;
    else if (wantedGear(car.gear, car.speed, soft > car.speed) !== car.gear && now - bot.releasedClutchAt > CONFIG.bot.shiftSettleMs * 4) {
      clutch = true;
      bot.shiftClutchAt = now;
    }
    want.clutch = clutch;
  }

  // --- Stick: taps while the clutch is in (anyone's), towards the gear the speed calls for ---
  const clutchIn = want.clutch ?? raw.clutch;
  if (own('stick')) {
    want.shiftUp = false;
    want.shiftDown = false;
    if (clutchIn && !raw.shiftUp && !raw.shiftDown && car.engineOn) {
      const target = stopped || wantStop ? 1 : wantedGear(gearNext, car.speed, soft > car.speed);
      if (target > gearNext) want.shiftUp = true;
      else if (target < gearNext) want.shiftDown = true;
    }
  }

  // --- Bends: start the brake-and-steer cue. Bot first; together if it plays both ---
  const c = s.corner;
  const markerDir = c ? s.route.markers[c.marker].dir : 0;
  if (c && c.marker !== bot.cornerDone) {
    // As soon as the cue opens, the bot does its half (or both halves, in the same tick).
    // A human playing the other half then has the window to follow.
    if (own('gas') && c.brakeAt === null) bot.brakeUntil = now + CONFIG.bot.bendBrakeMs;
    if (own('steer') && c.steerAt === null) bot.intoBendUntil = now + CONFIG.bot.bendSteerMs;
    bot.cornerDone = c.marker;
  }

  // --- Gas and brake ---
  if (own('gas')) {
    let gas = false;
    let brake = false;
    if (!car.engineOn) gas = false;
    else if (stopped) {
      // Pull away: gas with the clutch coming up. With a human clutch the bot holds gas first.
      gas = go || (!own('clutch') && raw.gas) || (!own('clutch') && s.pullAwayClutchUpAt !== null && !wantStop);
      brake = wantStop && car.speed > 0;
    } else {
      brake = car.speed > hard + CONFIG.bot.brakeOverKmh || now < bot.brakeUntil || (wantStop && car.speed > 0);
      gas = !brake && car.speed < Math.min(soft, hard) - 0.5;
    }
    want.gas = gas;
    want.brake = brake;
  }

  // --- Steering: aim the heading at the lane, allowing for the bend ---
  if (own('steer')) {
    const maxC = Math.min(1 / CONFIG.minTurnRadius, CONFIG.gripLateral / (v * v));
    const bendAhead = curvatureAt(s.route, car.z + v * CONFIG.bot.steerLookS);
    const headingWant = clamp((bot.laneX - car.x) * CONFIG.bot.laneGain, -CONFIG.bot.maxHeading, CONFIG.bot.maxHeading);
    const rateWant = (headingWant - car.heading) / CONFIG.bot.headingTimeS; // rad/s
    const desired = clamp((rateWant / v - bendAhead) / maxC, -1, 1);
    const db = CONFIG.bot.steerDeadband;
    if (bot.steerHeld === 1 && car.steer >= desired) bot.steerHeld = 0;
    else if (bot.steerHeld === -1 && car.steer <= desired) bot.steerHeld = 0;
    else if (bot.steerHeld === 0) bot.steerHeld = car.steer < desired - db ? 1 : car.steer > desired + db ? -1 : 0;
    let held = bot.steerHeld;
    if (now < bot.intoBendUntil) held = markerDir < 0 ? -1 : 1; // the cue: steer into the bend
    // A fresh press is needed for the cue to see it: release first if the key was already down.
    want.steerLeft = held === -1;
    want.steerRight = held === 1;
    if (now < bot.intoBendUntil && c && c.steerAt === null) {
      const key: Action = markerDir < 0 ? 'steerLeft' : 'steerRight';
      if (raw[key]) want[key] = false;
    }
  }

  const out: InputEvent[] = [];
  for (const [action, down] of Object.entries(want) as [Action, boolean][]) {
    if (!bot.human) {
      if (raw[action] !== down) out.push({ action, down, t: now });
      continue;
    }
    // Human: queue the press to land a reaction time from now (never before this key's last one).
    if ((bot.sent[action] ?? raw[action]) === down) continue;
    bot.sent[action] = down;
    const due = Math.max(now + reactionMs(s), (bot.lastDue[action] ?? -Infinity) + 1);
    bot.lastDue[action] = due;
    bot.queue.push({ action, down, t: due });
  }
  if (bot.human) {
    bot.queue.sort((a, b) => a.t - b.t);
    while (bot.queue.length && bot.queue[0].t <= now) out.push(bot.queue.shift()!);
  }
  return out;
}
