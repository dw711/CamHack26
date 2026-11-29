// three.js world: reads GameState, never writes it. PS1 look: 320x180, flat-shaded primitives.

import * as THREE from 'three';
import { CONFIG } from '../sim/config';
import { drunkenness, effectLevels } from '../sim/drunk';
import { makeRng } from '../sim/route';
import type { GameState, Obstacle, ObstacleKind, Prop, Route, Wall } from '../sim/state';
import { CrashScene } from './crash';
import { buildScenery } from './scenery';
import { Homecoming, homeTimeline, SET, signTexture } from './homecoming';

export const RENDER_W = 320;
export const RENDER_H = 180;

const C = {
  fog: 0x1c2a25,
  ground: 0x111a16,
  road: 0x2a302d,
  line: 0x8a7f4e,
  edge: 0x3d4440,
  tree: 0x142019,
  tree2: 0x101a15,
  sodium: 0xf0a640,
  tail: 0xff3b2f,
  dash: 0x0e1311,
  trim: 0x26302c,
  black: 0x040605,
};

/** Driving environments the Echo Show (or the V key) can pick. Forest is the original look. */
export const SCENERIES = ['forest', 'snow', 'mountain', 'desert', 'city'] as const;
export type Scenery = (typeof SCENERIES)[number];

interface Precip { color: number; opacity: number; dx: number; dy: number; vx: number; vy: number; perKmh: number }
const RAIN: Precip = { color: 0xb7ccd2, opacity: 0.22, dx: -0.03, dy: -0.22, vx: 0, vy: 0.32, perKmh: 1 / 900 };
const SNOW: Precip = { color: 0xf2f6ff, opacity: 0.8, dx: 0.015, dy: -0.05, vx: 0.008, vy: 0.05, perKmh: 1 / 3000 };
const DUST: Precip = { color: 0xc8955a, opacity: 0.3, dx: 0.35, dy: -0.02, vx: 0.14, vy: 0.004, perKmh: 1 / 2500 };

interface Look {
  fog: number; ground: number; road: number; tree: number; lamp: number;
  gap: number; // chance a roadside slot is left empty
  precip: Precip;
  fogMul: number;
}
const LOOKS: Record<Scenery, Look> = {
  forest: { fog: C.fog, ground: C.ground, road: C.road, tree: C.tree, lamp: C.sodium, gap: 0.35, precip: RAIN, fogMul: 1 },
  snow: { fog: 0x5d6a73, ground: 0xdde6ec, road: 0x33393d, tree: 0x2f4a42, lamp: 0xffe6c0, gap: 0.4, precip: SNOW, fogMul: 1 },
  mountain: { fog: 0x262b34, ground: 0x2a2c2a, road: C.road, tree: 0x18241e, lamp: C.sodium, gap: 0.5, precip: RAIN, fogMul: 0.8 },
  desert: { fog: 0x4a3420, ground: 0x6b5232, road: 0x3a3530, tree: 0x3e4a26, lamp: C.sodium, gap: 0.8, precip: DUST, fogMul: 0.9 },
  city: { fog: 0x140a22, ground: 0x0c0a14, road: 0x1a1824, tree: 0x161226, lamp: 0x22e6ff, gap: 0.25, precip: RAIN, fogMul: 0.6 },
};
const NEON = [0xff2bd6, 0x22e6ff, 0xffd02b];

/** What each obstacle is called on screen, per scenery. The sim always records the forest names. */
const FOREST_NAMES: Record<ObstacleKind, string> = { pothole: 'POTHOLE', cones: 'ROADWORKS', car: 'SLOW CAR', oncoming: 'ONCOMING CAR', tree: 'FALLEN TREE' };
export const HAZARD_NAME: Record<Scenery, Record<ObstacleKind, string>> = {
  forest: FOREST_NAMES,
  snow: { ...FOREST_NAMES, pothole: 'BLACK ICE', tree: 'SNOWDRIFT' },
  mountain: { ...FOREST_NAMES, tree: 'ROCKFALL' },
  desert: { ...FOREST_NAMES, tree: 'SAND DRIFT' },
  city: { ...FOREST_NAMES, pothole: 'OPEN MANHOLE', tree: 'BARRIER' },
};

/** Renames a sim cause label (forest name, e.g. "FALLEN TREE") to the scenery's name. */
export function hazardLabel(cause: string, scenery: Scenery): string {
  const kind = (Object.keys(FOREST_NAMES) as ObstacleKind[]).find((k) => FOREST_NAMES[k] === cause);
  return kind ? HAZARD_NAME[scenery][kind] : cause;
}

const SAMPLE_M = 2;
const FLASH_SKY = new THREE.Color(0xe2ecf2);
// Lightning: a full-brightness strike, a short dip, a second flicker, then a fade. 0..1 over FLASH_MS.
const FLASH_MS = 380;
function flashLevel(t: number): number {
  if (t < 0 || t >= FLASH_MS) return 0;
  if (t < 90) return 1;
  if (t < 140) return 0.2;
  if (t < 260) return 0.8;
  return 0.8 * (1 - (t - 260) / (FLASH_MS - 260));
}

