// DOM overlay copying mockup A: scoreboard top right, health and clock top left,
// four key boxes at the bottom with rating pops beside the late player. Reads state only.

import { HAZARD_NAME, type Scenery } from '../render/scene';
import { keyLabel } from '../input/keyboard';
import { CONFIG } from '../sim/config';
import { bac, drunkenness, inputDelayMs } from '../sim/drunk';
import type { GameState, Obstacle, RatingEvent, Role } from '../sim/state';
import { REPAIR_KEYS } from '../sim/repair';
import { multiplier } from '../sim/sync';
import { RANKS, syncRank, type Rank } from '../sim/rank';
import { Speedo } from './speedo';
import { CueBar } from './cue';
import type { RenderFx } from '../render/scene';

const ROLES: { role: Role; label: string; caps: () => string }[] = [
  { role: 'steer', label: 'STEER', caps: () => `◀ ${keyLabel('steerLeft')}  ${keyLabel('steerRight')} ▶` },
  { role: 'gas', label: 'GAS/BRK', caps: () => `${keyLabel('gas')} gas  ${keyLabel('brake')} brk` },
  { role: 'stick', label: 'STICK', caps: () => `${keyLabel('shiftUp')} ▲  ${keyLabel('shiftDown')} ▼` },
  { role: 'clutch', label: 'CLUTCH', caps: () => keyLabel('clutch') },
];
const POP_MS = 950;
const GHOST_MIN_MS = 150; // demo: shortest time a ghost key press stays lit
const LOSS_SHOW_MS = 8000; // how long a lost-points line stays under the clock
const LOSS_FADE_MS = 1500; // it fades out over its last this-many ms
const LOSS_LINES = 5; // most lines shown at once

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  parent.appendChild(e);
  return e;
}

const set = (e: HTMLElement, text: string) => {
  if (e.textContent !== text) e.textContent = text;
};

export class Hud {
  private root: HTMLDivElement;
  private healthLabel: HTMLDivElement;
  private healthFill: HTMLDivElement;
  private clock: HTMLDivElement;
  private clockLabel: HTMLDivElement;
  private lossList: HTMLDivElement;
  private lossHtml = '';
  private syncPct: HTMLDivElement;
  private syncFill: HTMLDivElement;
  private bacBox: HTMLDivElement;
  private rankWord: HTMLDivElement;
  private shownRank: Rank | null = null;
  private bacText: HTMLDivElement;
  private bacTag: HTMLDivElement;
  private score: HTMLDivElement;
  private streak: HTMLDivElement;
  private best: HTMLDivElement;
  private thunder: HTMLDivElement;
  private banner: HTMLDivElement;
  private gearInfo: HTMLDivElement;
  private hint: HTMLDivElement;
  private boxes = new Map<Role, HTMLDivElement>();
  private boxNames = new Map<Role, HTMLDivElement>();
  private heldAt = new Map<Role, number>(); // demo: when each box was last held, so one-tick bot taps stay visible
  private pops: HTMLDivElement;
  private shownPops = new Set<number>();
  private debug: HTMLPreElement;
  private repair: HTMLDivElement;
  private repairHtml = '';
  private speedo: Speedo;
  private cue: CueBar;
  showDebug = false;
  scenery: Scenery = 'forest'; // set by main.ts; renames hazards (e.g. FALLEN TREE -> SNOWDRIFT)

