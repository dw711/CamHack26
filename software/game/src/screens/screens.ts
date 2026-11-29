// Title / mode select (Drive Home, Endless, Tutorial) and end screen.

import { CONFIG } from '../sim/config';
import { keyLabel } from '../input/keyboard';
import { worstCauses } from '../sim/losses';
import { sdlpVerdict } from '../sim/sdlp';
import type { GameState, Mode, Role } from '../sim/state';
import { hazardLabel, type Scenery } from '../render/scene';

const MODE_NAME: Record<Mode, string> = { driveHome: 'DRIVE HOME', endless: 'ENDLESS', tutorial: 'TUTORIAL' };
const MODE_BLURB: Record<Mode, string> = {
  driveHome: 'Get home before the clock runs out. Break down and you repair it together.',
  endless: 'No clock. Every 20 s it gets faster, busier and tighter. Survive until the car is wrecked.',
  tutorial: 'Learn the controls on an empty road. No clock, no pressure.',
};
const ROLE_NAME: Record<Role, string> = { steer: 'Steer', gas: 'Gas/brake', stick: 'Stick', clutch: 'Clutch' };

export type MenuAction = 'resume' | 'restart' | 'controls' | 'rain' | 'sound' | 'title';

/** A hazard tag over the title's live view: position as 0..1 of the view, two text lines. */
export interface TitleTag { x: number; y: number; w: number; line1: string; line2: string; danger: boolean }
/** What the D2 title shows besides the mode/difficulty/scenery it already gets. */
export interface TitleInfo { routeText: string; hazards: string; radio: boolean | null; tags: TitleTag[]; weather: string }
const SCENERY_NAME: Record<Scenery, string> = { forest: 'FOREST', snow: 'SNOW', mountain: 'MOUNTAIN', desert: 'DESERT', city: 'NEON CITY' };

export class Screens {
  private title: HTMLDivElement;
  private end: HTMLDivElement;
  private paused: HTMLDivElement;
  private controls: HTMLDivElement;
  showControls = false; // the C popup on the title screen

  constructor(stage: HTMLElement, onMenu: (action: MenuAction) => void, onPick: (pick: Mode | 'controls') => void) {
    this.title = document.createElement('div');
    // D2 "Live Scenery" title (mockups/title-live-scenery): the game canvas sits in the live box
    // (see .on-title in style.css), dithered in the scenery's duotone by World.dither.
    this.title.className = 'title-d2';
    const k = keyLabel;
    this.title.innerHTML = `
      <div class="t-frame"></div>
      <pre class="t-code">render(scene, dither = BAYER_4x4, ink = scenery.dark, paper = scenery.tint);
lights.draw(UNDITHERED); // lamps, tail lights and cat's eyes stay sharp</pre>
      <div class="t-left">
        <div class="t-logo">OUT OF<br>SYNC</div>
        <pre class="t-boot"></pre>
        <div class="t-menu">
          <button data-mode="driveHome">DRIVE HOME</button><button data-mode="endless">ENDLESS</button><button data-mode="tutorial">TUTORIAL</button><button data-pick="controls">CONTROLS</button>
        </div>
        <div class="t-row"><span><kbd>H</kbd> ◀ <i class="t-diff"></i> ▶</span><span><kbd>V</kbd> ◀ <b class="t-scen"></b> ▶</span><span><kbd>M</kbd> MODE</span><span><kbd>⏎</kbd> START</span></div>
      </div>
      <div class="t-live"><div class="t-tags"></div><div class="t-tag t-livetag"></div></div>
      <div class="t-chips">${(Object.keys(SCENERY_NAME) as Scenery[]).map((sc) => `<span data-sc="${sc}">${SCENERY_NAME[sc]}</span>`).join('')}</div>
      <p class="t-blurb"></p>
      <p class="t-diffblurb"></p>`;
    for (const b of this.title.querySelectorAll<HTMLButtonElement>('button')) {
      b.addEventListener('click', () => {
        b.blur(); // so a later Enter/Space goes to the game, not this button
        onPick((b.dataset.mode as Mode | undefined) ?? 'controls');
      });
    }
    this.end = document.createElement('div');
    this.end.className = 'screen end';
    this.controls = document.createElement('div');
    this.controls.className = 'controls-pop';
    this.controls.innerHTML = `<div class="controls-box">
      <h2>CONTROLS</h2>
      <table class="keys-table">
        <tr><td>STEER</td><td><kbd>${k('steerLeft')}</kbd> left <kbd>${k('steerRight')}</kbd> right</td><td>hold</td></tr>
        <tr><td>GAS / BRAKE</td><td><kbd>${k('gas')}</kbd> gas <kbd>${k('brake')}</kbd> brake</td><td>hold</td></tr>
        <tr><td>STICK</td><td><kbd>${k('shiftUp')}</kbd> up <kbd>${k('shiftDown')}</kbd> down</td><td>tap</td></tr>
        <tr><td>CLUTCH</td><td><kbd>${k('clutch')}</kbd></td><td>hold</td></tr>
      </table>
      <p class="how">Pull away: clutch up and gas together. Shift: clutch in, then the stick, fast.<br>
      Into a bend: brake and steer at the same moment. The less in sync, the drunker the car.</p>
      <p class="close"><kbd>N</kbd> all sound · <kbd>T</kbd> rain sound · <kbd>Esc</kbd> pause menu (in a run)<br><kbd>C</kbd> / <kbd>Esc</kbd> close</p>
    </div>`;
    this.paused = document.createElement('div');
    this.paused.className = 'screen paused';
    this.paused.innerHTML = `<div class="menu-box">
      <h2>PAUSED</h2>
      <button data-act="resume"><span>▶ RESUME</span><kbd>Esc</kbd></button>
      <button data-act="restart"><span>RESTART</span><kbd>R</kbd></button>
      <button data-act="controls"><span>CONTROLS</span><kbd>C</kbd></button>
      <button data-act="rain"><span class="rain-label">RAIN SOUND: ON</span><kbd>T</kbd></button>
      <button data-act="sound"><span class="sound-label">ALL SOUND: ON</span><kbd>N</kbd></button>
      <button data-act="title"><span>QUIT TO TITLE</span><kbd>M</kbd></button>
    </div>`;
    for (const b of this.paused.querySelectorAll<HTMLButtonElement>('[data-act]')) {
      b.addEventListener('click', () => {
        b.blur(); // so a later Enter/Space goes to the game, not this button
        onMenu(b.dataset.act as MenuAction);
      });
    }
    stage.append(this.title, this.end, this.paused, this.controls);
  }

