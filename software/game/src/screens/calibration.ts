// Calibration check (spec, screens 2): each player presses their key and sees it light up.
// Starts the run by itself once all four have pressed; Enter skips.

import { keyLabel, type Keyboard } from '../input/keyboard';
import type { Action, Role } from '../sim/state';

const ROWS: { role: Role; name: string; actions: Action[] }[] = [
  { role: 'steer', name: 'STEER', actions: ['steerLeft', 'steerRight'] },
  { role: 'gas', name: 'GAS / BRAKE', actions: ['gas', 'brake'] },
  { role: 'stick', name: 'STICK', actions: ['shiftUp', 'shiftDown'] },
  { role: 'clutch', name: 'CLUTCH', actions: ['clutch'] },
];
const AUTO_START_MS = 1200;

export class Calibration {
  private el: HTMLDivElement;
  private cells = new Map<Role, HTMLDivElement>();
  private seen = new Set<Role>();
  private allAt: number | null = null;
  private status: HTMLParagraphElement;

  constructor(stage: HTMLElement, private keyboard: Keyboard) {
    this.el = document.createElement('div');
    this.el.className = 'screen calibrate';
    const h = document.createElement('h2');
    h.textContent = 'KEY CHECK';
    const sub = document.createElement('p');
    sub.className = 'sub';
    sub.textContent = 'Each player presses their key. Muscle sensors: clench now and watch your box light up.';
    const grid = document.createElement('div');
    grid.className = 'cal-grid';
    for (const r of ROWS) {
      const cell = document.createElement('div');
      cell.className = 'cal-cell';
      const name = document.createElement('div');
      name.className = 'cal-name';
      name.textContent = r.name;
      const keys = document.createElement('div');
      keys.className = 'cal-keys';
      for (const a of r.actions) {
        const k = document.createElement('kbd');
        k.textContent = keyLabel(a);
        keys.appendChild(k);
      }
      const state = document.createElement('div');
      state.className = 'cal-state';
      state.textContent = 'PRESS';
      cell.append(name, keys, state);
      grid.appendChild(cell);
      this.cells.set(r.role, cell);
    }
    this.status = document.createElement('p');
    this.status.className = 'again';
    this.el.append(h, sub, grid, this.status);
    stage.appendChild(this.el);
  }

  reset(): void {
    this.seen.clear();
    this.allAt = null;
  }

  /** Returns true when it is time to start the run. */
  update(visible: boolean, now: number): boolean {
    this.el.style.display = visible ? 'flex' : 'none';
    if (!visible) return false;
    for (const r of ROWS) {
      const held = r.actions.some((a) => this.keyboard.isHeld(a));
      if (held) this.seen.add(r.role);
      const cell = this.cells.get(r.role)!;
      cell.classList.toggle('held', held);
      cell.classList.toggle('ok', this.seen.has(r.role));
      const state = cell.querySelector('.cal-state')!;
      const text = held ? 'ON' : this.seen.has(r.role) ? '✓ OK' : 'PRESS';
      if (state.textContent !== text) state.textContent = text;
    }
    const all = this.seen.size === ROWS.length;
    if (all && this.allAt === null) this.allAt = now;
    const text = all ? 'ALL SET: STARTING…' : 'ENTER TO SKIP';
    if (this.status.textContent !== text) this.status.textContent = text;
    return this.allAt !== null && now - this.allAt > AUTO_START_MS;
  }
}
