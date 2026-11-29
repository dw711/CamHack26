// Title / mode select (Drive Home, Endless, Tutorial) and end screen.

import { keyLabel } from '../input/keyboard';
import type { GameState, Mode, Role } from '../sim/state';
import type { Scenery } from '../render/scene';
import { RANKS, type Rank } from '../sim/rank';
import { bac, drunkenness } from '../sim/drunk';

const MODE_NAME: Record<Mode, string> = { driveHome: 'DRIVE HOME', endless: 'ENDLESS', tutorial: 'TUTORIAL', demo: 'DEMO' };
const MODE_BLURB: Record<Mode, string> = {
  driveHome: 'Get home before the clock runs out. Break down and you repair it together.',
  endless: 'No clock. Every 20 s it gets faster, busier and tighter. Survive until the car is wrecked.',
  tutorial: 'Learn the controls on an empty road. No clock, no pressure.',
  demo: '',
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
  private demo: HTMLDivElement;
  private crash: HTMLDivElement;
  private crashFor: GameState['result'] = null; // the run the crash card was opened for
  showControls = false; // the C popup on the title screen
  /** After a roadside crash, its own card shows before the score screen. Enter closes it (main.ts). */
  crashOpen = false;
  /** Pause menu: which item the arrow keys have highlighted (Enter picks it). 0 = RESUME. */
  pauseIndex = 0;

  constructor(stage: HTMLElement, onMenu: (action: MenuAction) => void, onPick: (pick: Mode | 'controls') => void) {
    this.title = document.createElement('div');
    // D2 "Live Scenery" title (mockups/title-live-scenery): the game canvas sits in the live box
    // (see .on-title in style.css), dithered in the scenery's duotone by World.dither.
    this.title.className = 'title-d2';
    const k = keyLabel;
    this.title.innerHTML = `
      <div class="t-frame"></div>
      <div class="t-left">
        <div class="t-logo">BAC TO THE<br>FUTURE</div>
        <pre class="t-boot"></pre>
        <div class="t-menu">
          <button data-mode="driveHome">DRIVE HOME</button><button data-mode="endless">ENDLESS</button><button data-mode="tutorial">TUTORIAL</button><button data-pick="controls">CONTROLS</button>
        </div>
        <div class="t-row"><span><kbd>H</kbd> ◀ <i class="t-diff"></i> ▶</span><span><kbd>V</kbd> ◀ <b class="t-scen"></b> ▶</span><span><kbd>▲▼</kbd> MODE</span><span><kbd>⏎</kbd> START</span></div>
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
    this.end.className = 'end-e3';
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
    // Title-screen demo: the car drives itself; this strip says how to get back.
    this.demo = document.createElement('div');
    this.demo.className = 'demo-strip';
    this.demo.innerHTML = '<b>BAC TO THE FUTURE</b><span>DEMO · PRESS ANY KEY TO PLAY</span>';
    this.crash = document.createElement('div');
    this.crash.className = 'crash-card';
    stage.append(this.title, this.end, this.crash, this.paused, this.controls, this.demo);
  }

  update(s: GameState, selected: Mode, scenery: Scenery, runScenery: Scenery, audio: { rain: boolean; sound: boolean }): void {
    this.demo.style.display = s.mode === 'demo' ? '' : 'none';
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
    if (s.phase !== 'paused') this.pauseIndex = 0; // every pause opens on RESUME
    this.paused.querySelectorAll('[data-act]').forEach((b, i) => b.classList.toggle('on', i === this.pauseIndex));
    if (s.phase === 'paused') {
      const set = (sel: string, text: string) => {
        const el = this.paused.querySelector(sel)!;
        if (el.textContent !== text) el.textContent = text;
      };
      set('.rain-label', `RAIN SOUND: ${audio.rain ? 'ON' : 'OFF'}`);
      set('.sound-label', `ALL SOUND: ${audio.sound ? 'ON' : 'OFF'}`);
    }
    const ended = s.phase === 'ended' && !!s.result;
    // A new result from a roadside crash opens the crash card first.
    if (ended && this.crashFor !== s.result) {
      this.crashFor = s.result;
      this.crashOpen = s.result!.outcome === 'CRASHED';
      if (this.crashOpen) this.renderCrash(s);
    }
    if (!ended) this.crashOpen = false;
    this.crash.style.display = ended && this.crashOpen ? 'flex' : 'none';
    const showEnd = ended && !this.crashOpen;
    if (showEnd && this.end.style.display !== 'block') this.renderEnd(s, runScenery);
    this.end.style.display = showEnd ? 'block' : 'none';
  }

  /** Pause menu: move the highlight up (-1) or down (1), wrapping round. */
  movePause(dir: 1 | -1): void {
    const n = this.paused.querySelectorAll('[data-act]').length;
    this.pauseIndex = (this.pauseIndex + dir + n) % n;
  }

  /** Pause menu: the highlighted item's action (for Enter). */
  pauseAction(): MenuAction {
    const b = this.paused.querySelectorAll<HTMLElement>('[data-act]')[this.pauseIndex];
    return b.dataset.act as MenuAction;
  }

  /** The crash card: what you hit, how fast, how drunk, and how far you got. */
  private renderCrash(s: GameState): void {
    const hit = s.propCrash!;
    const r = s.result!;
    const where = s.mode === 'endless' ? `${Math.round(r.distance).toLocaleString('en-GB')} M DRIVEN` : `${((s.route.length - r.distance) / 1000).toFixed(1)} KM FROM HOME`;
    this.crash.innerHTML = `
      <div class="c-box">
        <h2>YOU HIT ${hit.name}</h2>
        <p class="c-stats">${Math.round(hit.speed)} KM/H · BAC ${bac(drunkenness(s.sync)).toFixed(2)}% · ${where}</p>
        <p class="c-psa">DON'T DRINK AND DRIVE.</p>
        <p class="c-keys"><kbd>ENTER</kbd> SEE SCORE &nbsp; <kbd>R</kbd> DRIVE AGAIN &nbsp; <kbd>ESC</kbd> TITLE</p>
      </div>`;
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

  /** E3 rank screen (mockups/end-screen-rank): graded criteria, crew, bonuses, rank, challenge, total. */
  private renderEnd(s: GameState, scenery: Scenery): void {
    const r = s.result!;
    const good = r.outcome === 'HOME SAFE';
    const rk = (rank: Rank, cls = '') => `<span class="rk rk${rank} ${cls}"><b>${RANKS[rank].letter}</b><i>${RANKS[rank].rest}</i></span>`;
    const num = (v: number, fmt: string, text: string) => `<b class="e-num" data-to="${v}" data-fmt="${fmt}">${text}</b>`;
    const pts = (n: number) => `${n < 0 ? '-' : '+'}${Math.abs(n).toLocaleString('en-GB')}`;
    const late = r.mostLate;
    this.end.innerHTML = `
      <div class="e-card">
        <div class="e-ttl">
          <h3 class="${r.outcome === 'HEAD-ON CRASH' || r.outcome === 'WRECKED' || r.outcome === 'CRASHED' ? 'bad' : ''}">${good ? 'HOME SAFE?' : r.outcome}</h3>
          <p>-- ${MODE_NAME[s.mode]} · ${scenery === 'city' ? 'NEON CITY' : scenery.toUpperCase()} · ${s.difficulty.toUpperCase()} --</p>
          ${good ? '<p class="e-twist">...you\'re still in the pub car park. The car is totalled.</p>' : ''}
        </div>
        <div class="e-col">
          ${r.grades.map((g) => `<div class="e-stat"><div class="e-box"><span>${g.label}:</span><b>${g.value}</b></div>${rk(g.rank, 'e-stamp')}</div>`).join('')}
          <div class="e-box e-bonus">${r.bonuses.map((b) => `<div class="${b.pts < 0 ? 'neg' : ''}">${b.pts < 0 ? '-' : '+'} ${b.label} <span class="n">(${pts(b.pts)}<em>P</em>)</span></div>`).join('')}</div>
          <div class="e-crewlbl"><span>CREW:</span><span>${late ? `${ROLE_NAME[late].toUpperCase()} LATE ×${s.lateCounts[late]}` : 'NOBODY LATE'}</span></div>
          <div class="e-crew">${r.crew.map((c) => `<div class="bg-rk${c.rank}${c.role === late ? ' late' : ''}"><span class="e-crew-rk"><b>${RANKS[c.rank].letter}</b>${RANKS[c.rank].rest}</span>${ROLE_NAME[c.role].toUpperCase()} ${c.pct}%</div>`).join('')}</div>
        </div>
        <div class="e-col">
          <div class="e-rank rk${r.rank} e-stamp"><b>${RANKS[r.rank].letter}</b></div>
          <div class="e-chl">CHALLENGE:</div>
          <div class="e-box e-challenge ${r.challenge.met ? 'met' : 'failed'}">${r.challenge.met ? r.challenge.text : `<s>${r.challenge.text}</s>`}<small>${r.challenge.met ? 'COMPLETE ✓' : 'FAILED ✕'}</small></div>
          <div class="e-total"><span>TOTAL:</span>${num(r.total, 'pts', `${pts(r.total)}<em>P</em>`)}</div>
        </div>
      </div>
      <div class="e-foot"><span class="e-psa">DON'T DRINK AND DRIVE.</span><span><kbd>R</kbd> DRIVE AGAIN &nbsp; <kbd>ENTER</kbd> TITLE</span></div>`;
    this.tally();
  }

  /** Count the total up, then stamp each grade and the rank in. Keys work throughout. */
  private tally(): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const nums = [...this.end.querySelectorAll<HTMLElement>('.e-num')];
    const stamps = [...this.end.querySelectorAll<HTMLElement>('.e-stamp')];
    this.end.classList.add('tallying');
    const t0 = performance.now();
    const step = (now: number) => {
      if (!this.end.isConnected || this.end.style.display === 'none') return;
      const f = Math.min(1, (now - t0) / 1100), e = 1 - (1 - f) ** 3;
      for (const el of nums) {
        const v = Math.round(+el.dataset.to! * e);
        el.innerHTML = `${v < 0 ? '-' : '+'}${Math.abs(v).toLocaleString('en-GB')}<em>P</em>`;
      }
      if (f < 1) return void requestAnimationFrame(step);
      stamps.forEach((st, i) => setTimeout(() => st.classList.add('in'), 220 * i + 120));
      setTimeout(() => this.end.classList.remove('tallying'), 220 * stamps.length + 400);
    };
    requestAnimationFrame(step);
  }
}

