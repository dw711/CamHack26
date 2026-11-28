// Tutorial: a scripted pull-away and first gear change, then steer and brake.
// Reads the state only; each step advances when the players have actually done it.

import { keyLabel } from '../input/keyboard';
import type { Action, GameState, Role } from '../sim/state';

interface Step {
  title: string;
  text: string;
  keys: Action[];
  roles: Role[];
  done: (s: GameState) => boolean;
  /** Optional nudge shown under the step when the players are doing it wrong. */
  warn?: (s: GameState) => string | null;
}

const STEPS: Step[] = [
  {
    title: 'CLUTCH IN',
    text: 'The clutch player holds the clutch down. Keep holding.',
    keys: ['clutch'],
    roles: ['clutch'],
    done: (s) => s.raw.clutch && s.car.engineOn,
  },
  {
    title: 'PULL AWAY TOGETHER',
    text: 'Gas player: press gas and <b>KEEP HOLDING IT</b>. Clutch player: let go at the same moment. Too far apart and you stall.',
    keys: ['clutch', 'gas'],
    roles: ['clutch', 'gas'],
    done: (s) => s.car.connected && s.car.speed > 3,
    warn: (s) => (s.raw.clutch && !s.raw.gas ? 'Gas player: get ready to <b>HOLD</b> gas as the clutch comes up.' : null),
  },
  {
    title: 'SPEED UP',
    text: 'Gas player: <b>KEEP HOLDING</b> gas until 25 km/h. Let go and the car only idles along. 1st gear tops out at 30.',
    keys: ['gas'],
    roles: ['gas'],
    done: (s) => s.car.speed >= 25,
    warn: (s) => (!s.raw.gas ? 'You let go of the gas! <b>HOLD</b> it down, don\'t tap it.' : null),
  },
  {
    title: 'CHANGE UP',
    text: 'Clutch in, then the stick player taps shift up, fast. Shift without the clutch and the gears grind.',
    keys: ['clutch', 'shiftUp'],
    roles: ['clutch', 'stick'],
    done: (s) => s.car.gear >= 2 && !s.raw.clutch,
  },
  {
    title: 'STEER',
    text: 'Steer player: hold left or right to stay in the left lane. When drunk the car drifts, so keep correcting.',
    keys: ['steerLeft', 'steerRight'],
    roles: ['steer'],
    done: (s) => s.raw.steerLeft || s.raw.steerRight,
  },
  {
    title: 'BRAKE INTO BENDS',
    text: 'At a bend the gas player brakes and the steer player turns at the same moment. Try the brake now.',
    keys: ['brake'],
    roles: ['gas'],
    done: (s) => s.raw.brake,
  },
];

const MIN_STEP_MS = 700; // long enough to read the "done" tick before moving on

export class Tutorial {
  private el: HTMLDivElement;
  private index = 0;
  private doneAt: number | null = null;
  finished = false;
  private last = '';

  constructor(stage: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'tutorial';
    stage.appendChild(this.el);
  }

  reset(): void {
    this.index = 0;
    this.doneAt = null;
    this.finished = false;
    this.el.replaceChildren();
    this.last = '';
  }

  /** Roles whose key boxes should pulse. */
  wanted(): Role[] {
    return this.finished ? [] : STEPS[this.index].roles;
  }

  update(s: GameState, now: number): void {
    const show = s.mode === 'tutorial' && s.phase === 'playing';
    this.el.style.display = show ? '' : 'none';
    if (!show) return;

    if (!this.finished) {
      const step = STEPS[this.index];
      if (this.doneAt === null && step.done(s)) this.doneAt = now;
      if (this.doneAt !== null && now - this.doneAt > MIN_STEP_MS) {
        this.doneAt = null;
        this.index += 1;
        this.finished = this.index >= STEPS.length;
      }
    }
    const html = this.html(s);
    if (html !== this.last) this.el.innerHTML = this.last = html;
  }

  private html(s: GameState): string {
    const key = (a: Action) => `<kbd>${keyLabel(a)}</kbd>`;
    if (this.finished) {
      return `
        <div class="tut-step">TUTORIAL COMPLETE</div>
        <div class="tut-title">YOU'RE READY</div>
        <div class="tut-text">Every shift, pull-away and bend is rated PERFECT, GREAT, GOOD or MISS.<br>Misses make the car drunker.</div>
        <div class="tut-keys">Press <kbd>ENTER</kbd> for Drive Home · <kbd>R</kbd> to practise again</div>`;
    }
    const step = STEPS[this.index];
    const ticked = this.doneAt !== null;
    const last = s.ratings[s.ratings.length - 1];
    const stalled = !s.car.engineOn;
    const nudge = !ticked && step.warn ? step.warn(s) : null;
    const extra = stalled
      ? `<div class="tut-warn">Stalled! Hold ${key('clutch')} to restart, then pull away again.</div>`
      : last && last.rating === 'MISS' && s.now - last.t < 2000
        ? `<div class="tut-warn">MISS: ${last.note}</div>`
        : nudge
          ? `<div class="tut-warn">${nudge}</div>`
          : '';
    return `
      <div class="tut-step">TUTORIAL · STEP ${this.index + 1} OF ${STEPS.length}</div>
      <div class="tut-title${ticked ? ' ok' : ''}">${ticked ? '✓ ' : ''}${step.title}</div>
      <div class="tut-text">${step.text}</div>
      <div class="tut-keys">${step.keys.map(key).join(' + ')}</div>
      ${extra}`;
  }
}
