// Drunk ranks: S (Sober) is best, D (Drop-dead drunk) is worst. Used by the live meter on the IN SYNC
// scoreboard (every 20% of sync is one rank) and by the end screen, which ranks each criterion,
// each player, and the run overall. Pure: no three.js. Thresholds live in CONFIG.rank.

import { CONFIG } from './config';
import type { GameState, Outcome, Role } from './state';

/** 0 = S (best) … 4 = D (worst). Shown as the big letter followed by the rest of the word. */
export type Rank = 0 | 1 | 2 | 3 | 4;
export const RANKS = [
  { letter: 'S', rest: 'OBER' },
  { letter: 'A', rest: 'DDLED' },
  { letter: 'B', rest: 'OOZY' },
  { letter: 'C', rest: 'OOKED' },
  { letter: 'D', rest: 'ROP-DEAD DRUNK' },
] as const;
export const rankName = (r: Rank) => RANKS[r].letter + RANKS[r].rest;

export interface Grade { label: string; value: string; rank: Rank }
export interface CrewGrade { role: Role; pct: number; rank: Rank }
export interface Bonus { label: string; pts: number }
export interface RunRanks {
  grades: Grade[];
  crew: CrewGrade[];
  rank: Rank;
  bonuses: Bonus[];
  total: number;
  challenge: { text: string; met: boolean };
}

/** Higher is better: the first cut the value reaches gives S, A, B, C; below all of them is D. */
function atLeast(v: number, cuts: readonly number[]): Rank {
  for (let i = 0; i < 4; i++) if (v >= cuts[i]) return i as Rank;
  return 4;
}
/** Lower is better: the first cut the value stays under gives S, A, B, C; otherwise D. */
function below(v: number, cuts: readonly number[]): Rank {
  for (let i = 0; i < 4; i++) if (v < cuts[i]) return i as Rank;
  return 4;
}

/** 0..1 where 1 is best, in the shared 20% bands (≥.8 S, ≥.6 A, ≥.4 B, ≥.2 C, else D). */
export const rankFromFraction = (f: number): Rank => atLeast(f, CONFIG.rank.bands);
/** The live rank shown on the scoreboard. */
export const syncRank = (sync: number): Rank => rankFromFraction(sync / 100);

/** Which players take part in each kind of sync event, for each player's timing %. */
export const EVENT_ROLES: Record<string, Role[]> = {
  pullaway: ['clutch', 'gas'],
  gear: ['clutch', 'stick'],
  corner: ['gas', 'steer'],
  stall: ['clutch', 'gas'],
  repair: ['steer', 'gas', 'stick', 'clutch'],
};
const ROLES: Role[] = ['steer', 'gas', 'stick', 'clutch'];

/** Share of a player's events that weren't a Miss with them as the late one, 0..100. A player who
 *  never took part in a sync event (a short run) gets 0, so doing nothing ranks D, not S. */
export function timingPct(t: { events: number; late: number }): number {
  return t.events === 0 ? 0 : Math.max(0, Math.round(100 * (1 - t.late / t.events)));
}

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const metres = (m: number) => Math.round(m).toLocaleString('en-GB');

/** Grades, crew, bonuses, total and challenge for a finished run (Drive Home or Endless). */
export function rankRun(s: GameState, outcome: Outcome, score: number, distance: number, peakBac: number, sdlpCm: number): RunRanks {
  const R = CONFIG.rank;
  const headOn = outcome === 'HEAD-ON CRASH';
  const crashed = outcome === 'CRASHED'; // hit a tree, lamp post, rock face... (sim/health.ts updateProps)
  const grades: Grade[] = [];
  const bonuses: Bonus[] = [];
  let challenge: { text: string; met: boolean };

  if (s.mode === 'endless') {
    const level = s.level + 1;
    const avg = s.syncTicks ? s.syncSum / s.syncTicks : s.sync;
    grades.push({ label: 'DISTANCE', value: `${metres(distance)} M`, rank: atLeast(distance, R.endlessM) });
    grades.push({ label: 'LEVEL REACHED', value: `LEVEL ${level}`, rank: atLeast(level, R.endlessLevel) });
    grades.push({ label: 'AVERAGE SYNC', value: `${Math.round(avg)}%`, rank: rankFromFraction(avg / 100) });
    bonuses.push({ label: `LEVEL ${level}`, pts: R.bonus.perLevel * level });
    challenge = { text: `SURVIVE TO LEVEL ${R.endlessChallengeLevel}`, met: level >= R.endlessChallengeLevel };
  } else {
    const home = outcome === 'HOME SAFE';
    if (home) {
      // Same as modes.ts clockStartS(), written out here because modes.ts imports this file.
      const start = s.difficulty === 'easy' ? CONFIG.easy.clockStartS : CONFIG.clockStartS;
      const used = start - s.clock;
      grades.push({ label: 'TIME', value: mmss(used), rank: atLeast(s.clock / start, R.timeLeft) });
    } else {
      grades.push({ label: 'DISTANCE', value: `${metres(distance)} / ${metres(s.route.length)} M`, rank: atLeast(distance / s.route.length, R.distanceNotHome) });
    }
    grades.push({ label: 'LANE WEAVING', value: `${Math.round(sdlpCm)} CM`, rank: below(sdlpCm, R.sdlpCm) });
    // Peak BAC comes from the lowest sync, so it uses the same 20% bands as the live meter.
    const peakD = (peakBac - CONFIG.bacSober) / CONFIG.bacRange;
    grades.push({ label: 'PEAK BAC', value: `${peakBac.toFixed(2)}%`, rank: rankFromFraction(1 - peakD) });
    if (s.stalls === 0) bonuses.push({ label: 'NO STALLS', pts: R.bonus.noStalls });
    challenge = { text: 'STAY UNDER THE LIMIT', met: peakBac < CONFIG.bacLimit };
  }
  if (s.bestStreak > 0) bonuses.push({ label: `BEST STREAK ×${s.bestStreak}`, pts: R.bonus.perStreak * s.bestStreak });
  if (headOn) bonuses.push({ label: 'HEAD-ON CRASH', pts: R.bonus.headOn });
  else if (crashed) bonuses.push({ label: `HIT ${s.propCrash?.name ?? 'SOMETHING'}`, pts: R.bonus.headOn });
  else bonuses.push({ label: 'NO HEAD-ON', pts: R.bonus.noHeadOn });
  bonuses.sort((a, b) => b.pts - a.pts);

  const crew = ROLES.map((role) => {
    const pct = timingPct(s.roleTally[role]);
    return { role, pct, rank: atLeast(pct, R.crewPct) };
  });
  // Overall: the mean of the three grades (S = 4 … D = 0), rounded down. A crash is always D.
  const mean = grades.reduce((a, g) => a + (4 - g.rank), 0) / grades.length;
  const rank = (headOn || crashed ? 4 : 4 - Math.floor(mean)) as Rank;
  const total = score + bonuses.reduce((a, b) => a + b.pts, 0);
  return { grades, crew, rank, bonuses, total, challenge };
}
