import { CONFIG, LEFT_LANE_X, RIGHT_LANE_X } from './config';
import { curvatureAt, rand } from './route';
import type { GameState } from './state';

export function band(gear: number): readonly [number, number] {
  return CONFIG.gearBands[gear - 1];
}

function gauss(s: GameState): number {
  const [u1, n1] = rand(s.rng);
  const [u2, n2] = rand(n1);
  s.rng = n2;
  return Math.sqrt(-2 * Math.log(Math.max(1e-9, u1))) * Math.cos(2 * Math.PI * u2);
}

export type StallReason = 'lugged' | 'stopped';

/**
 * Advance the car by dt seconds using the *delayed* inputs.
 * Returns a stall reason if the engine cut out this tick (the sim rates it as a Miss).
 */
export function updateCar(s: GameState, dt: number, d: number, prevSteerTarget: number, topFactor = 1, laneAssist = false): StallReason | null {
  const car = s.car;
  const k = s.delayed;
  const clutchIn = k.clutch;
  const [lo, bandHi] = band(car.gear);
  const hi = car.gear === 4 ? bandHi * topFactor : bandHi; // Endless raises the top speed
  let stall: StallReason | null = null;

  // Stalled: holding the clutch restarts the engine; then the team needs a pull-away.
  if (!car.engineOn && clutchIn) car.engineOn = true;
  if (!car.engineOn) car.connected = false;
  // Stopped with the clutch in: the driveline needs a fresh pull-away.
  if (clutchIn && car.speed < 1) car.connected = false;

  const drive = car.engineOn && car.connected && !clutchIn;
  // Easy: just after the clutch goes in, the engine still pushes, fading from full to nothing over
  // clutchBiteMs. Only the push is delayed: stalling is still prevented the moment the clutch is in.
  const bite = CONFIG.easy.clutchBiteMs;
  const fade =
    !drive && clutchIn && car.engineOn && car.connected && s.difficulty === 'easy' && bite > 0 && s.clutchDownAt !== null
      ? Math.max(0, 1 - (s.now - s.clutchDownAt) / bite)
      : 0;
  let a = 0;
  car.lugging = false;
  if (drive || fade > 0) {
    if (car.speed > hi + 0.5) a = -CONFIG.overBandDecel;
    else if (k.gas) {
      car.lugging = car.speed < lo;
      a = car.speed >= hi ? 0 : CONFIG.gearAccel[car.gear - 1] * (car.lugging ? CONFIG.lugFactor : 1);
    } else if (car.gear === 1 && car.speed < CONFIG.idleCreepKmh) a = CONFIG.idleCreepAccel; // idles forward
    else a = -CONFIG.engineBrake;
    if (!drive) a = fade * a - (1 - fade) * CONFIG.coastDecel; // blend from engine to coasting
  } else a = -CONFIG.coastDecel;
  if (k.brake) a -= CONFIG.brakeDecel;
  car.speed = Math.max(0, car.speed + a * dt);
  if ((drive || fade > 0) && car.speed > hi && a >= 0) car.speed = hi; // rev limiter

  if (drive) {
    if (car.gear > 1 && car.speed < lo / 2) stall = 'lugged';
    // Only braking to a stop without the clutch stalls 1st; just lifting off the gas idles (see idleCreepKmh).
    else if (car.gear === 1 && car.speed < CONFIG.stallGear1Speed && !k.gas && k.brake) stall = 'stopped';
  }
  if (stall) {
    car.engineOn = false;
    car.connected = false;
  }

  // Steering: ramps while held, centres on release, overshoots when drunk.
  const target = (k.steerRight ? 1 : 0) - (k.steerLeft ? 1 : 0);
  if (target !== 0) {
    const step = CONFIG.steerRate * dt;
    car.steer += Math.max(-step, Math.min(step, target - car.steer));
  } else {
    if (prevSteerTarget !== 0) car.steer *= 1 + CONFIG.maxOvershoot * d;
    const step = CONFIG.steerCentre * dt;
    car.steer = Math.abs(car.steer) <= step ? 0 : car.steer - Math.sign(car.steer) * step;
  }

  // Slow random drift the steer player must correct (Ornstein-Uhlenbeck).
  car.drift += -0.6 * car.drift * dt + CONFIG.driftStrength * d * Math.sqrt(dt) * gauss(s);

  // The wheel turns the car; released, the car keeps its heading. The road bending under
  // a car that holds its heading is what pushes it outward on curves.
  const v = car.speed / 3.6;
  const grip = Math.min(1, v / 12); // drift builds up with speed
  // Full lock = the tightest path grip allows: 1/minTurnRadius slow, gripLateral / v^2 fast.
  const maxCurvature = v > 0 ? Math.min(1 / CONFIG.minTurnRadius, CONFIG.gripLateral / (v * v)) : 0;
  const yaw = car.steer * v * maxCurvature + curvatureAt(s.route, car.z) * v;
  car.heading = Math.max(-CONFIG.maxHeading, Math.min(CONFIG.maxHeading, car.heading + yaw * dt));
  // Easy lane assist: when nobody is steering, ease the car back towards the nearest lane's centre.
  // It works against the drunk drift and the road bending away, but never overrides the steer player.
  if (laneAssist && target === 0 && v > 1) {
    const lane = car.x < 0 ? LEFT_LANE_X : RIGHT_LANE_X;
    const e = CONFIG.easy;
    const want = Math.max(-e.laneAssistMaxHeading, Math.min(e.laneAssistMaxHeading, (lane - car.x) * e.laneAssistGain));
    car.heading += (want - car.heading) * Math.min(1, e.laneAssistRate * dt);
  }
  car.vx = v * Math.sin(car.heading) + car.drift * grip;
  const x = car.x + car.vx * dt;
  car.x = Math.max(-CONFIG.verge, Math.min(CONFIG.verge, x));
  if (car.x !== x) car.heading = 0; // stopped by the verge
  if (car.wheelsOff > 0) car.speed *= 1 - CONFIG.offRoadDrag * dt;
  car.z += v * Math.cos(car.heading) * dt;
  return stall;
}

export function shift(s: GameState, dir: 1 | -1): void {
  s.car.gear = Math.min(4, Math.max(1, s.car.gear + dir));
}

export function grind(s: GameState): void {
  s.car.speed *= 1 - CONFIG.grindSpeedLoss;
}
