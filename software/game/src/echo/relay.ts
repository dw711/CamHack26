// Echo Show link: the game is the "laptop" role, public/radio.html the "Echo Show" role. Same message
// shapes as relay-test.html (choice, ping -> pong), plus drunk / scenery / rain / hello / home / ambience.
// Transport: a free public MQTT broker over secure WebSockets. It replaced ntfy.sh, whose free tier caps
// each internet address at 250 messages per 12 h, which a demo day used up.

import mqtt from 'mqtt';
import { CONFIG } from '../sim/config';

export const DEFAULT_TOPIC = 'camhack-driving-k7q2m9x4p1';
// shortcut: public broker, anyone who knows the topic can read or send; use a random ?topic= for the demo.
export const DEFAULT_BROKER = 'wss://broker.emqx.io:8084/mqtt';
/** MQTT topic for a ?topic= value; radio.html builds the same string. */
export const channelFor = (topic: string) => 'bac-to-the-future/' + topic;

/** The value to send now, or null to send nothing (unchanged, or too soon after the last send). */
export function nextDrunkSend(lastSent: number | null, lastAt: number, d: number, now: number): number | null {
  const q = Math.round(d / CONFIG.echo.dStep) * CONFIG.echo.dStep;
  const v = Math.round(q * 100) / 100; // strip float noise so 0.30000000000000004 compares equal
  if (v === lastSent || now - lastAt < CONFIG.echo.minGapMs) return null;
  return v;
}

export interface Relay {
  publishDrunk: (d: number, now: number) => void; // call every frame; throttled
  publishScenery: (scenery: string) => void; // call when the built world changes scenery
  publishRain: (on: boolean) => void; // call when rain/thunder sound is turned on or off
  isConnected: () => boolean; // for the title's boot lines
}

export interface RelayHandlers {
  scenery: (scenery: string) => void; // Show picked a scenery
  home: () => void; // HOME button
  ambience: () => void; // RAIN button: toggle rain/thunder sound
  hello: () => void; // the Show (re)connected: send it the current scenery and rain state again
}

export function startRelay(topic: string, on: RelayHandlers, broker = DEFAULT_BROKER): Relay {
  const channel = channelFor(topic);
  const client = mqtt.connect(broker, {
    clientId: 'oos-laptop-' + Math.random().toString(36).slice(2, 10),
    reconnectPeriod: 2000, // retry every 2 s after a dropout
    connectTimeout: 8000,
  });
  // Published while offline? mqtt.js queues it and sends on reconnect.
  const send = (obj: object) => client.publish(channel, JSON.stringify(obj));

  client.on('connect', () => {
    client.subscribe(channel);
    console.info(`[echo] connected to ${broker} ${channel} as laptop`);
    on.hello(); // resend scenery and rain in case the Show missed them while we were away
  });
  client.on('reconnect', () => console.warn('[echo] connection lost, retrying…'));
  client.on('error', (err) => console.warn('[echo] error', err.message));
  client.on('message', (_t, payload) => {
    let msg;
    try { msg = JSON.parse(payload.toString()); } catch { return; } // not ours
    // Our own drunk/scenery/rain messages echo back too; nothing below matches them.
    if (msg.type === 'choice' && typeof msg.scenery === 'string') on.scenery(msg.scenery);
    else if (msg.type === 'home') on.home();
    else if (msg.type === 'ambience') on.ambience();
    else if (msg.type === 'hello') on.hello();
    else if (msg.type === 'ping') send({ type: 'pong', id: msg.id });
  });

  let lastSent: number | null = null;
  let lastAt = -Infinity;
  return {
    publishDrunk(d, now) {
      const v = nextDrunkSend(lastSent, lastAt, d, now);
      if (v === null) return;
      lastSent = v;
      lastAt = now;
      send({ type: 'drunk', d: v });
    },
    publishScenery: (scenery) => void send({ type: 'scenery', scenery }),
    publishRain: (rainOn) => void send({ type: 'rain', on: rainOn }),
    isConnected: () => client.connected,
  };
}
