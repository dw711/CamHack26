import { rankRun } from './rank';
import { CONFIG } from './config';
import { startRepair } from './repair';
import { rand, spawnObstacles } from './route';
import { sdlpCm } from './sdlp';
import type { GameState, Outcome, Role } from './state';

/** Drive Home: clock, checkpoints, end conditions. */
export function updateDriveHome(s: GameState, dt: number): void {
  s.clock = Math.max(0, s.clock - dt);
  const cps = s.route.checkpoints;
  while (s.nextCheckpoint < cps.length && s.car.z >= cps[s.nextCheckpoint]) {
    s.clock += CONFIG.checkpointBonusS;
    s.nextCheckpoint += 1;
    s.banner = { text: `CHECKPOINT +${CONFIG.checkpointBonusS}s`, at: s.now };
  }
  if (s.car.z >= s.route.length) {
    // Home! The run ends after the homecoming cutscene (render/homecoming.ts), not straight away.
    s.arrivedAt = s.now;
    s.phase = 'arriving';
  }
  else if (s.clock <= 0) end(s, 'OUT OF TIME');
  else if (s.health <= 0 && !s.repair) startRepair(s);
}

/**
 * How much wider (>1) or tighter (<1) every timing window is right now.
 * Easy widens them; Endless tightens them by level. Both can apply at once.
 */
export function windowScale(s: GameState): number {
  const easy = s.difficulty === 'easy' ? CONFIG.easy.windowScale : 1;
  if (s.mode !== 'endless') return easy;
  return easy * Math.max(CONFIG.endlessWindowFloor, CONFIG.endlessWindowStep ** s.level);
}

/** Stick-before-clutch grace for this difficulty (ms). */
export function earlyShiftGraceMs(s: GameState): number {
  return s.difficulty === 'easy' ? CONFIG.easy.earlyShiftGraceMs : CONFIG.earlyShiftGraceMs;
}

/** Drive Home starting clock for this difficulty (s). */
export function clockStartS(difficulty: GameState['difficulty']): number {
  return difficulty === 'easy' ? CONFIG.easy.clockStartS : CONFIG.clockStartS;
}

export function topSpeedFactor(s: GameState): number {
  return s.mode === 'endless' ? CONFIG.endlessTopSpeedStep ** s.level : 1;
}

/** Endless: levels, obstacles generated ahead of the car and pruned behind it, end at 0 health. */
export function updateEndless(s: GameState): void {
  const level = Math.floor(s.runTime / CONFIG.endlessLevelS);
  if (level > s.level) {
    s.level = level;
    s.banner = { text: `LEVEL ${level + 1}: FASTER, BUSIER, TIGHTER`, at: s.now };
  }
  const route = s.route;
  const r = () => {
    const [v, n] = rand(s.rng);
    s.rng = n;
    return v;
  };
  const extra = Math.min(CONFIG.endlessExtraObstaclesMax, Math.floor(s.level / 2));
  while (s.spawnedTo < s.car.z + CONFIG.spawnAheadM && s.spawnedTo < route.length - 100) {
    route.nextId = spawnObstacles(route.obstacles, s.spawnedTo, r, route.nextId, extra);
    s.spawnedTo += 100;
  }
  route.obstacles = route.obstacles.filter((o) => o.z > s.car.z - 60);
  if (s.health <= 0) end(s, 'WRECKED');
  else if (s.car.z >= route.length) end(s, 'END OF THE ROAD');
}

export function end(s: GameState, outcome: Outcome): void {
  const secondsLeft = outcome === 'HOME SAFE' ? Math.ceil(s.clock) : 0;
  let mostLate: Role | null = null;
  let max = 0;
  for (const [role, n] of Object.entries(s.lateCounts) as [Role, number][]) {
    if (n > max) {
      max = n;
      mostLate = role;
    }
  }
  const distance = Math.min(s.car.z, s.route.length);
  // Endless: 1 point per metre plus sync points. Drive Home: sync points plus 100 per second left.
  const score = s.mode === 'endless' ? Math.round(distance) + s.syncPoints : s.syncPoints + secondsLeft * CONFIG.secondsLeftPoints;
  const sdlp = sdlpCm(s);
  s.result = {
    outcome,
    score,
    bestStreak: s.bestStreak,
    mostLate,
    peakBac: s.peakBac,
    sdlpCm: sdlp,
    distance,
    ...rankRun(s, outcome, score, distance, s.peakBac, sdlp),
  };
  s.phase = 'ended';
}
