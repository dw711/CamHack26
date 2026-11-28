// Title / mode select (Drive Home, Endless, Tutorial) and end screen.

import { CONFIG } from '../sim/config';
import { keyLabel } from '../input/keyboard';
import { worstCauses } from '../sim/losses';
import { sdlpVerdict } from '../sim/sdlp';
import type { GameState, Mode, Role } from '../sim/state';
import { hazardLabel, type Scenery } from '../render/scene';
import { syncGraphSvg } from './syncGraph';
import { formatTime, type BestLine } from '../bests';

const MODE_NAME: Record<Mode, string> = { driveHome: 'DRIVE HOME', endless: 'ENDLESS', tutorial: 'TUTORIAL', practice: 'PRACTICE', demo: 'DEMO' };
const MODE_BLURB: Record<Mode, string> = {
  driveHome: 'Get home before the clock runs out. Break down and you repair it together.',
  endless: 'No clock. Every 20 s it gets faster, busier and tighter. Survive until the car is wrecked.',
  tutorial: 'Learn the controls on an empty road. No clock, no pressure.',
  practice: 'One player, one job. Press one of your keys to pick your role; the computer plays the other three. 10 tries, then your timings.',
  demo: '',
};
const PRACTICE_TIP: Record<Role, string> = {
  stick: 'The computer presses the clutch at the top of each gear; tap the shift as soon as it goes in.',
  clutch: 'The computer holds the gas at each stop; let the clutch up straight after. Clutch in before every stop.',
  gas: 'The computer steers into each bend; brake the moment it does. At the start, hold gas as the clutch comes up.',
  steer: 'The computer brakes at each bend; steer into it at the same moment. Keep the car in the left lane.',
};
const ROLE_NAME: Record<Role, string> = { steer: 'Steer', gas: 'Gas/brake', stick: 'Stick', clutch: 'Clutch' };

export class Screens {
  private title: HTMLDivElement;
  private end: HTMLDivElement;
  private paused: HTMLDivElement;
  private demo: HTMLDivElement;
  private noticeText = '';
  private noticeUntil = 0;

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
        <li data-mode="practice">PRACTICE</li>
      </ul>
      <p class="mode-blurb"></p>
      <p class="difficulty"></p>
      <p class="difficulty scenery"></p>
      <p class="mode-hint"><kbd>M</kbd> mode · <kbd>H</kbd> easy/hard · <kbd>V</kbd> scenery · <kbd>N</kbd> sound · <kbd>Esc</kbd> title · <kbd>K</kbd> ×2 clear bests<br>New players: start with the tutorial</p>
      <table class="keys-table">
        <tr><td>STEER</td><td><kbd>${k('steerLeft')}</kbd> left <kbd>${k('steerRight')}</kbd> right</td><td>hold</td></tr>
        <tr><td>GAS / BRAKE</td><td><kbd>${k('gas')}</kbd> gas <kbd>${k('brake')}</kbd> brake</td><td>hold</td></tr>
        <tr><td>STICK</td><td><kbd>${k('shiftUp')}</kbd> up <kbd>${k('shiftDown')}</kbd> down</td><td>tap</td></tr>
        <tr><td>CLUTCH</td><td><kbd>${k('clutch')}</kbd></td><td>hold</td></tr>
      </table>
      <p class="how">Pull away: clutch up and gas together. Shift: clutch in, then the stick, fast.<br>
      Into a bend: brake and steer at the same moment. The less in sync, the drunker the car.</p>
      <p class="notice"></p>
      <p class="start">PRESS ENTER TO START</p>
      <div class="scenery-tag"></div>`;
    this.end = document.createElement('div');
    this.end.className = 'screen end';
    this.paused = document.createElement('div');
    this.paused.className = 'screen paused';
    this.paused.innerHTML = '<h2>PAUSED</h2><p>P to resume · R to restart · ESC title screen</p>';
    // Title-screen demo: the car drives itself; this strip says how to get back.
    this.demo = document.createElement('div');
    this.demo.className = 'demo-strip';
    this.demo.innerHTML = '<b>OUT OF SYNC</b><span>DEMO · PRESS ANY KEY TO PLAY</span>';
    stage.append(this.title, this.end, this.paused, this.demo);
  }

  /** A short line on the title screen until the given time (e.g. "Personal bests cleared"). */
  notice(text: string, until: number): void {
    this.noticeText = text;
    this.noticeUntil = until;
  }

  update(s: GameState, selected: Mode, scenery: Scenery, runScenery: Scenery, best: BestLine | null = null, now = 0, practiceRole: Role = 'stick'): void {
    this.demo.style.display = s.mode === 'demo' ? '' : 'none';
    const note = this.title.querySelector<HTMLElement>('.notice')!;
    const noteText = now < this.noticeUntil ? this.noticeText : '';
    if (note.textContent !== noteText) note.textContent = noteText;
    this.title.style.display = s.phase === 'title' ? '' : 'none';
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
    const blurbText = selected === 'practice' ? `${MODE_BLURB.practice} ▶ YOU: ${ROLE_NAME[practiceRole].toUpperCase()}` : MODE_BLURB[selected];
    if (blurb.textContent !== blurbText) blurb.textContent = blurbText;
    this.paused.style.display = s.phase === 'paused' ? '' : 'none';
    const showEnd = s.phase === 'ended' && !!s.result;
    if (showEnd && this.end.style.display !== 'flex') this.renderEnd(s, runScenery, best);
    this.end.style.display = showEnd ? 'flex' : 'none';
  }

  private renderPractice(s: GameState): void {
    this.end.innerHTML = practiceSummary(s);
  }

  private renderEnd(s: GameState, scenery: Scenery, best: BestLine | null): void {
    if (s.practice) return this.renderPractice(s);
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
      <div class="end-row">
      ${bestBox(s, best)}
      <div class="breathalyser">
        <div class="bz-title">BREATHALYSER</div>
        <div class="bz-row"><span>Peak BAC (from sync)</span><b class="${over ? 'over' : ''}">${r.peakBac.toFixed(2)}%${over ? ' OVER LIMIT' : ''}</b></div>
        <div class="bz-row"><span>Lane weaving (SDLP)</span><b>${Math.round(r.sdlpCm)} cm · ${sdlpVerdict(r.sdlpCm)}</b></div>
      </div>
      </div>
      <div class="costs">
        <div class="bz-title">WHAT COST YOU</div>
        ${costs(s, scenery)}
      </div>
      <div class="sync-graph-box">
        <div class="bz-title">SYNC OVER THE RUN</div>
        ${syncGraphSvg(s.trace, s.runTime, (c) => hazardLabel(c, scenery)) || '<div class="cost-row">Too short to graph.</div>'}
      </div>
      <p class="psa">Don't drink and drive.</p>
      <p class="again">R to drive again · ENTER for the title</p>`;
  }
}

