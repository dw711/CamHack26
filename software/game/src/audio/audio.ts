// All sound is generated with WebAudio, no files (spec, "Software build"): rain loop, thunder,
// engine pitch from speed and gear, gear grind, crash thump, rating dings. Reads state only.

import { CONFIG } from '../sim/config';
import { drunkenness, effectLevels } from '../sim/drunk';
import type { GameState } from '../sim/state';
import type { RenderFx } from '../render/scene';

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private noise!: AudioBuffer;
  private rainGain!: GainNode;
  private engineGain!: GainNode;
  private engineA!: OscillatorNode;
  private engineB!: OscillatorNode;
  private engineFilter!: BiquadFilterNode;
  private lastRatingId = 0;
  private lastHitAt = -1e9;
  private lastHeadOnAt = -1e9;
  private lastThunderAt: number | null = null;
  muted = false;
  ambienceMuted = false; // T or the Echo's RAIN button: rain and thunder only

  /** Browsers only allow audio after a user gesture: call from a key handler. */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(ctx.destination);

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    // Rain: looped noise, band-limited to a soft wash.
    const rain = ctx.createBufferSource();
    rain.buffer = this.noise;
    rain.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 300;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2400;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(hp).connect(lp).connect(this.rainGain).connect(this.master);
    rain.start();

    // Engine: two detuned oscillators through a low-pass.
    // Soft hum, not a buzz: triangle + sine sub (few harmonics) through two gentle low-passes.
    this.engineA = ctx.createOscillator();
    this.engineA.type = 'triangle';
    this.engineB = ctx.createOscillator();
    this.engineB.type = 'sine';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 300;
    this.engineFilter.Q.value = 0.5;
    const soften = ctx.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 900;
    soften.Q.value = 0.5;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineA.connect(this.engineFilter);
    this.engineB.connect(this.engineFilter);
    this.engineFilter.connect(soften).connect(this.engineGain).connect(this.master);
    this.engineA.start();
    this.engineB.start();
  }

  toggleMute(): void {
    this.muted = !this.muted;
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.05);
  }

  toggleAmbience(): void {
    this.ambienceMuted = !this.ambienceMuted;
  }

  update(s: GameState, fx: RenderFx, now: number): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const playing = s.phase === 'playing';
    const storm = effectLevels(drunkenness(s.sync)).storm;
    const rain = this.ambienceMuted ? 0 : (playing ? 0.02 + 0.06 * storm : 0.015) * (now < fx.flashUntil ? 1.15 : 1);
    this.rainGain.gain.setTargetAtTime(rain, t, 0.3);

    // Engine pitch follows how far through the current gear's band the car is.
    const car = s.car;
    const [lo, hi] = CONFIG.gearBands[car.gear - 1];
    const driving = car.connected && !s.raw.clutch;
    const rev = driving ? Math.min(1.1, Math.max(0.1, (car.speed - lo * 0.5) / (hi - lo * 0.5))) : 0.12 + (s.raw.gas ? 0.55 : 0);
    const f = 38 + rev * 120;
    this.engineA.frequency.setTargetAtTime(f, t, 0.06);
    this.engineB.frequency.setTargetAtTime(f * 0.5 + (car.lugging ? Math.random() * 3 : 0), t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(220 + rev * 480, t, 0.1);
    this.engineGain.gain.setTargetAtTime(playing && car.engineOn ? 0.06 + 0.03 * rev : 0, t, car.engineOn ? 0.08 : 0.02);

    for (const r of s.ratings) {
      if (r.id <= this.lastRatingId) continue;
      this.lastRatingId = r.id;
      if (r.rating === 'PERFECT') {
        this.blip(1320, 0.09, 0.12);
        this.blip(1760, 0.12, 0.1, 0.07);
      } else if (r.rating === 'GREAT') this.blip(990, 0.1, 0.12);
      else if (r.rating === 'GOOD') this.blip(660, 0.1, 0.1);
      else {
        this.blip(110, 0.25, 0.12, 0, 'square');
        if (r.note.includes('grind')) this.grind();
      }
    }

    // Crash (head-on or roadside): a long crunch, then a two-tone siren in the distance.
    const wreck = s.headOn ?? s.propCrash;
    if (wreck && wreck.at > this.lastHeadOnAt) {
      this.lastHeadOnAt = wreck.at;
      this.burst(0.7, 0.5, 'lowpass', 900);
      for (let i = 0; i < 6; i++) this.blip(i % 2 ? 900 : 700, 0.48, 0.05, 1.2 + i * 0.5, 'triangle');
    }

    if (s.lastHitAt > this.lastHitAt) {
      this.lastHitAt = s.lastHitAt;
      this.thump(0.25 + 0.6 * s.lastHitSeverity);
    }

    if (fx.thunderAt !== null && fx.thunderAt !== this.lastThunderAt && now >= fx.thunderAt) {
      this.lastThunderAt = fx.thunderAt;
      if (!this.ambienceMuted) this.rumble();
    }
  }

  reset(): void {
    this.lastHeadOnAt = -1e9;
    this.lastRatingId = 0;
    this.lastHitAt = -1e9;
  }

  private blip(freq: number, dur: number, gain: number, delay = 0, type: OscillatorType = 'sine'): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private burst(dur: number, gain: number, filter: BiquadFilterType, freq: number, q = 1): void {
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = filter;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  }

  private grind(): void {
    this.burst(0.45, 0.35, 'bandpass', 1800, 3);
    this.blip(70, 0.4, 0.15, 0, 'sawtooth');
  }

  private thump(strength: number): void {
    this.burst(0.35, strength, 'lowpass', 350);
    const ctx = this.ctx!;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(90, t);
    o.frequency.exponentialRampToValueAtTime(35, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(strength * 0.8, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.4);
  }

  private rumble(): void {
    this.burst(2.8, 0.3, 'lowpass', 140);
    this.burst(1.2, 0.1, 'lowpass', 400);
  }
}
