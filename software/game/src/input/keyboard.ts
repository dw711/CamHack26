import keymap from './keymap.json';
import type { Action, InputEvent } from '../sim/state';

export type DebugKey = keyof typeof keymap.debug;

/** Display label for an action's first key, from keymap.json (KeyA -> A, Space -> SPACE). */
export function keyLabel(action: Action): string {
  const code = keymap.actions[action][0];
  return code.replace(/^Key|^Digit/, '').replace(/^Arrow/, '').toUpperCase();
}

const actionOf = new Map<string, Action>();
for (const [action, codes] of Object.entries(keymap.actions)) for (const c of codes) actionOf.set(c, action as Action);
const debugOf = new Map<string, DebugKey>();
for (const [key, codes] of Object.entries(keymap.debug)) for (const c of codes) debugOf.set(c, key as DebugKey);

/** Timestamps every game keydown/keyup (performance.now()) and queues it for the sim. */
export class Keyboard {
  private queue: InputEvent[] = [];
  private held = new Set<string>();

  constructor(onDebug: (key: DebugKey) => void) {
    window.addEventListener('keydown', (e) => {
      const action = actionOf.get(e.code);
      const dbg = debugOf.get(e.code);
      if (action || dbg) e.preventDefault(); // Space must not scroll, F1 must not open help
      if (e.repeat) return;
      if (action && !this.held.has(e.code)) {
        this.held.add(e.code);
        this.queue.push({ action, down: true, t: e.timeStamp || performance.now() });
      } else if (dbg) onDebug(dbg);
    });
    window.addEventListener('keyup', (e) => {
      const action = actionOf.get(e.code);
      if (!action || !this.held.has(e.code)) return;
      this.held.delete(e.code);
      this.queue.push({ action, down: false, t: e.timeStamp || performance.now() });
    });
    // Losing focus would leave keys stuck down.
    window.addEventListener('blur', () => this.releaseAll());
  }

  /** Is any key for this action held right now (for the calibration screen)? */
  isHeld(action: Action): boolean {
    for (const code of this.held) if (actionOf.get(code) === action) return true;
    return false;
  }

  releaseAll(): void {
    const t = performance.now();
    for (const code of this.held) this.queue.push({ action: actionOf.get(code)!, down: false, t });
    this.held.clear();
  }

  /** Events with t <= upTo, in time order. Later events stay for the next tick. */
  drain(upTo: number): InputEvent[] {
    const out: InputEvent[] = [];
    const rest: InputEvent[] = [];
    for (const ev of this.queue) (ev.t <= upTo ? out : rest).push(ev);
    this.queue = rest;
    return out.sort((a, b) => a.t - b.t);
  }

  clear(): void {
    this.queue = [];
  }
}
