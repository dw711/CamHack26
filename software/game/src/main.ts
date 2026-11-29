// Fixed 60 Hz sim loop -> render + HUD. Render and HUD only read the state.

import './style.css';
import { Sound } from './audio/audio';
import { Hud } from './hud/hud';
import { Keyboard, type DebugKey } from './input/keyboard';
import { Effects } from './render/effects';
import { drawInterpolated, snapshot, type Snapshot } from './render/interpolate';
import { HAZARD_NAME, SCENERIES, World, type Scenery } from './render/scene';
import type { Relay } from './echo/relay';
import { drunkenness } from './sim/drunk';
import { Calibration } from './screens/calibration';
import { Screens, type MenuAction, type TitleInfo, type TitleTag } from './screens/screens';
import type { ObstacleKind } from './sim/state';
import { Tutorial } from './screens/tutorial';
import { CONFIG } from './sim/config';
import { createState, skipCutscene, startRun, step } from './sim/sim';
import type { Difficulty, GameState, Mode } from './sim/state';

const stage = document.getElementById('stage')!;
const canvas = document.getElementById('game') as HTMLCanvasElement;

const world = new World(canvas);
const effects = new Effects(stage, canvas);
const hud = new Hud(stage);
const screens = new Screens(stage, (action) => menu(action), (pick) => titlePick(pick));
const tutorial = new Tutorial(stage);
let selected: Mode = 'tutorial'; // new players should start here
let difficulty: Difficulty = 'easy'; // first-timers and judges get Easy; H on the title screen switches
let scenery: Scenery = 'forest'; // picked on the Echo Show (public/radio.html) or with V
// Title-screen demo: after CONFIG.bot.demoIdleMs with no input, the car drives itself (sim/bot.ts).
let lastInputAt = performance.now();
let demoLap = 0;
let demoStoppedSince: number | null = null;

const sound = new Sound();
const MODES: Mode[] = ['driveHome', 'endless', 'tutorial'];

let state: GameState = newState();
const keyboard = new Keyboard(onDebug);
const calibration = new Calibration(stage, keyboard);
// Audio may only start after a user gesture; any key counts.
window.addEventListener('keydown', () => sound.unlock());

// Dev only: lets the console (and test scripts) inspect the live state.
if (import.meta.env.DEV) Object.assign(window, { __state: () => state, __world: world });

function newState(mode: Mode = selected): GameState {
  const s = createState((Math.random() * 2 ** 31) | 0, performance.now(), mode, difficulty);
  buildWorld(s, mode === 'driveHome', scenery);
  return s;
}

