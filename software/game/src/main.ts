// Fixed 60 Hz sim loop -> render + HUD. Render and HUD only read the state.

import './style.css';
import { Sound } from './audio/audio';
import { Hud } from './hud/hud';
import { Keyboard, type DebugKey } from './input/keyboard';
import { Effects } from './render/effects';
import { drawInterpolated, snapshot, type Snapshot } from './render/interpolate';
import { SCENERIES, World, type Scenery } from './render/scene';
import { DEFAULT_TOPIC, startRelay } from './echo/relay';
import { drunkenness } from './sim/drunk';
import { Calibration } from './screens/calibration';
import { Screens } from './screens/screens';
import { Tutorial } from './screens/tutorial';
import { CONFIG } from './sim/config';
import { clearBests, recordRun, type BestLine } from './bests';
import { createState, skipCutscene, startRun, step } from './sim/sim';
import { ROLE_OF, type Difficulty, type GameState, type Mode, type Role } from './sim/state';

const stage = document.getElementById('stage')!;
const canvas = document.getElementById('game') as HTMLCanvasElement;

const world = new World(canvas);
const effects = new Effects(stage, canvas);
const hud = new Hud(stage);
const screens = new Screens(stage);
const tutorial = new Tutorial(stage);
let selected: Mode = 'tutorial'; // new players should start here
let difficulty: Difficulty = 'easy'; // first-timers and judges get Easy; H on the title screen switches
let scenery: Scenery = 'forest'; // picked on the Echo Show (public/radio.html) or with V
let practiceRole: Role = 'stick'; // Practice: set by pressing one of your keys on the title screen
// Title-screen demo: after CONFIG.bot.demoIdleMs with no key, the car drives itself (sim/bot.ts).
let lastInputAt = performance.now();
let demoLap = 0;
let demoStoppedSince: number | null = null;
// Personal best for the end screen, worked out once per finished run (src/bests.ts).
let best: BestLine | null = null;
let bestFor: GameState | null = null;
let resetArmedAt = -Infinity; // K pressed once on the title screen; a second K within RESET_CONFIRM_MS clears
const RESET_CONFIRM_MS = 3000;

const sound = new Sound();
const MODES: Mode[] = ['driveHome', 'endless', 'tutorial', 'practice']; // M cycles these on the title screen

let state: GameState = newState();
const keyboard = new Keyboard(onDebug);
const calibration = new Calibration(stage, keyboard);
// Audio may only start after a user gesture; any key counts.
window.addEventListener('keydown', () => sound.unlock());

// Dev only: lets the console (and test scripts) inspect the live state.
if (import.meta.env.DEV) (window as unknown as { __state: () => GameState }).__state = () => state;

function newState(mode: Mode = selected): GameState {
  const s = createState((Math.random() * 2 ** 31) | 0, performance.now(), mode, difficulty, practiceRole);
  world.setRoute(s.route, mode === 'driveHome', scenery);
  return s;
}

function restart(toTitle: boolean, mode: Mode = state.mode === 'demo' ? selected : state.mode): void {
  state = newState(mode);
  tutorial.reset();
  calibration.reset();
  sound.reset();
  keyboard.clear();
  hud.reset();
  effects.reset();
  if (!toTitle) startRun(state, performance.now());
}

function onDebug(key: DebugKey): void {
  if (key === 'start') {
    if (state.phase === 'crashing' || state.phase === 'arriving') skipCutscene(state);
    else if (state.phase === 'title') {
      // Tutorial teaches the keys itself; the other modes get the key check first.
      // Practice is one person, so it skips the four-player key check too.
      if (selected === 'tutorial' || selected === 'practice') restart(false, selected);
      else {
        restart(true, selected);
        state.phase = 'calibrate';
      }
    } else if (state.phase === 'calibrate') restart(false);
    else if (state.phase === 'ended') restart(true);
    else if (state.mode === 'tutorial' && tutorial.finished) {
      selected = 'driveHome';
      restart(false, 'driveHome');
    }
  } else if (key === 'title') goToTitle();
  else if (key === 'restart') restart(false);
  else if (key === 'pause') {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') {
      // Keys held across the pause would be rated against stale times.
      keyboard.releaseAll();
      keyboard.clear();
      state.phase = 'playing';
      last = performance.now();
    }
  } else if (key === 'projector') effects.projector = !effects.projector;
  else if (key === 'overlay') hud.showDebug = !hud.showDebug;
  else if (key === 'mute') sound.toggleMute();
  else if (key === 'difficulty' && state.phase === 'title') {
    difficulty = difficulty === 'easy' ? 'hard' : 'easy';
    state = newState(selected);
  }
  else if (key === 'resetBests' && state.phase === 'title') {
    const now = performance.now();
    if (now - resetArmedAt < RESET_CONFIRM_MS) {
      clearBests();
      resetArmedAt = -Infinity;
      screens.notice('Personal bests cleared', now + RESET_CONFIRM_MS);
    } else {
      resetArmedAt = now;
      screens.notice('Press K again to clear all personal bests', now + RESET_CONFIRM_MS);
    }
  }
  else if (key === 'scenery') applyScenery(SCENERIES[(SCENERIES.indexOf(scenery) + 1) % SCENERIES.length]);
  else if (key === 'mode' && state.phase === 'title') {
    selected = MODES[(MODES.indexOf(selected) + 1) % MODES.length];
    state = newState(selected);
  }
}