/** Road centreline: position and heading every 2 m, integrated from chunk curvature. */
class Centreline {
  xs: number[] = [];
  zs: number[] = [];
  hs: number[] = [];
  constructor(route: Route, private start = -80) {
    let x = 0;
    let z = 0;
    let h = 0;
    // Walk backwards first so there is road behind the start line.
    const n = Math.ceil((route.chunks.length * 100 - start) / SAMPLE_M);
    for (let i = 0; i <= n; i++) {
      const s = start + i * SAMPLE_M;
      this.xs.push(x);
      this.zs.push(z);
      this.hs.push(h);
      const c = s < 0 ? 0 : (route.chunks[Math.floor(s / 100)]?.curvature ?? 0);
      h += c * SAMPLE_M;
      x += -Math.sin(h) * SAMPLE_M;
      z += -Math.cos(h) * SAMPLE_M;
    }
    // Shift so that s = 0 sits at the origin.
    const i0 = Math.round(-start / SAMPLE_M);
    const ox = this.xs[i0];
    const oz = this.zs[i0];
    for (let i = 0; i < this.xs.length; i++) {
      this.xs[i] -= ox;
      this.zs[i] -= oz;
    }
  }
  /** World position of (distance s, lateral offset x) and the heading there. */
  at(s: number, lateral = 0): { x: number; z: number; h: number } {
    const f = Math.max(0, Math.min(this.xs.length - 1.001, (s - this.start) / SAMPLE_M));
    const i = Math.floor(f);
    const t = f - i;
    const h = this.hs[i] + (this.hs[i + 1] - this.hs[i]) * t;
    const cx = this.xs[i] + (this.xs[i + 1] - this.xs[i]) * t;
    const cz = this.zs[i] + (this.zs[i + 1] - this.zs[i]) * t;
    // Right-hand vector for heading h (h = 0 looks down -Z).
    return { x: cx + Math.cos(h) * lateral, z: cz - Math.sin(h) * lateral, h };
  }
  get end(): number {
    return this.start + (this.xs.length - 1) * SAMPLE_M;
  }
}

function ribbon(line: Centreline, from: number, to: number, a: number, b: number, y: number, step = SAMPLE_M, dashOn = 0, dashOff = 0): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  let s = from;
  while (s < to) {
    const e = Math.min(to, s + (dashOn || step));
    const segs = Math.max(1, Math.ceil((e - s) / step));
    const base = pos.length / 3;
    for (let k = 0; k <= segs; k++) {
      const ss = s + ((e - s) * k) / segs;
      const p = line.at(ss, a);
      const q = line.at(ss, b);
      pos.push(p.x, y, p.z, q.x, y, q.z);
    }
    for (let k = 0; k < segs; k++) {
      const i = base + k * 2;
      idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    }
    s = e + dashOff;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// DoubleSide: ribbon winding depends on direction, and PS1 never cared about back faces anyway.
const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
const basic = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, fog: opacity >= 1, side: THREE.DoubleSide });

export interface RenderFx {
  flashUntil: number;
  flash: number; // 0..1 lightning brightness right now (scene light and the screen overlay)
  thunderIn: number | null; // seconds until the rumble, shown by the HUD
  thunderAt: number | null; // ms when the rumble starts, for the audio
}

export class World {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(62, RENDER_W / RENDER_H, 0.05, 400);
  private rig = new THREE.Group();
  private worldGroup = new THREE.Group();
  private line!: Centreline;
  private obstacleMeshes = new Map<number, THREE.Object3D>();
  private lampLights: THREE.PointLight[] = [];
  private lampPositions: THREE.Vector3[] = [];
  /** Solid roadside things placed by the last setRoute, for the sim to collide with (Route.props / walls). */
  props: Prop[] = [];
  walls: Wall[] = [];
  private hemi = new THREE.HemisphereLight(0x6a8a9a, 0x0a0f0d, 1.1);
  private fog = new THREE.FogExp2(C.fog, 0.02);
  private rain: THREE.LineSegments;
  private rainPos: Float32Array;
  private wheel = new THREE.Group();
  private speedNeedle = new THREE.Group();
  private revNeedle = new THREE.Group();
  private stick = new THREE.Group();
  private wipers: THREE.Group[] = [];
  private nextFlash = 4000;
  private thunderAt: number | null = null;
  // Camera inertia state (see CONFIG.camera). Reset by setRoute so a new run starts level.
  // Ground that follows the car, so the world has no edge however far Endless goes.
  private ground: THREE.Mesh | null = null;
  private look: Look = LOOKS.forest;
  scenery: Scenery = 'forest'; // what the world is built with now (a pick mid-run waits for the next run)
  // Sky, peaks and mesas (scenery.ts): unfogged, and they follow the car like the ground.
  private horizon = new THREE.Group();
  private animateScenery: ((now: number, carS: number) => void) | undefined;
  // Head-on crash cinematic, and the cockpit meshes it hides while it plays.
  private crash = new CrashScene();
  private homecoming = new Homecoming();
  private cockpitParts: THREE.Object3D[] = [];
  private inertia = { ready: false, last: 0, yaw: 0, roll: 0, pitch: 0, prevYaw: 0, prevSpeed: 0 };
  readonly fx: RenderFx = { flashUntil: 0, flash: 0, thunderIn: null, thunderAt: null };
  /** Title and end screens: draw the scene dithered in the scenery's three duotone tones. */
  dither = false;
  private ditherTarget = new THREE.WebGLRenderTarget(RENDER_W, RENDER_H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private ditherScene = new THREE.Scene();
  private ditherCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private ditherMat = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, tones: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, gain: { value: 2 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // 4×4 ordered (Bayer) dither across three tones. Bright, saturated pixels (lamps, tail lights,
    // neon) and near-white ones (headlights) keep their real colour, so lights stay sharp.
    fragmentShader: `
      uniform sampler2D tScene; uniform vec3 tones[3]; uniform float gain; varying vec2 vUv;
      float bayer(vec2 p) {
        int i = int(mod(p.x, 4.0)) + int(mod(p.y, 4.0)) * 4;
        int m[16] = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
        return (float(m[i]) + 0.5) / 16.0;
      }
      void main() {
        vec3 c = pow(texture2D(tScene, vUv).rgb, vec3(1.0 / 2.2)); // the target holds linear colour
        float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
        float lum = dot(c, vec3(0.3, 0.59, 0.11));
        if ((mx > 0.85 && mx - mn > 0.45) || lum > 0.96) { gl_FragColor = vec4(c, 1.0); return; }
        float v = clamp(lum * gain, 0.0, 1.0) * 2.0 + bayer(gl_FragCoord.xy) - 0.5;
        int k = int(clamp(floor(v + 0.5), 0.0, 2.0));
        gl_FragColor = vec4(k == 0 ? tones[0] : k == 1 ? tones[1] : tones[2], 1.0);
      }`,
    depthTest: false,
    depthWrite: false,
  });