  update(s: GameState, selected: Mode, scenery: Scenery, runScenery: Scenery, audio: { rain: boolean; sound: boolean }): void {
    this.title.style.display = s.phase === 'title' ? '' : 'none';
    if (s.phase !== 'title' && s.phase !== 'paused') this.showControls = false;
    this.controls.style.display = this.showControls ? 'flex' : 'none';
    if (s.phase === 'title') {
      const set = (sel: string, text: string) => {
        const el = this.title.querySelector(sel)!;
        if (el.textContent !== text) el.textContent = text;
      };
      for (const b of this.title.querySelectorAll<HTMLElement>('[data-mode]')) b.classList.toggle('on', b.dataset.mode === selected);
      for (const c of this.title.querySelectorAll<HTMLElement>('[data-sc]')) c.classList.toggle('on', c.dataset.sc === scenery);
      set('.t-diff', s.difficulty === 'easy' ? 'EASY' : 'HARD');
      set('.t-scen', SCENERY_NAME[scenery]);
      set('.t-blurb', MODE_BLURB[selected]);
      set('.t-diffblurb', s.difficulty === 'easy' ? 'EASY: warm-up, lane assist, stalls are free.' : 'HARD: the full game. Every slip costs you.');
      this.title.dataset.scenery = scenery;
    }
    this.paused.style.display = s.phase === 'paused' ? '' : 'none';
    if (s.phase === 'paused') {
      const set = (sel: string, text: string) => {
        const el = this.paused.querySelector(sel)!;
        if (el.textContent !== text) el.textContent = text;
      };
      set('.rain-label', `RAIN SOUND: ${audio.rain ? 'ON' : 'OFF'}`);
      set('.sound-label', `ALL SOUND: ${audio.sound ? 'ON' : 'OFF'}`);
    }
    const showEnd = s.phase === 'ended' && !!s.result;
    if (showEnd && this.end.style.display !== 'flex') this.renderEnd(s, runScenery);
    this.end.style.display = showEnd ? 'flex' : 'none';
  }