  constructor(stage: HTMLElement) {
    this.root = el('div', 'hud', stage);

    const tl = el('div', 'hud-tl', this.root);
    this.healthLabel = el('div', 'health-label', tl, 'CAR 100%');
    const hb = el('div', 'health-bar', tl);
    this.healthFill = el('div', 'health-fill', hb);
    this.clockLabel = el('div', 'clock-label', tl, 'DRIVE HOME SAFE');
    this.clock = el('div', 'clock', tl, '');
    el('div', 'esc-hint', tl, 'ESC · MENU');
    this.lossList = el('div', 'losses', tl);

    const sb = el('div', 'scoreboard', this.root);
    const top = el('div', 'sb-row', sb);
    el('div', 'sb-title', top, 'IN SYNC');
    this.syncPct = el('div', 'sb-pct', top, '80%');
    const bar = el('div', 'sb-bar', sb);
    this.syncFill = el('div', 'sb-fill', bar);
    // Drunk rank: one rank per 20% of sync (sim/rank.ts), shown as a big letter and the rest of the word.
    const rk = el('div', 'sb-rank', sb);
    el('div', 'sb-rank-label', rk, 'RANK');
    this.rankWord = el('div', 'sb-rank-word', rk);
    this.rankWord.innerHTML = '<b></b><span></span>';
    this.bacBox = el('div', 'sb-bac', sb);
    this.bacText = el('div', 'sb-bac-text', this.bacBox, 'BAC 0.05%');
    this.bacTag = el('div', 'sb-bac-tag', this.bacBox, 'UNDER LIMIT');
    const stats = el('div', 'sb-stats', sb);
    const stat = (label: string) => {
      const c = el('div', 'sb-stat', stats);
      el('div', 'sb-stat-label', c, label);
      return el('div', 'sb-stat-value', c, '0');
    };
    this.score = stat('SCORE');
    this.streak = stat('STREAK');
    this.best = stat('BEST');

    this.thunder = el('div', 'thunder', this.root);
    this.banner = el('div', 'banner', this.root);
    this.hint = el('div', 'hint', this.root);

    const keys = el('div', 'keys', this.root);
    for (const { role, label, caps } of ROLES) {
      const box = el('div', 'key', keys);
      this.boxNames.set(role, el('div', 'key-name', box, label));
      el('div', 'key-caps', box, caps());
      this.boxes.set(role, box);
    }
    this.gearInfo = el('div', 'gear-info', this.root);
    this.speedo = new Speedo(this.root);
    this.cue = new CueBar(this.root);
    this.pops = el('div', 'pops', this.root);
    this.debug = el('pre', 'debug', this.root);
    this.repair = el('div', 'tutorial repair', this.root);
  }

  setVisible(v: boolean): void {
    this.root.style.display = v ? '' : 'none';
  }

