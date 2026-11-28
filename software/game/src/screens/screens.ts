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

export class Screens {
  private title: HTMLDivElement;
  private end: HTMLDivElement;
  private paused: HTMLDivElement;
  private controls: HTMLDivElement;
  showControls = false; // the C popup on the title screen

  constructor(stage: HTMLElement) {
    this.title = document.createElement('div');
    this.title.className = 'screen title';
    const k = keyLabel;
    this.title.innerHTML = `
      <h1>OUT OF SYNC</h1>
      <p class="sub">Four drunk students. One car. Get home through the storm.</p>
      <ul class="modes">
        <li data-mode="driveHome">DRIVE HOME</li>
        <li data-mode="endless">ENDLESS</li>
        <li data-mode="tutorial">TUTORIAL</li>
      </ul>
      <p class="mode-blurb"></p>
      <p class="difficulty"></p>
      <p class="difficulty scenery"></p>
      <p class="mode-hint"><kbd>M</kbd> mode · <kbd>H</kbd> easy/hard · <kbd>V</kbd> scenery · <kbd>C</kbd> controls<br>New players: start with the tutorial</p>
      <p class="start">PRESS ENTER TO START</p>
      <div class="scenery-tag"></div>`;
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
      <p class="close"><kbd>N</kbd> all sound · <kbd>T</kbd> rain sound · <kbd>Esc</kbd> title screen (in a run)<br><kbd>C</kbd> / <kbd>Esc</kbd> close</p>
    </div>`;
    this.paused = document.createElement('div');
    this.paused.className = 'screen paused';
    this.paused.innerHTML = '<h2>PAUSED</h2><p>P to resume · R to restart · ESC title screen · T rain sound on/off</p>';
    stage.append(this.title, this.end, this.paused, this.controls);
  }

  update(s: GameState, selected: Mode, scenery: Scenery, runScenery: Scenery): void {
    this.title.style.display = s.phase === 'title' ? '' : 'none';
    if (s.phase !== 'title') this.showControls = false;
    this.controls.style.display = this.showControls ? 'flex' : 'none';
    for (const li of this.title.querySelectorAll<HTMLElement>('[data-mode]')) {
      const on = li.dataset.mode === selected;
      li.classList.toggle('on', on);
      const text = `${on ? '▶ ' : ''}${MODE_NAME[li.dataset.mode as Mode]}`;
      if (li.textContent !== text) li.textContent = text;
    }
    const diff = this.title.querySelector('.difficulty')!;
    const diffText = s.difficulty === 'easy' ? '◀ EASY ▶  warm-up, lane assist, stalls are free' : '◀ HARD ▶  the full game: every slip costs you';
    if (diff.textContent !== diffText) diff.textContent = diffText;
    diff.classList.toggle('hard', s.difficulty === 'hard');
    const scen = this.title.querySelector('.scenery')!;
    const name = scenery === 'city' ? 'NEON CITY' : scenery.toUpperCase();
    const scenText = `◀ ${name} ▶  scenery: V or the Echo Show`;
    if (scen.textContent !== scenText) {
      scen.textContent = scenText;
      this.title.querySelector('.scenery-tag')!.innerHTML = `<small>TONIGHT'S DRIVE</small>${name}`;
    }
    const blurb = this.title.querySelector('.mode-blurb')!;
    if (blurb.textContent !== MODE_BLURB[selected]) blurb.textContent = MODE_BLURB[selected];
    this.paused.style.display = s.phase === 'paused' ? '' : 'none';
    const showEnd = s.phase === 'ended' && !!s.result;
    if (showEnd && this.end.style.display !== 'flex') this.renderEnd(s, runScenery);
    this.end.style.display = showEnd ? 'flex' : 'none';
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