/** Builds the 3D world for this run's road, then gives the sim the solid roadside props to collide with. */
function buildWorld(s: GameState, showHome: boolean, look: Scenery): void {
  world.setRoute(s.route, showHome, look);
  s.route.props = world.props;
  s.route.walls = world.walls;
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

/** Mouse on the title: click a mode to select it, click it again to start; CONTROLS opens the popup. */
function titlePick(pick: Mode | 'controls'): void {
  if (state.phase !== 'title') return;
  if (pick === 'controls') screens.showControls = true;
  else if (pick === selected) onDebug('start');
  else {
    selected = pick;
    state = newState(selected);
  }
}

const HAZARD_ACTION: Record<ObstacleKind, string> = { pothole: 'STEER AROUND', cones: 'STEER AROUND', tree: 'STEER AROUND', car: 'BRAKE OR PASS', oncoming: 'STAY LEFT' };
const WEATHER: Record<Scenery, string> = { forest: 'STORM', snow: 'SNOW', mountain: 'RAIN', desert: 'DUST', city: 'RAIN' };

/** Boot lines and hazard tags for the title's live view (up to 3 hazards within 200 m). */
function titleInfo(): TitleInfo {
  const car = state.car;
  const tags: TitleTag[] = [];
  const ahead = state.route.obstacles.filter((o) => o.z - car.z > 0 && o.z - car.z < 200).sort((a, b) => a.z - b.z);
  for (const o of ahead) {
    if (tags.length === 3) break;
    const p = world.projectObstacle(o);
    if (!p.visible) continue;
    tags.push({ ...p, line1: `${HAZARD_NAME[world.scenery][o.kind]} ${Math.round(o.z - car.z)} M`, line2: HAZARD_ACTION[o.kind], danger: o.kind === 'oncoming' });
  }
  if (!tags.length) tags.push({ x: 0.5, y: 0.4, w: 0, line1: 'ROUTE CLEAR', line2: '', danger: false });
  const routeText = state.mode === 'endless' ? 'ROUTE: ENDLESS' : state.mode === 'tutorial' ? 'ROUTE: PRACTICE ROAD' : `ROUTE ${(state.route.length / 1000).toFixed(1)} KM LOADED`;
  const hazards = state.mode === 'endless' ? 'LIVE' : String(state.route.obstacles.length);
  return { routeText, hazards, radio: relay ? relay.isConnected() : null, tags, weather: WEATHER[world.scenery] };
}

function onDebug(key: DebugKey): void {
  // The controls popup on the title swallows Enter and Esc so they just close it.
  if (screens.showControls && (key === 'start' || key === 'title' || key === 'controls')) {
    screens.showControls = false;
    return;
  }
  // Pause menu (Esc or P in a run): Esc/P resume, Up/Down + Enter pick an item, R restart, C controls, T rain, N sound, M quit to title.
  // Arrows move the highlight; Enter picks the highlighted item (RESUME unless the arrows moved it).
  if (state.phase === 'paused' && (key === 'modeNext' || key === 'modePrev')) return screens.movePause(key === 'modeNext' ? 1 : -1);
  if (state.phase === 'paused' && key === 'start') return menu(screens.pauseAction());
  if (state.phase === 'paused' && (key === 'title' || key === 'pause')) return menu('resume');
  if (state.phase === 'paused' && key === 'mode') return menu('title');
  if (state.phase === 'playing' && key === 'title') return pause();
  if (key === 'controls' && (state.phase === 'title' || state.phase === 'paused')) screens.showControls = true;
  else if (key === 'ambience') sound.toggleAmbience();
  else if (key === 'start') {
    if (state.phase === 'crashing' || state.phase === 'arriving') skipCutscene(state);
    else if (state.phase === 'title') {
      // Tutorial teaches the keys itself; the other modes get the key check first.
      if (selected === 'tutorial') restart(false, selected);
      else {
        restart(true, selected);
        state.phase = 'calibrate';
      }
    } else if (state.phase === 'calibrate') restart(false);
    else if (state.phase === 'ended' && screens.crashOpen) screens.crashOpen = false; // crash card: on to the score
    else if (state.phase === 'ended') restart(true);
    else if (state.mode === 'tutorial' && tutorial.finished) {
      selected = 'driveHome';
      restart(false, 'driveHome');
    }
  } else if (key === 'title') goToTitle();
  else if (key === 'restart') restart(false);
  else if (key === 'pause' && state.phase === 'playing') pause();
  else if (key === 'projector') effects.projector = !effects.projector;
  else if (key === 'overlay') hud.showDebug = !hud.showDebug;
  else if (key === 'mute') sound.toggleMute();
  else if (key === 'difficulty' && state.phase === 'title') {
    difficulty = difficulty === 'easy' ? 'hard' : 'easy';
    state = newState(selected);
  }
  else if (key === 'scenery') stepScenery(1);
  else if (key === 'sceneryNext' && state.phase === 'title') stepScenery(1);
  else if (key === 'sceneryPrev' && state.phase === 'title') stepScenery(-1);
  else if ((key === 'mode' || key === 'modeNext') && state.phase === 'title') stepMode(1);
  else if (key === 'modePrev' && state.phase === 'title') stepMode(-1);
}

/** Title screen: select the next (dir 1) or previous (dir -1) mode, wrapping round. */
function stepMode(dir: 1 | -1): void {
  selected = MODES[(MODES.indexOf(selected) + dir + MODES.length) % MODES.length];
  state = newState(selected);
}

/** Pick the next (dir 1) or previous (dir -1) scenery, wrapping round. */
function stepScenery(dir: 1 | -1): void {
  applyScenery(SCENERIES[(SCENERIES.indexOf(scenery) + dir + SCENERIES.length) % SCENERIES.length]);
}

function pause(): void {
  state.phase = 'paused';
}

/** Pause menu actions, from its keys or a click on the item. */
function menu(action: MenuAction): void {
  if (state.phase !== 'paused') return;
  if (action === 'resume') {
    // Keys held across the pause would be rated against stale times.
    keyboard.releaseAll();
    keyboard.clear();
    state.phase = 'playing';
    last = performance.now();
  } else if (action === 'restart') restart(false);
  else if (action === 'controls') screens.showControls = true;
  else if (action === 'rain') sound.toggleAmbience();
  else if (action === 'sound') sound.toggleMute();
  else if (action === 'title') restart(true);
}

/** Esc on the end and calibration screens: back to the title screen. */
function goToTitle(): void {
  lastInputAt = performance.now();
  if (state.phase !== 'title' || state.mode === 'demo') restart(true);
}

/** Picks a scenery (V or the Echo Show): shown at once on the title screen, otherwise from the next run. */
function applyScenery(next: string): void {
  if (!(SCENERIES as readonly string[]).includes(next)) return; // relay-test also sends 'city' etc.; ignore unknowns
  scenery = next as Scenery;
  lastInputAt = performance.now();
  // A pick on the Echo Show during the demo ends it: back to the title, in the new scenery.
  if (state.mode === 'demo') return exitDemo();
  // Only the title screen rebuilds the world; mid-run the next run picks it up (never swap scenery under a driver).
  if (state.phase === 'title') buildWorld(state, state.mode === 'driveHome', scenery);
}

/** Starts (or continues with the next lap of) the title-screen demo, each lap in the next scenery. */
function startDemo(now: number): void {
  const s = createState((Math.random() * 2 ** 31) | 0, now, 'demo', 'easy');
  buildWorld(s, false, SCENERIES[(SCENERIES.indexOf(scenery) + demoLap) % SCENERIES.length]);
  state = s;
  sound.reset();
  hud.reset();
  effects.reset();
  keyboard.clear();
  screens.showControls = false;
  startRun(state, now);
  demoStoppedSince = null;
  demoLap += 1;
}

function exitDemo(): void {
  demoLap = 0;
  restart(true, selected); // the picked scenery comes back
}

// Any key or click during the demo goes back to the title screen and does nothing else (capture
// phase, so the game's own handlers never see it). Every input also resets the idle timer.
for (const type of ['keydown', 'pointerdown'] as const) {
  window.addEventListener(
    type,
    (e) => {
      lastInputAt = performance.now();
      if (state.mode !== 'demo') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      exitDemo();
    },
    true,
  );
}

// Echo Show relay, only with ?topic=… so GitHub Pages visitors never post to the shared topic.
// Loaded on demand, so visitors without ?topic= don't download the MQTT library.
const params = new URLSearchParams(location.search);
const topicParam = params.get('topic');
// The game owns the scenery and rain state; the Show only displays what it is told, so they can't drift apart.
let sentScenery: Scenery | null = null; // what the Echo Show was last told the world looks like
let sentRainOn: boolean | null = null; // and whether rain/thunder sound is on (T or the Show's RAIN button)
let relay: Relay | null = null;
if (topicParam !== null) {
  void import('./echo/relay').then(({ startRelay, DEFAULT_TOPIC, DEFAULT_BROKER }) => {
    relay = startRelay(topicParam || DEFAULT_TOPIC, {
      scenery: applyScenery,
      ambience: () => sound.toggleAmbience(),
      hello: () => { sentScenery = null; sentRainOn = null; }, // the frame loop resends both
    }, params.get('broker') || DEFAULT_BROKER);
  });
}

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
    if (state.phase !== 'paused') keyboard.clear();
  }

  if (state.phase === 'title') {
    if (now - lastInputAt > CONFIG.bot.demoIdleMs && !screens.showControls) startDemo(now);
  } else if (state.mode === 'demo') {
    // Next lap at the end of the road, or if the car is ever stuck (it shouldn't be).
    demoStoppedSince = state.car.speed < 1 ? (demoStoppedSince ?? now) : null;
    if (state.car.z > state.route.length - 60 || (demoStoppedSince !== null && now - demoStoppedSince > CONFIG.bot.demoStuckMs)) startDemo(now);
  }

  if (calibration.update(state.phase === 'calibrate', now)) restart(false);

  // Draw partway between the last two ticks (acc / TICK_MS of the way), so motion is smooth at any refresh rate.
  // Title and end screens: the scene is dithered; on the title the canvas sits in the live box.
  world.dither = state.phase === 'title' || state.phase === 'ended';
  stage.classList.toggle('on-title', state.phase === 'title');
  stage.classList.toggle('on-end', state.phase === 'ended');
  stage.dataset.scenery = world.scenery;
  drawInterpolated(state, prevTick, acc / TICK_MS, () => world.render(state, now));
  if (state.phase === 'title') screens.updateTitle(titleInfo(), world.scenery);
  sound.update(state, world.fx, now);
  relay?.publishDrunk(state.phase === 'playing' || state.phase === 'paused' ? drunkenness(state.sync) : 0, now);
  if (relay && world.scenery !== sentScenery) relay.publishScenery((sentScenery = world.scenery)); // the radio plays XMAS FM in the snow
  if (relay && !sound.ambienceMuted !== sentRainOn) relay.publishRain((sentRainOn = !sound.ambienceMuted));
  effects.update(state, now, world.fx.flash);
  hud.setVisible(state.phase === 'playing' || state.phase === 'paused');
  tutorial.update(state, now);
  hud.update(state, world.fx, now, fps, state.mode === 'tutorial' ? tutorial.wanted() : []);
  screens.update(state, selected, scenery, world.scenery, { rain: !sound.ambienceMuted, sound: !sound.muted });
  hud.scenery = world.scenery;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