  update(s: GameState, fx: RenderFx, now: number, fps: number, wanted: Role[] = []): void {
    this.root.classList.toggle('demo', s.mode === 'demo'); // ghost presses glow brighter (style.css)
    const d = drunkenness(s.sync);
    const health = Math.round(s.health);
    set(this.healthLabel, `CAR ${health}%`);
    this.healthFill.style.width = `${health}%`;
    const secs = Math.ceil(s.clock);
    set(this.clock, `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`);
    this.clock.classList.toggle('low', s.clock < 15);
    const practice = s.mode === 'tutorial';
    const tag = s.difficulty === 'easy' ? ' · EASY' : '';
    set(this.clockLabel, (practice ? 'PRACTICE · NO CLOCK' : s.mode === 'endless' ? `ENDLESS · LEVEL ${s.level + 1}` : 'DRIVE HOME SAFE') + tag);
    this.clock.style.display = practice ? 'none' : '';
    if (s.mode === 'endless') {
      set(this.clock, `${Math.round(s.car.z).toLocaleString('en-GB')} M`);
      this.clock.classList.remove('low');
    }
    this.updateRepair(s, now);
    this.updateLosses(s, now);

    const sync = Math.round(s.sync);
    set(this.syncPct, `${sync}%`);
    this.syncFill.style.width = `${s.sync}%`;
    const rank = syncRank(s.sync);
    if (rank !== this.shownRank) {
      this.shownRank = rank;
      this.rankWord.className = `sb-rank-word rk${rank}`;
      this.rankWord.querySelector('b')!.textContent = RANKS[rank].letter;
      this.rankWord.querySelector('span')!.textContent = RANKS[rank].rest;
      // Restart the stamp so each change of rank is felt.
      const b = this.rankWord.querySelector('b')!;
      b.classList.remove('stamp');
      void b.offsetWidth;
      b.classList.add('stamp');
    }
    const b = bac(d);
    set(this.bacText, `BAC ${b.toFixed(2)}%`);
    const over = b > CONFIG.bacLimit;
    set(this.bacTag, over ? 'OVER LIMIT' : 'UNDER LIMIT');
    this.bacBox.classList.toggle('over', over);
    set(this.score, s.syncPoints.toLocaleString('en-GB'));
    set(this.streak, `×${multiplier(s.streak).toFixed(1).replace('.0', '')}`);
    this.streak.classList.toggle('zero', s.streak === 0);
    set(this.best, String(s.bestStreak));

    set(this.thunder, fx.thunderIn !== null ? `FLASH… THUNDER IN ${fx.thunderIn}` : '');
    const showBanner = !s.repair && s.banner && now - s.banner.at < 2500; // the repair panel sits where the banner would
    set(this.banner, showBanner ? s.banner!.text : '');

    const car = s.car;
    const advice = s.repair ? null : gearAdvice(s);
    this.gearInfo.classList.toggle('advice', !!advice);
    set(
      this.gearInfo,
      advice
        ? `${advice.dir === 'down' ? '▼ SHIFT DOWN' : '▲ SHIFT UP'} TO ${ord(advice.target)}: ${s.raw.clutch ? '' : `HOLD ${keyLabel('clutch')}, `}TAP ${keyLabel(advice.dir === 'down' ? 'shiftDown' : 'shiftUp')}${advice.taps > 1 ? ` ×${advice.taps}` : ''}`
        : '', // speed and gear are on the speedometer
    );
    this.speedo.update(s);
    if (advice) wanted = [...wanted, 'clutch', 'stick'];
    set(this.hint, this.prompt(s));

    // Key boxes light while held; the late player's box goes red after a Miss.
    const lastMiss = [...s.ratings].reverse().find((r) => r.rating === 'MISS' && now - r.t < POP_MS + 300);
    const held: Record<Role, boolean> = {
      steer: s.raw.steerLeft || s.raw.steerRight,
      gas: s.raw.gas || s.raw.brake,
      stick: s.raw.shiftUp || s.raw.shiftDown,
      clutch: s.raw.clutch,
    };
    if (s.mode === 'demo') {
      // The bot taps the stick for a single 16 ms tick; keep each ghost press lit long enough to see.
      for (const { role } of ROLES) {
        if (held[role]) this.heldAt.set(role, now);
        else if (now - (this.heldAt.get(role) ?? -Infinity) < GHOST_MIN_MS) held[role] = true;
      }
    }
    for (const { role, label } of ROLES) {
      const box = this.boxes.get(role)!;
      const missed = lastMiss?.late === role;
      box.classList.toggle('held', held[role]);
      box.classList.toggle('miss', missed);
      box.classList.toggle('want', wanted.includes(role) && !held[role]);
      // not 'cue': that class is the cue bar's own (position: absolute) and knocked the box out of the row
      box.classList.toggle('cueing', this.cue.role === role);
      set(this.boxNames.get(role)!, missed ? `${label} ✕` : label);
    }

    this.cue.update(s, now, (role) => this.boxInHud(role));
    for (const r of s.ratings) if (!this.shownPops.has(r.id) && now - r.t < POP_MS) this.pop(r);

    this.debug.style.display = this.showDebug ? '' : 'none';
    if (this.showDebug) {
      const lines = [
        `fps ${fps.toFixed(0)}  d ${d.toFixed(2)}  delay ${inputDelayMs(d).toFixed(0)} ms`,
        `z ${car.z.toFixed(0)} m  x ${car.x.toFixed(2)}  steer ${car.steer.toFixed(2)}  wheels off ${car.wheelsOff}`,
        `gear ${car.gear}  ${car.speed.toFixed(1)} km/h  engine ${car.engineOn ? 'on' : 'OFF'}  connected ${car.connected}`,
        `pending ${s.pending.length}  corner ${s.corner ? 'open' : '-'}  next marker ${s.route.markers[s.nextMarker]?.z.toFixed(0) ?? '-'}`,
        '',
        ...s.ratings.slice(-8).reverse().map((r) => `${r.kind.padEnd(8)} ${r.rating.padEnd(7)} late ${r.late.padEnd(6)} ${r.gapMs === null ? '   -  ' : `${r.gapMs.toFixed(0).padStart(4)} ms`}  ${r.note}`),
      ];
      set(this.debug, lines.join('\n'));
    }
  }