/** Practice summary: how each of the 10 tries went, and one tip for the role. */
function practiceSummary(s: GameState): string {
  const p = s.practice!;
  const tally = { PERFECT: 0, GREAT: 0, GOOD: 0, MISS: 0 };
  for (const r of p.results) tally[r.rating] += 1;
  const gaps = p.results.filter((r) => r.rating !== 'MISS' && r.gapMs !== null).map((r) => Math.abs(r.gapMs!));
  const avg = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
  const chips = p.results
    .map((r, i) => `<div class="pr-chip pr-${r.rating.toLowerCase()}"><small>${i + 1}</small>${r.rating}<small>${r.rating === 'MISS' ? r.note : `${Math.round(Math.abs(r.gapMs ?? 0))} ms`}</small></div>`)
    .join('');
  const verdict = tally.MISS >= 4 ? 'Lots of misses: watch the bar above your key, it shows up before your turn.' : avg !== null && tally.PERFECT >= 6 ? 'Sharp. Try Drive Home on Hard.' : 'Getting there. Go again and aim for more PERFECTs.';
  return `
      <h2 class="good">PRACTICE DONE</h2>
      <p class="twist-line">${ROLE_NAME[p.role].toUpperCase()} · ${p.results.length} tries${avg !== null ? ` · average ${avg} ms after the computer` : ''}</p>
      <div class="end-grid pr-grid">
        <div><span>PERFECT</span><b class="pr-perfect">${tally.PERFECT}</b></div>
        <div><span>GREAT</span><b class="pr-great">${tally.GREAT}</b></div>
        <div><span>GOOD</span><b class="pr-good">${tally.GOOD}</b></div>
        <div><span>MISS</span><b class="pr-miss">${tally.MISS}</b></div>
      </div>
      <div class="pr-chips">${chips}</div>
      <div class="costs pr-tip"><div class="bz-title">${ROLE_NAME[p.role].toUpperCase()} TIP</div><div class="cost-row">${PRACTICE_TIP[p.role]}</div><div class="cost-row">${verdict}</div></div>
      <p class="psa">Don't drink and drive.</p>
      <p class="again">R to practise again · ENTER for the title</p>`;
}

/** End-screen personal best: BEST on top, this run below it (Endless distance, Drive Home time). */
function bestBox(s: GameState, best: BestLine | null): string {
  if (!best) return '';
  const fmt = (v: number) => (best.kind === 'distance' ? `${v.toLocaleString('en-GB')} m` : formatTime(v));
  const title = `${best.kind === 'distance' ? 'FURTHEST' : 'FASTEST HOME'} · ${s.difficulty.toUpperCase()}`;
  const yours = best.yours === null ? "didn't make it home" : fmt(best.yours);
  return `<div class="bests">
        <div class="bz-title">${title}</div>
        <div class="bz-row"><span>BEST</span><b>${best.best === null ? '-' : fmt(best.best)}</b></div>
        <div class="bz-row"><span>YOURS</span><b class="${best.isNew ? 'new-best' : ''}">${yours}${best.isNew ? ' · NEW BEST!' : ''}</b></div>
      </div>`;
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
