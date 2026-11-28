// Timing cue: a rhythm-game bar that shows the sync window as it runs out.
//
// Once one half of a sync pair has happened (clutch down for a gear change, clutch up or
// gas down for a pull-away, brake or steer into a bend), a bar appears above the key box of
// the player who has to answer. It is split into the PERFECT / GREAT / GOOD thirds of the
// window plus a red "too late" stretch, and a marker sweeps across it in real time, so
// players can SEE how much time is left instead of guessing. Reads state only.

import { keyLabel } from '../input/keyboard';
import { CONFIG } from '../sim/config';
import { windowScale } from '../sim/modes';
import type { Action, GameState, Role } from '../sim/state';

const LATE_SHARE = 0.33; // the red "too late" stretch, as a share of the window, drawn after it
const BAR_W = 200; // px

export interface Cue {
  startedAt: number; // ms, real key time of the first half of the pair
  windowMs: number;
  role: Role; // who must answer (the bar sits above their key box)
  label: string; // e.g. "TAP E"
}

/** The sync window that is running right now, if any. */
export function activeCue(s: GameState): Cue | null {
  const car = s.car;
  const k = (a: Action) => keyLabel(a);
  const scale = windowScale(s);
  const stopped = !car.connected && car.speed < CONFIG.movingThreshold;
  // Pull-away, clutch first: the gas must follow.
  if (s.pullAwayClutchUpAt !== null) {
    return { startedAt: s.pullAwayClutchUpAt, windowMs: CONFIG.pullAwayWindowMs * scale, role: 'gas', label: `HOLD ${k('gas')}` };
  }
  // Pull-away, gas first (clutch still in): the clutch must come up.
  if (stopped && car.engineOn && s.raw.clutch && s.raw.gas && s.rawDownAt.gas !== null && car.gear === 1) {
    return { startedAt: s.rawDownAt.gas, windowMs: CONFIG.pullAwayWindowMs * scale, role: 'clutch', label: `RELEASE ${k('clutch')}` };
  }
  // Gear change: clutch is down and the stick hasn't moved yet.
  if (!stopped && s.raw.clutch && !s.shiftRatedThisClutch && s.rawDownAt.clutch !== null) {
    return { startedAt: s.rawDownAt.clutch, windowMs: CONFIG.gearWindowMs * scale, role: 'stick', label: `TAP ${k('shiftUp')} / ${k('shiftDown')}` };
  }
  // Bend: one of brake and steer has gone; the other must follow.
  const c = s.corner;
  if (c && (c.brakeAt === null) !== (c.steerAt === null)) {
    const dir = s.route.markers[c.marker].dir;
    const steer = k(dir < 0 ? 'steerLeft' : 'steerRight');
    return c.brakeAt !== null
      ? { startedAt: c.brakeAt, windowMs: CONFIG.cornerWindowMs * scale, role: 'steer', label: `STEER ${steer}` }
      : { startedAt: c.steerAt!, windowMs: CONFIG.cornerWindowMs * scale, role: 'gas', label: `BRAKE ${k('brake')}` };
  }
  return null;
}

export class CueBar {
  private root: HTMLDivElement;
  private label: HTMLDivElement;
  private marker: HTMLDivElement;
  private shownKey = '';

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

  /** boxOf: where the answering player's key box is, in HUD pixels (left edge, top, width). */
  update(s: GameState, now: number, boxOf: (role: Role) => { left: number; top: number; width: number }): void {
    const cue = activeCue(s);
    const elapsed = cue ? now - cue.startedAt : 0;
    // Hide once it's well past the late stretch: the sim will have rated it a Miss by then.
    if (!cue || elapsed < 0 || elapsed > cue.windowMs * (1 + LATE_SHARE)) {
      this.root.style.display = 'none';
      this.shownKey = '';
      return;
    }
    const key = `${cue.role}:${cue.startedAt}`;
    if (key !== this.shownKey) {
      this.shownKey = key;
      this.label.textContent = cue.label;
      const b = boxOf(cue.role);
      this.root.style.left = `${b.left + b.width / 2 - BAR_W / 2}px`;
      this.root.style.top = `${b.top - 58}px`;
    }
    this.root.style.display = '';
    const at = Math.min(1, elapsed / (cue.windowMs * (1 + LATE_SHARE)));
    this.marker.style.left = `${(at * 100).toFixed(1)}%`;
    this.root.classList.toggle('over', elapsed > cue.windowMs);
  }
}