  /** What the team should do right now, with the actual keys. */
  private prompt(s: GameState): string {
    const car = s.car;
    const k = keyLabel;
    if (s.repair) return '';
    const stopped = !car.engineOn || (!car.connected && car.speed < 5);
    // Pulling away only works in 1st, so say that before anything about the gas.
    if (stopped && car.gear > 1) {
      return `${car.engineOn ? 'STOPPED' : 'STALLED'} IN ${ord(car.gear)}: HOLD ${k('clutch')} + TAP ${k('shiftDown')}${car.gear > 2 ? ` ×${car.gear - 1}` : ''} TO GET TO 1ST`;
    }
    if (!car.engineOn) return `STALLED: HOLD ${k('clutch')} (CLUTCH) TO RESTART`;
    if (!car.connected && car.speed < 5) {
      return s.raw.clutch ? `NOW: RELEASE ${k('clutch')} + HOLD ${k('gas')} TOGETHER` : `PULL AWAY: HOLD ${k('clutch')}, THEN RELEASE IT + HOLD ${k('gas')}`;
    }
    const hazard = hazardAhead(s);
    if (hazard) {
      const name = HAZARD_NAME[this.scenery][hazard.kind];
      const dir = hazard.x < 0 ? 'steerRight' : 'steerLeft';
      const metres = Math.round(hazard.z - car.z);
      if (hazard.kind === 'car') return `⚠ ${name} ${metres} M: BRAKE ${k('brake')} OR PASS ${k(dir)}`;
      return `⚠ ${name} ${metres} M: STEER ${dir === 'steerRight' ? 'RIGHT' : 'LEFT'} ${k(dir)}`;
    }
    if (s.corner) {
      const dir = s.route.markers[s.corner.marker].dir;
      return `BEND ${dir < 0 ? 'LEFT' : 'RIGHT'}! BRAKE ${k('brake')} + STEER ${k(dir < 0 ? 'steerLeft' : 'steerRight')} TOGETHER`;
    }
    return ''; // gear changes are shown in the gear panel under the key boxes
  }

  /**
   * What lost you points, newest first, under the clock: each Miss (sync) and each hit (car),
   * so players can see their mistakes as they happen. Lines fade out after LOSS_SHOW_MS.
   */
  private updateLosses(s: GameState, now: number): void {
    const recent = s.losses.filter((l) => now - l.t < LOSS_SHOW_MS).slice(-LOSS_LINES).reverse();
    const html = recent
      .map((l) => {
        const age = now - l.t;
        const fade = age > LOSS_SHOW_MS - LOSS_FADE_MS ? (LOSS_SHOW_MS - age) / LOSS_FADE_MS : 1;
        const what = l.what === 'sync' ? 'SYNC' : 'CAR';
        const streak = l.streakLost > 1 ? ` · streak ×${multiplier(l.streakLost).toFixed(1).replace('.0', '')} lost` : '';
        const amount = l.amount > 0 ? `−${l.amount} ${what}` : what;
        return `<div class="loss loss-${l.what}" style="opacity:${fade.toFixed(2)}"><b>${amount}</b> ${l.cause}${l.note ? ` · ${l.note}` : ''}${streak}</div>`;
      })
      .join('');
    if (html !== this.lossHtml) this.lossList.innerHTML = this.lossHtml = html;
  }

