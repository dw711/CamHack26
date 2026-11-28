// Drive Home breakdown: at 0 health the car stops and all four players must press their main key
// together after a GO prompt, 3 times in a row, while the clock keeps running (spec, "Health").

import { CONFIG } from './config';
import { rand } from './route';
import { ROLE_OF, type Action, type GameState, type InputEvent, type Role } from './state';
import { applyRating, rate } from './sync';

/** Each player's main key for the repair (spec: D, W, E, Space). */
export const REPAIR_KEYS: Record<Role, Action> = { steer: 'steerRight', gas: 'gas', stick: 'shiftUp', clutch: 'clutch' };
const ROLES = Object.keys(REPAIR_KEYS) as Role[];

function nextPrompt(s: GameState, from: number): void {
  const [lo, hi] = CONFIG.repairPromptDelayMs;
  const [v, n] = rand(s.rng);
  s.rng = n;
  s.repair = { promptAt: from + lo + v * (hi - lo), presses: {}, good: s.repair?.good ?? 0 };
}

export function startRepair(s: GameState): void {
  s.repair = null;
  nextPrompt(s, s.now);
  s.repair!.good = 0;
  s.car.engineOn = false;
  s.car.connected = false;
  s.pullAwayClutchUpAt = null;
  s.corner = null;
  s.banner = { text: 'BREAKDOWN! REPAIR IT TOGETHER', at: s.now };
}

function finish(s: GameState): void {
  s.repair = null;
  s.health = CONFIG.repairRestore;
  s.car.engineOn = true;
  s.car.connected = false;
  s.banner = { text: 'REPAIRED! PULL AWAY', at: s.now };
}

function miss(s: GameState, late: Role, t: number, note: string): void {
  applyRating(s, 'repair', 'MISS', late, null, t, note);
  s.repair!.good = 0;
  nextPrompt(s, t);
}

/** A key event while broken down. Keys only count for the repair; the car ignores them. */
export function repairKey(s: GameState, ev: InputEvent): void {
  const r = s.repair!;
  const role = ROLE_OF[ev.action];
  if (!ev.down || REPAIR_KEYS[role] !== ev.action) return;
  if (ev.t < r.promptAt) return miss(s, role, ev.t, 'too early');
  if (r.presses[role] !== undefined) return;
  r.presses[role] = ev.t;
  if (ROLES.some((x) => r.presses[x] === undefined)) return;

  const times = ROLES.map((x) => r.presses[x]!);
  const spread = Math.max(...times) - Math.min(...times);
  const late = ROLES[times.indexOf(Math.max(...times))];
  const rating = rate(spread, CONFIG.repairWindowMs);
  if (rating === 'MISS') return miss(s, late, ev.t, `${late} +${Math.round(spread)} ms`);
  applyRating(s, 'repair', rating, late, spread, ev.t, `spread ${Math.round(spread)} ms`);
  r.good += 1;
  if (r.good >= CONFIG.repairNeeded) finish(s);
  else nextPrompt(s, ev.t);
}

/** Per tick while broken down: the car rolls to a stop; nobody pressing in time is a Miss. */
export function updateRepair(s: GameState, dt: number): void {
  const r = s.repair!;
  const car = s.car;
  car.speed = Math.max(0, car.speed - 25 * dt);
  car.z += (car.speed / 3.6) * dt;
  if (s.now > r.promptAt + CONFIG.repairTimeoutMs) {
    const missing = ROLES.find((x) => r.presses[x] === undefined)!;
    miss(s, missing, s.now, `${missing} never pressed`);
  }
}
