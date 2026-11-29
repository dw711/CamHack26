// Easy gas hold, for hardware that sends single W taps instead of holding W down.
//
// The players' real key events are rewritten before the sim sees them:
//   - A W press turns the gas on (if it isn't already) and keeps it on for CONFIG.easy.gasHoldMs.
//     Each press restarts that timer. Holding W keeps the gas on for as long as it's held.
//   - An S press turns the gas off at once; it needs a fresh W press to come back.
//   - The timer can't run out while the clutch is held. If it would have, it restarts when the
//     clutch comes up, so the gas carries through a gear change without another press.
// Everything downstream (ratings, the drunk delay, the HUD key boxes) just sees a held gas key.

import { CONFIG } from './config';
import type { GameState, InputEvent } from './state';

/** Is the gas hold active for this run? (Easy only, never for the demo bot.) */
export function gasHoldActive(s: GameState): boolean {
  return s.difficulty === 'easy' && s.mode !== 'demo' && CONFIG.easy.gasHoldMs > 0;
}

/**
 * Rewrites one tick's real key events (time order) into the events the sim should see.
 * now: the end of this tick; a hold that ran out before it lets go of the gas at its exact time.
 */
export function applyGasHold(s: GameState, events: InputEvent[], now: number): InputEvent[] {
  const g = s.gasHold;
  const holdMs = CONFIG.easy.gasHoldMs;
  const out: InputEvent[] = [];
  const gasUp = (t: number) => {
    out.push({ action: 'gas', down: false, t });
    g.on = false;
  };
  // Let go of the gas if the hold ran out by time t (and nothing is keeping it on).
  const expire = (t: number) => {
    if (g.on && !g.wHeld && !g.clutchHeld && g.until <= t) gasUp(Math.max(g.until, out.length ? out[out.length - 1].t : -Infinity));
  };

  for (const ev of events) {
    expire(ev.t);
    if (ev.action === 'gas') {
      g.wHeld = ev.down;
      if (ev.down) {
        g.until = ev.t + holdMs;
        // Already on: lift and press again at once, so pull-away timing counts from this latest press.
        if (g.on) out.push({ action: 'gas', down: false, t: ev.t });
        out.push(ev);
        g.on = true;
      } else if (g.on && g.until <= ev.t && !g.clutchHeld) gasUp(ev.t); // held past the timer: release is a release
      continue; // otherwise a W release is ignored: the hold keeps the gas on
    }
    if (ev.action === 'brake' && ev.down && g.on) {
      gasUp(ev.t);
      g.until = -1e9;
    }
    if (ev.action === 'clutch') {
      g.clutchHeld = ev.down;
      if (!ev.down && g.on && g.until < ev.t + holdMs) g.until = ev.t + holdMs; // carry the gas through the shift
    }
    out.push(ev);
  }
  expire(now);
  return out;
}
