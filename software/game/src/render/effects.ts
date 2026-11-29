// Drunk post effects as CSS on top of the canvas (cheap and easy to tune): blur, tunnel vision,
// yellow-brown tint, screen tear on a Miss, projector mode.

import { CONFIG } from '../sim/config';
import { drunkenness, effectLevels } from '../sim/drunk';
import { homeTimeline } from './homecoming';
import type { GameState } from '../sim/state';
import { RENDER_H, RENDER_W } from './scene';

const TEAR_MS = 260;

export class Effects {
  private vignette: HTMLDivElement;
  private tint: HTMLDivElement;
  private hitFlash: HTMLDivElement;
  private lightning: HTMLDivElement;
  private crashFade: HTMLDivElement;
  private caption: HTMLDivElement;
  private tear: HTMLCanvasElement;
  private tearCtx: CanvasRenderingContext2D;
  private lastMissId = 0;
  private tearUntil = 0;
  projector = false;

  constructor(stage: HTMLElement, private canvas: HTMLCanvasElement) {
    const layer = (cls: string) => {
      const el = document.createElement('div');
      el.className = `fx ${cls}`;
      stage.appendChild(el);
      return el;
    };
    this.tear = document.createElement('canvas');
    this.tear.width = RENDER_W;
    this.tear.height = RENDER_H;
    this.tear.className = 'fx tear';
    stage.appendChild(this.tear);
    this.tearCtx = this.tear.getContext('2d')!;
    this.vignette = layer('vignette');
    this.tint = layer('tint');
    layer('scanlines');
    this.crashFade = layer('crashfade');
    this.caption = layer('caption');
    this.hitFlash = layer('hitflash');
    this.lightning = layer('lightning');
  }

  /** lightning: 0..1 flash brightness from the scene (World.fx.flash). */
  update(s: GameState, now: number, lightning = 0): void {
    this.lightning.style.opacity = (0.55 * lightning).toFixed(3);
    const d = drunkenness(s.sync);
    const fx = effectLevels(d);
    const bright = this.projector ? ' brightness(1.45) contrast(1.15)' : '';
    this.canvas.style.filter = `blur(${fx.blurPx.toFixed(2)}px)${bright}`;
    this.tear.style.filter = this.canvas.style.filter;
    this.vignette.style.opacity = (0.3 + 0.65 * fx.tunnel).toFixed(3);
    this.vignette.style.setProperty('--hole', `${Math.round(48 - 30 * fx.tunnel)}%`);
    this.tint.style.opacity = (0.12 + 0.5 * fx.tint).toFixed(3);
    const hitAge = now - s.lastHitAt;
    this.hitFlash.style.opacity = hitAge < 300 ? ((1 - hitAge / 300) * (0.25 + 0.45 * s.lastHitSeverity)).toFixed(3) : '0';
    // Crash (head-on or roadside): fade to black over the last 0.8 s of the animation, and stay black behind the end screen.
    const FADE_MS = 800;
    const wreck = s.headOn ?? s.propCrash;
    const crashAge = wreck ? now - wreck.at : -1;
    const fade = crashAge < 0 ? 0 : Math.min(1, Math.max(0, (crashAge - (CONFIG.headOnAnimMs - FADE_MS)) / FADE_MS));
    // Homecoming cutscene: its own fades, captions, and a skip hint.
    const home = s.arrivedAt !== null ? homeTimeline(now - s.arrivedAt) : null;
    this.crashFade.style.opacity = (home ? home.black : fade).toFixed(3);
    const cutscene = s.phase === 'crashing' || s.phase === 'arriving';
    const text = home && s.phase === 'arriving' && home.caption ? `<p>${home.caption}</p>` : '';
    const html = text + (cutscene ? '<small>ENTER to skip</small>' : '');
    if (this.caption.innerHTML !== html) this.caption.innerHTML = html;

    // Screen tear: two horizontal strips of the road shift sideways for a moment after a Miss.
    const miss = [...s.ratings].reverse().find((r) => r.rating === 'MISS');
    if (miss && miss.id > this.lastMissId) {
      this.lastMissId = miss.id;
      this.tearUntil = now + TEAR_MS;
    }
    const ctx = this.tearCtx;
    ctx.clearRect(0, 0, RENDER_W, RENDER_H);
    if (now < this.tearUntil) {
      const strips: [number, number, number][] = [
        [96, 7, 9],
        [118, 4, -6],
      ];
      for (const [y, h, dx] of strips) ctx.drawImage(this.canvas, 0, y, RENDER_W, h, dx, y, RENDER_W, h);
    }
  }

  reset(): void {
    this.lastMissId = 0;
    this.tearUntil = 0;
  }
}