/** Starts (or continues with the next lap of) the title-screen demo, each lap in the next scenery. */
function startDemo(now: number): void {
  const s = createState((Math.random() * 2 ** 31) | 0, now, 'demo', 'easy');
  const look = SCENERIES[(SCENERIES.indexOf(scenery) + demoLap) % SCENERIES.length];
  world.setRoute(s.route, false, look);
  state = s;
  sound.reset();
  hud.reset();
  effects.reset();
  keyboard.clear();
  startRun(state, now);
  demoStoppedSince = null;
  demoLap += 1;
}

// Any key during the demo goes back to the title screen, and does nothing else (capture phase,
// so the game's own key handlers never see it). Every key also resets the idle timer.
window.addEventListener(
  'keydown',
  (e) => {
    lastInputAt = performance.now();
    if (state.mode !== 'demo') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    demoLap = 0;
    restart(true, selected);
  },
  true,
);

/** Esc or the Echo Show's HOME button: back to the title screen from anywhere. */
function goToTitle(): void {
  if (state.phase !== 'title') restart(true);
}

/** Rebuilds the world straight away on the title screen; mid-run the next run picks it up. */
function applyScenery(next: string): void {
  if (!(SCENERIES as readonly string[]).includes(next)) return; // relay-test also sends 'city' etc.; ignore unknowns
  scenery = next as Scenery;
  if (state.phase === 'title') world.setRoute(state.route, state.mode === 'driveHome', scenery);
}

// Echo Show relay, only with ?topic=… so GitHub Pages visitors never post to the shared topic.
const topicParam = new URLSearchParams(location.search).get('topic');
const publishDrunk = topicParam !== null ? startRelay(topicParam || DEFAULT_TOPIC, applyScenery, goToTitle) : null;

// Keep the 1280x720 stage fitted to the window.
function fit(): void {
  const k = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  stage.style.transform = `translate(-50%, -50%) scale(${k})`;
}
window.addEventListener('resize', fit);
fit();

const TICK_MS = 1000 / CONFIG.tickHz;
let last = performance.now();
let acc = 0;
let fps = 60;
let prevTick: Snapshot | null = null; // the moving values before the latest tick, for smooth drawing

function frame(now: number): void {
  const dtMs = Math.min(250, now - last);
  last = now;
  fps = fps * 0.95 + (1000 / Math.max(1, dtMs)) * 0.05;

  if (state.phase === 'playing') {
    acc += dtMs;
    // Sim time trails real time by up to one tick; each tick takes the key events up to its own time.
    let simNow = now - acc;
    while (acc >= TICK_MS && state.phase === 'playing') {
      simNow += TICK_MS;
      prevTick = snapshot(state);
      step(state, keyboard.drain(simNow), TICK_MS / 1000, simNow);
      acc -= TICK_MS;
    }
  } else if (state.phase === 'crashing' || state.phase === 'arriving') {
    // Cutscene (head-on crash or homecoming): the sim only waits it out; Enter skips it.
    acc = 0;
    keyboard.clear();
    step(state, [], 0, now);
  } else {
    acc = 0;
    // Practice on the title screen: the role is whoever pressed one of their keys last.
    if (state.phase === 'title' && selected === 'practice') {
      for (const ev of keyboard.drain(now)) if (ev.down) practiceRole = ROLE_OF[ev.action];
    }
    if (state.phase !== 'paused') keyboard.clear();
  }

  if (state.phase === 'title') {
    if (now - lastInputAt > CONFIG.bot.demoIdleMs) startDemo(now);
  } else if (state.mode === 'demo') {
    // Next lap at the end of the road, or if the car is ever stuck (it shouldn't be).
    demoStoppedSince = state.car.speed < 1 ? (demoStoppedSince ?? now) : null;
    if (state.car.z > state.route.length - 60 || (demoStoppedSince !== null && now - demoStoppedSince > CONFIG.bot.demoStuckMs)) startDemo(now);
  }

  if (calibration.update(state.phase === 'calibrate', now)) restart(false);

  // Draw partway between the last two ticks (acc / TICK_MS of the way), so motion is smooth at any refresh rate.
  drawInterpolated(state, prevTick, acc / TICK_MS, () => world.render(state, now));
  sound.update(state, world.fx, now);
  publishDrunk?.(state.phase === 'playing' || state.phase === 'paused' ? drunkenness(state.sync) : 0, now);
  effects.update(state, now);
  hud.setVisible(state.phase === 'playing' || state.phase === 'paused'); // the demo shows the full HUD too
  tutorial.update(state, now);
  hud.update(state, world.fx, now, fps, state.mode === 'tutorial' ? tutorial.wanted() : []);
  if (state.phase === 'ended' && bestFor !== state) {
    bestFor = state;
    best = recordRun(state);
  }
  screens.update(state, selected, scenery, world.scenery, best, now, practiceRole);
  hud.scenery = world.scenery;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
