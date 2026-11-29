// Timing cue: a rhythm-game bar for each sync action, shown BEFORE, DURING and just AFTER it.
//
// The windows are short (a gear change is 300 ms), so a bar that only appears once the first
// key goes down is gone before anyone can read it. Instead the bar has three states:
//  - ready:  an action is coming up (top of a gear, engine labouring, stopped with the clutch in,
//            a bend ahead). The bar sits dimmed above the player who will have to answer, with
//            what to do ("NEXT: HOLD SPACE, THEN TAP E"), so they are looking at it in time.
//  - live:   the first half has happened (clutch down, clutch up, brake or steer into the bend).
//            A marker sweeps across the PERFECT / GREAT / GOOD thirds and a red too-late stretch.
//  - result: for RESULT_MS after the rating, the marker freezes where they actually hit, with the
//            rating, so they can see how close they were.
// Reads state only.

import { keyLabel } from '../input/keyboard';
import { CONFIG } from '../sim/config';
import { windowScale } from '../sim/modes';
import type { Action, GameState, Rating, Role, SyncKind } from '../sim/state';

const LATE_SHARE = 0.33; // the red "too late" stretch, as a share of the window, drawn after it
const BAR_W = 200; // px
const RESULT_MS = 1000; // how long the frozen result marker stays after a rating

export interface Cue {
  state: 'ready' | 'live';
  kind: SyncKind; // which rating will come out of it
  startedAt: number | null; // ms, real key time of the first half (null while ready)
  windowMs: number;
  role: Role; // who must answer (the bar sits above their key box)
  label: string; // e.g. "TAP E"
}

/** The sync action that is running right now (live), or coming up (ready), if any. */
export function activeCue(s: GameState): Cue | null {
  const car = s.car;
  const k = (a: Action) => keyLabel(a);
  const scale = windowScale(s);
  const stopped = !car.connected && car.speed < CONFIG.movingThreshold;
  const gearMs = CONFIG.gearWindowMs * scale;
  const pullMs = CONFIG.pullAwayWindowMs * scale;
  const cornerMs = CONFIG.cornerWindowMs * scale;

  // --- live: the first half has happened, the window is running ---
  // Pull-away, clutch first: the gas must follow.
  if (s.pullAwayClutchUpAt !== null) {
    return { state: 'live', kind: 'pullaway', startedAt: s.pullAwayClutchUpAt, windowMs: pullMs, role: 'gas', label: `HOLD ${k('gas')}` };
  }
  // Pull-away, gas first (clutch still in): the clutch must come up.
  if (stopped && car.engineOn && car.gear === 1 && s.raw.clutch && s.raw.gas && s.rawDownAt.gas !== null) {
    return { state: 'live', kind: 'pullaway', startedAt: s.rawDownAt.gas, windowMs: pullMs, role: 'clutch', label: `LET GO OF ${k('clutch')}` };
  }
  // Gear change: clutch is down and the stick hasn't moved yet.
  if (!stopped && s.raw.clutch && !s.shiftRatedThisClutch && s.rawDownAt.clutch !== null) {
    return { state: 'live', kind: 'gear', startedAt: s.rawDownAt.clutch, windowMs: gearMs, role: 'stick', label: `TAP ${k('shiftUp')} / ${k('shiftDown')}` };
  }
  // Bend: one of brake and steer has gone; the other must follow.
  const c = s.corner;
  if (c && (c.brakeAt === null) !== (c.steerAt === null)) {
    const steer = k(s.route.markers[c.marker].dir < 0 ? 'steerLeft' : 'steerRight');
    return c.brakeAt !== null
      ? { state: 'live', kind: 'corner', startedAt: c.brakeAt, windowMs: cornerMs, role: 'steer', label: `STEER ${steer}` }
      : { state: 'live', kind: 'corner', startedAt: c.steerAt!, windowMs: cornerMs, role: 'gas', label: `BRAKE ${k('brake')}` };
  }

  // --- ready: something is coming up, so get the bar on screen early ---
  // Stopped in 1st with the clutch in: the pull-away is next.
  if (stopped && car.engineOn && car.gear === 1 && s.raw.clutch && !s.raw.gas) {
    return { state: 'ready', kind: 'pullaway', startedAt: null, windowMs: pullMs, role: 'gas', label: `NEXT: LET GO OF ${k('clutch')} + HOLD ${k('gas')}` };
  }
  // A bend is coming (or its marker has just passed with nothing pressed yet).
  const next = s.route.markers[s.nextMarker];
  const bend = c ? s.route.markers[c.marker] : next && next.z - car.z < CONFIG.cueAheadM && next.z > car.z ? next : null;
  if (bend && !stopped) {
    const steer = k(bend.dir < 0 ? 'steerLeft' : 'steerRight');
    return { state: 'ready', kind: 'corner', startedAt: null, windowMs: cornerMs, role: 'steer', label: `BEND ${bend.dir < 0 ? 'LEFT' : 'RIGHT'}: ${k('brake')} + ${steer} TOGETHER` };
  }
  // Gear changes the speed calls for.
  if (car.engineOn && car.connected && !s.raw.clutch) {
    const [lo, hi] = CONFIG.gearBands[car.gear - 1];
    if (car.gear < 4 && car.speed >= hi - CONFIG.shiftZoneKmh) {
      return { state: 'ready', kind: 'gear', startedAt: null, windowMs: gearMs, role: 'stick', label: `NEXT: HOLD ${k('clutch')}, THEN TAP ${k('shiftUp')}` };
    }
    if (car.gear > 1 && car.speed < lo) {
      return { state: 'ready', kind: 'gear', startedAt: null, windowMs: gearMs, role: 'stick', label: `NEXT: HOLD ${k('clutch')}, THEN TAP ${k('shiftDown')}` };
    }
  }
  return null;
}