  constructor(canvas: HTMLCanvasElement) {
    // preserveDrawingBuffer so the HUD can copy strips for the screen-tear effect.
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(RENDER_W, RENDER_H, false);
    // Sky and fog share one colour, so distant road and trees fade into the sky
    // instead of showing up as lighter shapes against a darker sky.
    this.scene.background = new THREE.Color(C.fog);
    this.scene.fog = this.fog;
    this.scene.add(this.hemi, this.worldGroup, this.rig);
    this.rig.add(this.camera);

    // Headlights.
    const head = new THREE.SpotLight(0xefe2a8, 120, 90, 0.55, 0.5, 1);
    head.position.set(0, 0.7, 0);
    head.target.position.set(0, 0, -25);
    this.rig.add(head, head.target);

    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(C.sodium, 40, 30, 1.2);
      this.lampLights.push(l);
      this.scene.add(l);
    }

    const N = 420;
    this.rainPos = new Float32Array(N * 6);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    this.rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xb7ccd2, transparent: true, opacity: 0.22, fog: false }));
    const r = makeRng(7);
    for (let i = 0; i < N; i++) this.spawnDrop(i, r() * 8 - 4, r);
    this.rain.frustumCulled = false;
    this.camera.add(this.rain);

    this.buildCockpit();
    this.cockpitParts = this.camera.children.filter((c) => c !== this.rain);
    this.scene.add(this.crash.group, this.homecoming.group);

    this.scene.add(this.horizon);

    // Full-screen triangle for the dither pass.
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.ditherScene.add(new THREE.Mesh(tri, this.ditherMat));
  }

  /**
   * Where an obstacle is in the view, for the title's hazard tags: x, y and width as 0..1 of the
   * canvas, and whether it is in front of the camera and on screen. Call after render().
   */
  projectObstacle(o: Obstacle): { x: number; y: number; w: number; visible: boolean } {
    const at = (lat: number) => {
      const p = this.line.at(o.z, lat);
      return new THREE.Vector3(p.x, 0.6, p.z).project(this.camera);
    };
    const c = at(o.x);
    const w = Math.abs(at(o.x + o.w / 2).x - at(o.x - o.w / 2).x) / 2;
    const visible = c.z < 1 && Math.abs(c.x) <= 1 && Math.abs(c.y) <= 1;
    return { x: (c.x + 1) / 2, y: (1 - c.y) / 2, w, visible };
  }

  private spawnDrop(i: number, y: number, r: () => number = Math.random, x = (r() - 0.5) * 14): void {
    const z = -2.5 - r() * 12;
    const { dx, dy } = this.look.precip;
    this.rainPos.set([x, y, z, x + dx, y + dy, z], i * 6);
  }

  private buildCockpit(): void {
    const cam = this.camera;
    const add = (m: THREE.Object3D, x: number, y: number, z: number) => {
      m.position.set(x, y, z);
      cam.add(m);
      return m;
    };
    const darkM = basic(C.dash);
    const blackM = basic(C.black);
    const trimM = basic(C.trim);

    // Dashboard and its top edge.
    add(new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 0.7), darkM), 0, -0.62, -0.95);
    add(new THREE.Mesh(new THREE.BoxGeometry(3, 0.015, 0.02), trimM), 0, -0.37, -0.62);
    // A-pillars, roof, mirror with an air freshener.
    const pillarL = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.05), blackM), -0.78, 0.05, -0.8);
    pillarL.rotation.z = -0.28;
    const pillarR = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.05), blackM), 0.78, 0.05, -0.8);
    pillarR.rotation.z = 0.28;
    add(new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.05), blackM), 0, 0.44, -0.8);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, 0.02), basic(0x18221e)), 0, 0.33, -0.78);
    add(new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.05, 4), basic(0x4f6b33)), 0, 0.22, -0.76).rotation.x = Math.PI;

    // Octagonal steering wheel in front of the driver.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 4, 8), basic(0x070a09));
    rim.rotation.z = Math.PI / 8;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.03, 0.02), basic(0x0a0e0c));
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.02), trimM);
    this.wheel.add(rim, spoke, hub);
    this.wheel.rotation.x = -0.35;
    add(this.wheel, -0.06, -0.42, -0.55);

    // Two round gauges behind the wheel.
    const gauge = (x: number, needle: THREE.Group, color: number) => {
      add(new THREE.Mesh(new THREE.CircleGeometry(0.055, 10), basic(0x070a09)), x, -0.3, -0.86);
      add(new THREE.Mesh(new THREE.RingGeometry(0.052, 0.06, 10), basic(0x2e3a35)), x, -0.3, -0.859);
      const n = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.045, 0.002), basic(color));
      n.position.y = 0.02;
      needle.add(n);
      add(needle, x, -0.3, -0.855);
    };
    gauge(-0.15, this.speedNeedle, C.tail);
    gauge(0.03, this.revNeedle, C.sodium);

    // Gear stick on the driver's left (UK, right-hand drive).
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.22, 5), basic(0x060807));
    shaft.position.y = 0.11;
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.06), basic(0x2b3531));
    knob.position.y = 0.23;
    this.stick.add(shaft, knob);
    add(this.stick, -0.5, -0.72, -0.62);

    // Two wipers, pivoting from the bottom of the windscreen.
    for (const x of [-0.45, 0.1]) {
      const g = new THREE.Group();
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.55, 0.005), basic(0x050706));
      blade.position.y = 0.27;
      g.add(blade);
      add(g, x, -0.36, -0.7);
      this.wipers.push(g);
    }
  }

  setRoute(route: Route, showHome = true, scenery: Scenery = 'forest'): void {
    for (const c of [...this.worldGroup.children]) {
      this.worldGroup.remove(c);
      c.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    }
    this.obstacleMeshes.clear();
    this.inertia.ready = false;
    this.crash.stop();
    this.line = new Centreline(route);
    const L = this.line;
    const end = L.end - 2;
    const hw = CONFIG.roadHalfWidth;
    this.scenery = scenery;
    const look = (this.look = LOOKS[scenery]);
    const rainM = this.rain.material as THREE.LineBasicMaterial;
    rainM.color.setHex(look.precip.color);
    rainM.opacity = look.precip.opacity;
    for (let i = 0; i < this.rainPos.length / 6; i++) this.spawnDrop(i, Math.random() * 8 - 4);
    for (const l of this.lampLights) l.color.setHex(look.lamp);

    // 1200 m across is well past the camera's far plane (400 m); render() keeps it centred on the car.
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), lambert(look.ground));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    this.worldGroup.add(ground);
    this.ground = ground;
    this.worldGroup.add(new THREE.Mesh(ribbon(L, -80, end, -hw - 0.4, hw + 0.4, 0, 4), lambert(look.road)));
    this.worldGroup.add(new THREE.Mesh(ribbon(L, -80, end, -0.07, 0.07, 0.01, 1, 3, 4), basic(C.line)));
    this.worldGroup.add(new THREE.Mesh(ribbon(L, -80, end, -hw, -hw + 0.12, 0.01, 4), basic(C.edge)));
    this.worldGroup.add(new THREE.Mesh(ribbon(L, -80, end, hw - 0.12, hw, 0.01, 4), basic(C.edge)));

    // Roadside props and horizon for this scenery (render/scenery.ts).
    this.scene.remove(this.horizon);
    this.horizon.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
    // Collision: only keep props the car can actually reach (it can't go past CONFIG.verge).
    const props: Prop[] = [];
    const reach = CONFIG.verge + CONFIG.carHalfWidth;
    const solid = (z: number, x: number, r: number, name: string) => {
      if (Math.abs(x) - r < reach) props.push({ z, x, r, name });
    };
    const walls: Wall[] = [];
    const wall = (from: number, to: number, x: number, name: string, ends: boolean) => walls.push({ from, to, x, name, ends });
    const built = buildScenery(scenery, { group: this.worldGroup, at: (sd, lat) => L.at(sd, lat), end, hw, seed: route.seed, tree: look.tree, gap: look.gap, solid, wall });
    this.horizon = built.horizon;
    this.animateScenery = built.animate;
    this.scene.add(this.horizon);

    // Sodium streetlamps every 80 m on the left, with a pool of light.
    this.lampPositions = [];
    const poleM = basic(0x0a0f0d);
    const headM = basic(look.lamp);
    const poolM = basic(look.lamp, 0.12);
    for (let s = 40; s < end; s += 80) {
      const p = L.at(s, -hw - 1.2);
      solid(s, -hw - 1.2, 0.2, 'A LAMP POST');
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.BoxGeometry(0.15, 6, 0.15), poleM);
      pole.position.y = 3;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.12), poleM);
      arm.position.set(0.8, 6, 0);
      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.15, 0.3), headM);
      bulb.position.set(1.5, 5.9, 0);
      lamp.add(pole, arm, bulb);
      lamp.position.set(p.x, 0, p.z);
      lamp.rotation.y = p.h;
      this.worldGroup.add(lamp);
      const pool = new THREE.Mesh(new THREE.CircleGeometry(3.2, 8), poolM);
      const q = L.at(s, -hw + 0.6);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(q.x, 0.02, q.z);
      this.worldGroup.add(pool);
      this.lampPositions.push(new THREE.Vector3(q.x, 5.6, q.z));
    }

    this.props = props.sort((a, b) => a.z - b.z);
    this.walls = walls;

    // Home: a lit cottage at the end of the route (Drive Home only).
    if (showHome) this.addHome(route);
  }

  private addHome(route: Route): void {
    const L = this.line;
    const hw = CONFIG.roadHalfWidth;
    const home = new THREE.Group();
    const hp = L.at(route.length + 12, -hw - 7);
    const body = new THREE.Mesh(new THREE.BoxGeometry(6, 3.5, 5), lambert(0x2a2620));
    body.position.y = 1.75;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 2.4, 4), lambert(0x1a1512));
    roof.position.y = 4.7;
    roof.rotation.y = Math.PI / 4;
    const win = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 0.05), basic(0xf6d27a));
    win.position.set(1.2, 1.9, 2.53);
    home.add(body, roof, win);
    // Make home easy to spot from the road: a second window, a lit porch and a HOME sign at the gate.
    // (The homecoming cutscene then reveals it was never home at all.)
    const win2 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1, 0.05), basic(0xf6d27a));
    win2.position.set(-1.6, 1.9, 2.53);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 0.05), basic(0x3a2614));
    door.position.set(-0.1, 1, 2.53);
    const porch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.2, 0.2), basic(0xffe2a0));
    porch.position.set(-0.1, 2.3, 2.62);
    const porchLight = new THREE.PointLight(0xffd890, 25, 14, 1.4);
    porchLight.position.set(-0.1, 2.3, 3.4);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), lambert(0x2a2018));
    post.position.set(2.6, 0.8, 4.6);
    const tex = signTexture('HOME');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.45), tex ? new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }) : basic(0xf0c060));
    sign.position.set(2.6, 1.7, 4.62);
    home.add(win2, door, porch, porchLight, post, sign);
    home.position.set(hp.x, 0, hp.z);
    home.rotation.y = hp.h + Math.PI / 2;
    this.worldGroup.add(home);
  }

  private makeObstacle(o: Obstacle): THREE.Object3D {
    const g = new THREE.Group();
    // Reflectors and lights use unfogged-bright basic materials so hazards read through the storm.
    const reflector = basic(0xff7a1a);
    const sc = this.scenery;
    if (o.kind === 'pothole' && sc === 'snow') {
      // Black ice: a glossy pale patch wider than a pothole, with a bright glint.
      const ice = new THREE.Mesh(new THREE.CircleGeometry(1, 9), basic(0x9fd4f0, 0.55));
      ice.rotation.x = -Math.PI / 2;
      ice.scale.set(1.4, 0.8, 1);
      ice.position.y = 0.02;
      const glint = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.06), basic(0xffffff, 0.8));
      glint.rotation.set(-Math.PI / 2, 0, 0.5);
      glint.position.y = 0.03;
      g.add(ice, glint);
    } else if (o.kind === 'pothole' && sc === 'city') {
      // Open manhole: black hole, orange warning ring, the lifted lid beside it.
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 0.02, 10), basic(0x020203));
      hole.position.y = 0.015;
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.66, 10), basic(0xff7a1a));
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.03;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.06, 10), lambert(0x3a3a44));
      lid.position.set(0.9, 0.04, 0.3);
      g.add(hole, ring, lid);
    } else if (o.kind === 'pothole') {
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.02, 7), basic(0x050706));
      hole.position.y = 0.015;
      const sheen = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.62, 7), basic(0x9fb6bd, 0.35));
      sheen.rotation.x = -Math.PI / 2;
      sheen.position.y = 0.03;
      g.add(hole, sheen);
    } else if (o.kind === 'cones') {
      // A diagonal line of roadworks cones closing the lane, with a flashing lamp on the end one.
      const coneGeo = new THREE.ConeGeometry(0.22, 0.7, 6);
      const bandGeo = new THREE.CylinderGeometry(0.13, 0.16, 0.12, 6);
      for (let k = 0; k < 4; k++) {
        const x = -o.w / 2 + (k * o.w) / 3;
        // Cone and its band move together when knocked flying.
        const piece = new THREE.Group();
        const cone = new THREE.Mesh(coneGeo, basic(0xff6a10));
        cone.position.y = 0.35;
        const band = new THREE.Mesh(bandGeo, basic(0xf2f2f2));
        band.position.y = 0.42;
        piece.add(cone, band);
        piece.position.set(x, 0, k * 1.2);
        piece.name = 'cone';
        piece.userData.base = piece.position.clone();
        piece.userData.k = k;
        g.add(piece);
      }
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), basic(0xffc030));
      lamp.position.set(-o.w / 2, 0.82, 0);
      lamp.name = 'blink';
      g.add(lamp);
    } else if (o.kind === 'tree' && (sc === 'snow' || sc === 'desert')) {
      // Snowdrift / sand drift: a low lumpy mound across the lane.
      const colour = sc === 'snow' ? 0xe8f0f6 : 0xb08850;
      const mound = lambert(colour);
      for (let k = 0; k < 4; k++) {
        const lump = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 + (k % 2) * 0.3, 0), mound);
        lump.scale.set(1.2, 0.45, 0.9);
        lump.position.set(-o.w / 2 + 0.3 + (k * (o.w + 0.2)) / 3, 0.2, ((k * 7) % 3) * 0.25);
        g.add(lump);
      }
      if (sc === 'desert') {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), lambert(0x6a5038));
        rock.position.set(o.w / 2, 0.25, 0.6);
        g.add(rock);
      }
    } else if (o.kind === 'tree' && sc === 'mountain') {
      // Rockfall: a spill of boulders.
      const stone = lambert(0x5a5e62);
      for (let k = 0; k < 5; k++) {
        const size = 0.45 + ((k * 13) % 5) * 0.12;
        const b = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), stone);
        b.position.set(-o.w / 2 + (k * o.w) / 4, size * 0.7, ((k * 5) % 3) * 0.4 - 0.4);
        b.rotation.set(k, k * 2, 0);
        g.add(b);
      }
    } else if (o.kind === 'tree' && sc === 'city') {
      // Barrier: red/white striped boards on two legs, with a flashing lamp on top.
      for (let k = 0; k < 6; k++) {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry((o.w + 0.6) / 6, 0.3, 0.08), basic(k % 2 ? 0xf2f2f2 : 0xe0201a));
        stripe.position.set(-(o.w + 0.6) / 2 + ((k + 0.5) * (o.w + 0.6)) / 6, 0.75, 0);
        g.add(stripe);
      }
      for (const x of [-o.w / 2, o.w / 2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.75, 0.4), lambert(0x22222a));
        leg.position.set(x, 0.38, 0);
        g.add(leg);
      }
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), basic(0xffc030));
      lamp.position.set(o.w / 2, 1.0, 0);
      lamp.name = 'blink';
      g.add(lamp);
    } else if (o.kind === 'tree') {
      const trunk = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.6, 0.45, 0.45), lambert(0x4a3826));
      trunk.position.y = 0.25;
      trunk.rotation.y = 0.12;
      const top = new THREE.Mesh(new THREE.BoxGeometry(o.w + 0.6, 0.05, 0.47), basic(0x6a5236));
      top.position.y = 0.48;
      top.rotation.y = 0.12;
      const branch = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 5), lambert(0x1d3326));
      branch.rotation.z = Math.PI / 2;
      branch.position.set(o.w / 2 + 0.6, 0.55, 0);
      g.add(trunk, top, branch);
    } else {
      const paint = (sc === 'desert' ? [0x8a6a44, 0x6e5a3e, 0x9a8466, 0x5a4a38] : [0x3a4a6a, 0x6a2a24, 0x5a5a52, 0x2a4a3a])[o.id % 4];
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 4), lambert(paint));
      body.position.y = 0.55;
      const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2), lambert(0x15191a));
      cabin.position.set(0, 1.2, 0.2);
      g.add(body, cabin);
      if (sc === 'snow') {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.1, 2.02), lambert(0xeef4f8));
        cap.position.set(0, 1.52, 0.2);
        g.add(cap);
      } else if (sc === 'city') {
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.4), basic(NEON[o.id % 2], 0.45));
        glow.rotation.x = -Math.PI / 2;
        glow.position.y = 0.04;
        g.add(glow);
      }
      const lampColor = o.kind === 'car' ? C.tail : 0xfff2c8;
      for (const x of [-0.65, 0.65]) {
        // Tail lights face us (+Z local); oncoming headlights are rotated to face us too.
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.05), basic(lampColor));
        l.position.set(x, 0.65, 2.02);
        const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.7), basic(lampColor, 0.25));
        glow.position.set(x, 0.65, 2.06);
        g.add(l, glow);
      }
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.03), basic(0xe8e0b0));
      plate.position.set(0, 0.42, 2.03);
      g.add(plate);
    }
    if (o.kind === 'tree') {
      // Reflective warning triangle in the road ahead of the fallen tree.
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.5, 3), reflector);
      tri.position.set(0, 0.25, 8);
      g.add(tri);
    }
    return g;
  }

  render(s: GameState, now: number): void {
    const L = this.line;
    const d = drunkenness(s.sync);
    const fx = effectLevels(d);
    const car = s.car;

    // Driver sits on the right of the car (UK right-hand drive).
    const p = L.at(car.z, car.x + 0.35);
    this.rig.position.set(p.x, 0, p.z);
    this.ground?.position.set(p.x, -0.02, p.z);
    const lean = this.updateInertia(p.h - car.heading, car.speed, now);
    this.rig.rotation.y = lean.yaw;

    const t = now / 1000;
    const hitAge = now - s.lastHitAt;
    const shakeMs = 250 + 350 * s.lastHitSeverity;
    const shake = hitAge < shakeMs ? (1 - hitAge / shakeMs) * (0.03 + 0.12 * s.lastHitSeverity) : 0;
    // Impact pitches the nose down for a moment, harder for bigger hits.
    const dip = hitAge < 300 ? Math.sin((hitAge / 300) * Math.PI) * 0.06 * s.lastHitSeverity : 0;
    const shudder = car.lugging ? 0.006 : 0;
    this.camera.position.set((Math.random() - 0.5) * shake, 1.15 + (Math.random() - 0.5) * (shake + shudder), 0);
    this.camera.rotation.set(
      -0.04 - dip + lean.pitch,
      0,
      (fx.rollDeg * Math.PI) / 180 * Math.sin(t * 0.7) + (Math.random() - 0.5) * shake * 0.5 + lean.roll,
    );

    // Crash (head-on, or a tree/post/rock face): cut to the chase camera (render/crash.ts) until the run is restarted.
    const wreck = s.headOn ?? s.propCrash;
    const crashing = wreck !== null;
    if (wreck && !this.crash.active) {
      const at = L.at(car.z, car.x);
      const kind = s.headOn ? 'headOn' : 'fixed';
      this.crash.start({ x: at.x, z: at.z, yaw: at.h - car.heading, speedKmh: wreck.speed, kind, roadSide: car.x > 0 ? -1 : 1 }, now);
    } else if (!crashing && this.crash.active) this.crash.stop();
    for (const c of this.cockpitParts) c.visible = !crashing;
    if (crashing) {
      // The camera sits in the rig, so take out the rig's turn and place the camera in world terms.
      this.rig.rotation.set(0, 0, 0);
      this.rig.updateMatrixWorld(true);
      this.camera.rotation.set(0, 0, 0);
      this.crash.update(now, this.camera, this.rig.position);
    }

    // Homecoming cutscene (Drive Home reached): once past the black card, film the pub car-park set.
    const moment = s.arrivedAt !== null ? homeTimeline(now - s.arrivedAt) : null;
    const onSet = !!moment && moment.shot !== 'drive' && moment.shot !== 'black';
    if (onSet) {
      for (const c of this.cockpitParts) c.visible = false;
      this.rig.position.copy(SET);
      this.rig.rotation.set(0, 0, 0);
      this.rig.updateMatrixWorld(true);
      this.camera.rotation.set(0, 0, 0);
      this.ground?.position.set(SET.x, -0.02, SET.z);
      this.homecoming.update(now - s.arrivedAt!, moment!, this.camera, this.rig.position);
    } else this.homecoming.group.visible = false;

    // Cockpit animation.
    this.wheel.rotation.z = -car.steer * 1.4;
    this.speedNeedle.rotation.z = 2.2 - (car.speed / 130) * 4.4;
    const [lo, hi] = CONFIG.gearBands[car.gear - 1];
    const rev = car.engineOn ? Math.min(1, Math.max(0.12, (car.speed - lo * 0.5) / (hi - lo * 0.5))) : 0;
    this.revNeedle.rotation.z = 2.2 - rev * 4.4;
    this.stick.rotation.x = [0.25, -0.25, 0.25, -0.25][car.gear - 1];
    this.stick.rotation.z = car.gear <= 2 ? 0.15 : -0.15;
    // Wipers sweep out of step as sync drops.
    this.wipers.forEach((w, i) => (w.rotation.z = 0.2 + 0.9 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * d * 2.2))));

    // Traffic. Meshes are made on first sight and dropped when the sim prunes the obstacle (Endless).
    const live = new Set<number>();
    for (const o of s.route.obstacles) {
      live.add(o.id);
      let m = this.obstacleMeshes.get(o.id);
      if (!m) {
        m = this.makeObstacle(o);
        this.obstacleMeshes.set(o.id, m);
        this.worldGroup.add(m);
      }
      const near = o.z > car.z - 20 && o.z < car.z + 260;
      m.visible = near;
      if (!near) continue;
      const hit = this.crashMotion(o, now);
      const q = L.at(o.z + hit.dz, o.x + hit.dx);
      m.position.set(q.x, 0, q.z);
      // Same-direction cars show their tail (+Z) to us; oncoming cars turn round.
      m.rotation.y = q.h + (o.kind === 'oncoming' ? Math.PI : 0) + hit.yaw;
      if (o.kind === 'cones') this.scatterCones(m, o, now);
      const blink = m.getObjectByName('blink');
      if (blink) blink.visible = Math.floor(now / 400) % 2 === 0;
    }

    for (const [id, m] of this.obstacleMeshes) {
      if (live.has(id)) continue;
      this.worldGroup.remove(m);
      m.traverse((c) => (c as THREE.Mesh).geometry?.dispose());
      this.obstacleMeshes.delete(id);
    }

    // Nearest lamps get the three real lights.
    const here = new THREE.Vector3(p.x, 0, p.z);
    const lamps = this.lampPositions
      .map((v) => ({ v, dist: v.distanceToSquared(here) }))
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 3);
    this.lampLights.forEach((l, i) => {
      const lp = lamps[i];
      if (lp) l.position.copy(lp.v);
      l.visible = !!lp;
    });

    // Storm: fog, rain and lightning follow d.
    this.fog.density = (0.014 + 0.035 * fx.storm) * this.look.fogMul;
    this.updateRain(fx.storm, car.speed);
    this.updateLightning(now, d);
    const flash = (this.fx.flash = flashLevel(now - (this.fx.flashUntil - FLASH_MS)));
    this.hemi.intensity = 1.1 + 11 * flash;
    this.fog.density *= 1 - 0.6 * flash; // the flash lights up the distance
    // Sky and fog change together, so the horizon never shows a seam, even in a flash.
    const sky = (this.scene.background as THREE.Color).setHex(this.look.fog).lerp(FLASH_SKY, flash);
    this.fog.color.copy(sky);

    if (onSet) this.fog.density = 0.02; // the set is small: keep the storm, lose the thick fog
    this.horizon.position.set(this.rig.position.x, 0, this.rig.position.z);
    this.animateScenery?.(now, car.z);
    if (this.dither) {
      const tones = CONFIG.duotone[this.scenery].tones;
      const col = new THREE.Color();
      tones.forEach((hex, i) => {
        col.setHex(hex, THREE.LinearSRGBColorSpace); // written to the screen as-is, so keep the sRGB values
        (this.ditherMat.uniforms.tones.value as THREE.Vector3[])[i].set(col.r, col.g, col.b);
      });
      this.ditherMat.uniforms.gain.value = CONFIG.ditherGain;
      this.ditherMat.uniforms.tScene.value = this.ditherTarget.texture;
      this.renderer.setRenderTarget(this.ditherTarget);
      this.renderer.render(this.scene, this.camera);
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.ditherScene, this.ditherCam);
    } else this.renderer.render(this.scene, this.camera);
  }

  /**
   * Camera inertia, drawing only. Smoothly follows the car's yaw, and works out the body's
   * lean (roll, outward in turns) and dip (pitch, nose down on the brakes) from the car's
   * sideways and forward acceleration. Uses real frame time, so it feels the same at any
   * refresh rate.
   */
  private updateInertia(targetYaw: number, speedKmh: number, now: number): { yaw: number; roll: number; pitch: number } {
    const ci = this.inertia;
    const k = CONFIG.camera;
    if (!ci.ready) Object.assign(ci, { ready: true, last: now, yaw: targetYaw, roll: 0, pitch: 0, prevYaw: targetYaw, prevSpeed: speedKmh });
    const dt = Math.min(0.1, (now - ci.last) / 1000);
    ci.last = now;
    if (dt > 0) {
      // Exponential smoothing: move a fraction of the way to the target each frame.
      const follow = (lag: number) => (lag > 0 ? 1 - Math.exp(-dt / lag) : 1);
      const clamp = (x: number, m: number) => Math.max(-m, Math.min(m, x));
      const v = speedKmh / 3.6;
      const sideAccel = v * ((targetYaw - ci.prevYaw) / dt); // m/s^2, + = force to the left
      const forwardAccel = (speedKmh - ci.prevSpeed) / 3.6 / dt; // m/s^2, + = speeding up
      // Turning left pushes the body right (outward), so roll right, and vice versa.
      const rollTarget = clamp(-sideAccel * k.rollPerAccel, k.maxRoll);
      // Braking tips the nose down (negative pitch looks down); accelerating lifts it slightly.
      const pitchTarget = clamp(forwardAccel * k.pitchPerAccel, k.maxPitch);
      ci.yaw += (targetYaw - ci.yaw) * follow(k.yawLagS);
      ci.roll += (rollTarget - ci.roll) * follow(k.leanLagS);
      ci.pitch += (pitchTarget - ci.pitch) * follow(k.leanLagS);
    }
    ci.prevYaw = targetYaw;
    ci.prevSpeed = speedKmh;
    return { yaw: ci.yaw, roll: ci.roll, pitch: ci.pitch };
  }

  /** How far a hit obstacle has been shoved (road metres) and turned, easing out over ~1 s. */
  private crashMotion(o: Obstacle, now: number): { dz: number; dx: number; yaw: number } {
    if (!o.hit || o.hitAt === undefined || o.kind === 'pothole' || o.kind === 'cones') return { dz: 0, dx: 0, yaw: 0 };
    const f = 1 - Math.exp(-((now - o.hitAt) / 1000) * 3);
    const v = (o.hitSpeed ?? 0) / 3.6;
    const side = o.hitSide ?? 1;
    if (o.kind === 'tree') return { dz: v * 0.05 * f, dx: 0, yaw: side * 0.35 * f };
    // Cars: shunted forward (rear-end) or back (head-on), pushed aside and spun a little.
    const dir = o.kind === 'oncoming' ? -1 : 1;
    return { dz: dir * v * 0.12 * f, dx: side * 1.2 * f, yaw: side * 0.6 * f };
  }

  /** Knocked cones fly forward and aside, tumble, and land. */
  private scatterCones(g: THREE.Object3D, o: Obstacle, now: number): void {
    const t = o.hit && o.hitAt !== undefined ? (now - o.hitAt) / 1000 : 0;
    const v = (o.hitSpeed ?? 0) / 3.6;
    const side = o.hitSide ?? 1;
    g.children.forEach((c) => {
      if (c.name !== 'cone') return;
      const base = c.userData.base as THREE.Vector3;
      const k = c.userData.k as number;
      if (t <= 0) {
        c.position.copy(base);
        c.rotation.set(0, 0, 0);
        return;
      }
      const fly = Math.min(t, 0.9); // airborne for 0.9 s, then rests where it landed
      const f = 1 - Math.exp(-fly * 2.5);
      const spread = 0.6 + ((k * 37) % 10) / 10;
      // Local -Z is the direction of travel.
      c.position.set(base.x + side * spread * (1.5 + v * 0.05) * f, Math.max(0, 3.2 * fly - 4.9 * fly * fly) * (0.4 + v * 0.02), base.z - v * 0.25 * f * spread);
      c.rotation.set(-f * (2 + k), 0, side * f * (1.6 + k * 0.4));
    });
  }

  private updateRain(storm: number, speedKmh: number): void {
    const count = Math.floor((this.rainPos.length / 6) * storm);
    this.rain.geometry.setDrawRange(0, count * 2);
    const pr = this.look.precip;
    const fall = pr.vy + speedKmh * pr.perKmh;
    const p = this.rainPos;
    for (let i = 0; i < count; i++) {
      const o = i * 6;
      p[o] += pr.vx;
      p[o + 3] += pr.vx;
      p[o + 1] -= fall;
      p[o + 4] -= fall;
      if (p[o + 1] < -4) this.spawnDrop(i, 4);
      else if (p[o] > 7) this.spawnDrop(i, p[o + 1], Math.random, -7); // dust blows off one side, back in the other
    }
    this.rain.geometry.attributes.position.needsUpdate = true;
  }

  private updateLightning(now: number, d: number): void {
    if (now > this.nextFlash) {
      this.fx.flashUntil = now + FLASH_MS;
      this.thunderAt = now + 1000 + Math.random() * 2500;
      this.nextFlash = now + (12000 - 8000 * d) * (0.6 + Math.random() * 0.8);
    }
    this.fx.thunderAt = this.thunderAt;
    if (this.thunderAt !== null) {
      const left = (this.thunderAt - now) / 1000;
      this.fx.thunderIn = left > 0 ? Math.ceil(left) : null;
      if (left <= -0.8) this.thunderAt = null;
    } else this.fx.thunderIn = null;
  }
}