  /** Live parts of the title: boot lines and the hazard tags over the live view. */
  updateTitle(info: TitleInfo, scenery: Scenery): void {
    const radio = info.radio === null ? '' : `   RADIO...${info.radio ? 'OK' : 'LINKING'}`;
    const boot = `${info.routeText}\nHAZARDS SCANNED...${info.hazards}${radio}\nSTANDBY - PRESS ENTER`;
    const bootEl = this.title.querySelector('.t-boot')!;
    if (bootEl.textContent !== boot) bootEl.textContent = boot;
    const live = `LIVE VIEW: ${SCENERY_NAME[scenery]} · ${info.weather}`;
    const liveEl = this.title.querySelector('.t-livetag')!;
    if (liveEl.textContent !== live) liveEl.textContent = live;
    // Far hazards bunch up near the horizon, so the tags stack downwards (nearest first) to stay
    // readable, each with a dashed box on its hazard and a thin leader line from tag to box.
    const TAG_H = 0.095; // one two-line tag, as a fraction of the live view's height
    let nextTop = 0;
    const html = info.tags.map((t) => {
      const bw = Math.max(0.025, t.w), bh = Math.max(0.045, t.w * 1.07); // box ≈ the hazard, at least ~14 px
      const cls = t.danger ? 'danger' : t.line2 ? 'warn' : 'clear';
      const top = Math.max(t.y - bh / 2, nextTop);
      nextTop = top + TAG_H + 0.012;
      const tagX = t.x + bw / 2 + 0.03;
      const pct = (v: number) => `${(v * 100).toFixed(1)}%`;
      const lead = top > t.y - bh / 2 + 0.01 ? `<div class="t-lead ${cls}" style="left:${pct(t.x + bw / 2)};top:${pct(t.y)};width:${pct(0.03)};height:${pct(top + 0.03 - t.y)}"></div>` : '';
      return `<div class="t-box ${cls}" style="left:${pct(t.x - bw / 2)};top:${pct(t.y - bh / 2)};width:${pct(bw)};height:${pct(bh)}"></div>${lead}`
        + `<div class="t-tag ${cls}" style="left:${pct(tagX)};top:${pct(top)}">${t.line1}${t.line2 ? `<br>${t.line2}` : ''}</div>`;
    }).join('');
    const tags = this.title.querySelector('.t-tags')!;
    if (tags.innerHTML !== html) tags.innerHTML = html;
  }

  private renderEnd(s: GameState, scenery: Scenery): void {
    const r = s.result!;
    const good = r.outcome === 'HOME SAFE';
    const over = r.peakBac > CONFIG.bacLimit;
    this.end.innerHTML = `
      <h2 class="${good ? 'twist' : 'bad'}">${good ? 'HOME SAFE?' : r.outcome}</h2>
      ${good ? '<p class="twist-line">You never made it home. Your car is totalled outside the pub.</p>' : ''}
      <div class="end-grid">
        <div><span>SCORE</span><b>${r.score.toLocaleString('en-GB')}</b></div>
        <div><span>BEST STREAK</span><b>${r.bestStreak}</b></div>
        <div><span>DISTANCE</span><b>${s.mode === 'endless' ? `${Math.round(r.distance).toLocaleString('en-GB')} m · LVL ${s.level + 1}` : `${Math.round(r.distance)} / ${s.route.length} m`}</b></div>
        <div><span>MOST OFTEN LATE</span><b>${r.mostLate ? ROLE_NAME[r.mostLate] : '-'}</b></div>
      </div>
      <div class="breathalyser">
        <div class="bz-title">BREATHALYSER</div>
        <div class="bz-row"><span>Peak BAC (from sync)</span><b class="${over ? 'over' : ''}">${r.peakBac.toFixed(2)}%${over ? ' OVER LIMIT' : ''}</b></div>
        <div class="bz-row"><span>Lane weaving (SDLP)</span><b>${Math.round(r.sdlpCm)} cm · ${sdlpVerdict(r.sdlpCm)}</b></div>
      </div>
      <div class="costs">
        <div class="bz-title">WHAT COST YOU</div>
        ${costs(s, scenery)}
      </div>
      <p class="psa">Don't drink and drive.</p>
      <p class="again">R to drive again · ENTER for the title</p>`;
  }
}

/** End-screen totals: the causes that lost the most, worst first, so players know what to practise. */
function costs(s: GameState, scenery: Scenery): string {
  const worst = worstCauses(s);
  if (worst.length === 0) return '<div class="cost-row">Nothing. A clean drive!</div>';
  return worst
    .map((w) => {
      const parts = [w.sync > 0 ? `−${w.sync} sync` : '', w.car > 0 ? `−${w.car} car` : ''].filter(Boolean).join(' · ');
      return `<div class="cost-row"><span>${hazardLabel(w.cause, scenery)} ×${w.count}</span><b>${parts}</b></div>`;
    })
    .join('');
}