export class CueBar {
  private root: HTMLDivElement;
  private label: HTMLDivElement;
  private marker: HTMLDivElement;
  private placedFor = '';
  /** The player whose box the cue bar is over right now, if any. */
  get role(): string {
    return this.placedFor;
  }
  // The last live cue, so its result can be shown where it was after the rating lands.
  private lastLive: (Cue & { startedAt: number }) | null = null;
  private result: { rating: Rating; at: number; pos: number; role: Role; until: number } | null = null;
  private seenRatingId = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'cue';
    this.root.style.width = `${BAR_W}px`;
    this.label = document.createElement('div');
    this.label.className = 'cue-label';
    const bar = document.createElement('div');
    bar.className = 'cue-bar';
    // Thirds of the window, then the late stretch, as shares of the whole bar.
    const total = 1 + LATE_SHARE;
    for (const [cls, share] of [['perfect', 1 / 3], ['great', 1 / 3], ['good', 1 / 3], ['late', LATE_SHARE]] as const) {
      const z = document.createElement('div');
      z.className = `cue-zone cue-${cls}`;
      z.style.width = `${(share / total) * 100}%`;
      bar.appendChild(z);
    }
    this.marker = document.createElement('div');
    this.marker.className = 'cue-marker';
    bar.appendChild(this.marker);
    this.root.append(this.label, bar);
    this.root.style.display = 'none';
    parent.appendChild(this.root);
  }

  /** boxOf: where a player's key box is, in HUD pixels (left edge, top, width). */
  update(s: GameState, now: number, boxOf: (role: Role) => { left: number; top: number; width: number }): void {
    const total = 1 + LATE_SHARE;
    // A rating from the live cue we were showing: freeze the marker where they hit.
    const newest = s.ratings[s.ratings.length - 1];
    if (newest && newest.id > this.seenRatingId) {
      this.seenRatingId = newest.id;
      const live = this.lastLive;
      if (live && newest.kind === live.kind && newest.t >= live.startedAt) {
        const gap = newest.gapMs ?? live.windowMs * total; // a Miss with no gap: pin it at the end
        this.result = { rating: newest.rating, at: now, pos: Math.min(1, Math.abs(gap) / (live.windowMs * total)), role: live.role, until: now + RESULT_MS };
      }
      this.lastLive = null;
    }
    if (this.result && now >= this.result.until) this.result = null;

    const cue = activeCue(s);
    if (cue?.state === 'live') {
      this.lastLive = cue as Cue & { startedAt: number };
      this.result = null; // a new window takes over
    }

    if (this.result) return this.show(boxOf, this.result.role, `${this.result.rating}!`, this.result.pos, `result r-${this.result.rating.toLowerCase()}`);
    if (!cue) return this.hide();
    if (cue.state === 'ready') return this.show(boxOf, cue.role, cue.label, 0, 'ready');
    const elapsed = now - cue.startedAt!;
    // Past the late stretch the sim will have rated it a Miss; the result takes over then.
    if (elapsed < 0 || elapsed > cue.windowMs * total) return this.hide();
    this.show(boxOf, cue.role, cue.label, elapsed / (cue.windowMs * total), elapsed > cue.windowMs ? 'live over' : 'live');
  }

  private show(boxOf: (role: Role) => { left: number; top: number; width: number }, role: Role, label: string, pos: number, cls: string): void {
    if (this.placedFor !== role) {
      this.placedFor = role;
      const b = boxOf(role);
      this.root.style.left = `${Math.min(1280 - BAR_W - 8, Math.max(8, b.left + b.width / 2 - BAR_W / 2))}px`; // stays on screen over the right-most box
      this.root.style.top = `${b.top - 58}px`;
    }
    if (this.label.textContent !== label) this.label.textContent = label;
    this.root.className = `cue ${cls}`;
    this.marker.style.left = `${(pos * 100).toFixed(1)}%`;
    this.root.style.display = '';
  }

  private hide(): void {
    this.root.style.display = 'none';
    this.placedFor = '';
  }
}
