// Echo Show link: the game is the "laptop" role of public/relay-test.html, ported as is.
// Same ntfy.sh topic, same JSON-in-"message" format, same ping -> pong. On top of that it sends
// {type:'drunk', d} so public/radio.html can distort its music as the driver gets drunker.

import { CONFIG } from '../sim/config';

export const DEFAULT_TOPIC = 'camhack-driving-k7q2m9x4p1';

/** The value to send now, or null to send nothing (unchanged, or too soon after the last send). */
export function nextDrunkSend(lastSent: number | null, lastAt: number, d: number, now: number): number | null {
  const q = Math.round(d / CONFIG.echo.dStep) * CONFIG.echo.dStep;
  const v = Math.round(q * 100) / 100; // strip float noise so 0.30000000000000004 compares equal
  if (v === lastSent || now - lastAt < CONFIG.echo.minGapMs) return null;
  return v;
}

/** Connects to the topic. Returns publishDrunk, to call every frame. */
export interface Relay {
  publishDrunk: (d: number, now: number) => void; // call every frame; throttled
  publishScenery: (scenery: string) => void; // call when the built world changes scenery
  publishRain: (on: boolean) => void; // call when rain/thunder sound is turned on or off
}

export interface RelayHandlers {
  scenery: (scenery: string) => void; // Show picked a scenery
  home: () => void; // HOME button
  ambience: () => void; // RAIN button: toggle rain/thunder sound
  hello: () => void; // the Show (re)connected: send it the current scenery and rain state again
}

export function startRelay(topic: string, on: RelayHandlers): Relay {
  const ntfy = 'https://ntfy.sh/' + encodeURIComponent(topic);

  // ntfy wraps the JSON as a string in "message", which is why the receiver parses it twice.
  const send = (obj: object) =>
    fetch(ntfy, { method: 'POST', body: JSON.stringify(obj) }).catch((err) => console.warn('[echo] send failed', err));

  // EventSource reconnects by itself after a dropout. Keepalives and "open" are ignored.
  const es = new EventSource(ntfy + '/sse');
  es.onopen = () => console.info(`[echo] connected to ${topic} as laptop`);
  es.onerror = () => console.warn('[echo] connection lost, retrying…');
  es.onmessage = (e) => {
    const outer = JSON.parse(e.data);
    if (outer.event !== 'message') return;
    let msg;
    try { msg = JSON.parse(outer.message); } catch { return; } // not ours
    if (msg.type === 'choice' && typeof msg.scenery === 'string') on.scenery(msg.scenery);
    else if (msg.type === 'home') on.home();
    else if (msg.type === 'ambience') on.ambience();
    else if (msg.type === 'hello') on.hello();
    else if (msg.type === 'ping') void send({ type: 'pong', id: msg.id });
  };

  let lastSent: number | null = null;
  let lastAt = -Infinity;
  return {
    publishDrunk(d, now) {
      const v = nextDrunkSend(lastSent, lastAt, d, now);
      if (v === null) return;
      lastSent = v;
      lastAt = now;
      void send({ type: 'drunk', d: v });
    },
    publishScenery: (scenery) => void send({ type: 'scenery', scenery }),
    publishRain: (rainOn) => void send({ type: 'rain', on: rainOn }),
  };
}