  /** Breakdown panel: GO prompt, progress dots, who has pressed. */
  private updateRepair(s: GameState, now: number): void {
    const r = s.repair;
    this.repair.style.display = r ? '' : 'none';
    if (!r) return;
    const go = now >= r.promptAt;
    const dots = Array.from({ length: CONFIG.repairNeeded }, (_, i) => (i < r.good ? '●' : '○')).join(' ');
    const keys = (Object.entries(REPAIR_KEYS) as [Role, Parameters<typeof keyLabel>[0]][])
      .map(([role, a]) => `<kbd class="${r.presses[role] !== undefined ? 'on' : ''}">${keyLabel(a)}</kbd>`)
      .join(' ');
    const html = `
      <div class="tut-step">BREAKDOWN · REPAIR ${dots}</div>
      <div class="tut-title ${go ? 'ok' : ''}">${go ? 'GO! PRESS NOW' : 'WAIT FOR GO…'}</div>
      <div class="tut-text">All four press their main key at the same moment, ${CONFIG.repairNeeded} times in a row. Too early is a miss. The clock is still running.</div>
      <div class="tut-keys">${keys}</div>`;
    if (html !== this.repairHtml) this.repair.innerHTML = this.repairHtml = html;
  }

  /** A key box's position in HUD pixels (the stage is scaled to fit the window). */
  private boxInHud(role: Role): { left: number; top: number; width: number } {
    const rootBox = this.root.getBoundingClientRect();
    const kb = this.boxes.get(role)!.getBoundingClientRect();
    const scale = rootBox.width / 1280 || 1;
    return { left: (kb.left - rootBox.left) / scale, top: (kb.top - rootBox.top) / scale, width: kb.width / scale };
  }

  private pop(r: RatingEvent): void {
    this.shownPops.add(r.id);
    const box = this.boxes.get(r.late)!;
    const p = el('div', `pop pop-${r.rating.toLowerCase()}`, this.pops);
    p.innerHTML =
      '<svg viewBox="0 0 200 120" aria-hidden="true"><polygon points="100,2 118,34 160,10 146,48 198,52 152,72 182,112 128,90 108,118 90,90 40,114 56,76 2,66 48,48 26,12 78,32"/></svg>';
    el('div', 'pop-word', p, `${r.rating}!`);
    if (r.note) el('div', 'pop-note', p, r.note);
    // Beside the late player's box, never over the road.
    const rootBox = this.root.getBoundingClientRect();
    const kb = box.getBoundingClientRect();
    const scale = rootBox.width / 1280;
    // Clamped inside the 1280 px stage: the key boxes sit at the right edge.
    p.style.left = `${Math.min(1280 - 228, Math.max(8, (kb.left - rootBox.left) / scale + kb.width / scale / 2 - 110))}px`;
    p.style.top = `${(kb.top - rootBox.top) / scale - 150}px`;
    window.setTimeout(() => p.remove(), POP_MS);
  }

  reset(): void {
    this.shownPops.clear();
    this.pops.replaceChildren();
  }
}

/** Nearest unhit obstacle in the car's path within the warning distance. */
export function hazardAhead(s: GameState): Obstacle | null {
  const car = s.car;
  let best: Obstacle | null = null;
  for (const o of s.route.obstacles) {
    const ahead = o.z - car.z;
    if (o.hit || ahead < 0 || ahead > CONFIG.hazardWarnM) continue;
    if (Math.abs(o.x - car.x) > CONFIG.carHalfWidth + o.w / 2 + 0.3) continue;
    if (!best || o.z < best.z) best = o;
  }
  return best;
}

const ord = (n: number) => `${n}${n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH'}`;

/** Which way the stick should go right now, and how many taps. Null when the gear is fine. */
export function gearAdvice(s: GameState): { dir: 'up' | 'down'; target: number; taps: number } | null {
  const car = s.car;
  const stopped = !car.engineOn || (!car.connected && car.speed < 5);
  if (stopped) return car.gear > 1 ? { dir: 'down', target: 1, taps: car.gear - 1 } : null;
  const [lo, hi] = CONFIG.gearBands[car.gear - 1];
  if (car.gear > 1 && car.speed < lo + 2) {
    // Highest gear whose band the current speed is comfortably inside.
    let target = 1;
    for (let g = car.gear - 1; g >= 1; g--) if (car.speed >= CONFIG.gearBands[g - 1][0] + 2 || g === 1) { target = g; break; }
    return { dir: 'down', target, taps: car.gear - target };
  }
  if (car.gear < 4 && s.raw.gas && car.speed >= hi - 2) return { dir: 'up', target: car.gear + 1, taps: 1 };
  return null;
}
