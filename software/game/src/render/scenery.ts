// Roadside props and horizon for each scenery. Built once per route; every repeated prop is one
// InstancedMesh so a 15 km Endless road stays cheap. Reads nothing from the sim except road shape.

import * as THREE from 'three';
import { makeRng } from '../sim/route';
import type { Scenery } from './scene';

type At = (s: number, lateral: number) => { x: number; z: number; h: number };

export interface SceneryKit {
  group: THREE.Group; // world props go here (cleared by setRoute)
  at: At; // road centreline: world position at distance s and lateral offset
  end: number; // last metre of road
  hw: number; // road half-width
  seed: number;
  tree: number; // roadside colour from LOOKS
  gap: number; // chance a roadside slot is empty, from LOOKS
  // Collision for the sim (Route.props / Route.walls): call these for every solid thing placed.
  solid: (s: number, lateral: number, r: number, name: string) => void; // a post, trunk, building...
  wall: (from: number, to: number, lateral: number, name: string, ends: boolean) => void; // runs along the road; lateral = face nearest the road
}

export interface SceneryBuild {
  horizon: THREE.Group; // follows the car: sky, peaks, mesas (unfogged)
  animate?: (now: number, carS: number) => void;
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true, side: THREE.DoubleSide });
const basic = (color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, side: THREE.DoubleSide });
const unfogged = (color: number) => new THREE.MeshBasicMaterial({ color, fog: false });

// Unit shapes, scaled per instance.
const CONE = new THREE.ConeGeometry(1, 1, 6);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BLOB = new THREE.IcosahedronGeometry(1, 0);
const ROCK = new THREE.DodecahedronGeometry(1, 0);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 6);
const BALL = new THREE.IcosahedronGeometry(1, 1);

const q = new THREE.Quaternion();
const e = new THREE.Euler();
/** Transform: position, yaw (plus optional pitch/roll), and per-axis scale. */
function tf(x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz = sx, rx = 0, rz = 0): THREE.Matrix4 {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, yaw, rz)), new THREE.Vector3(sx, sy, sz));
}

/** Collects instances of one shape + material, then adds them as a single InstancedMesh. */
class Batch {
  private mats: THREE.Matrix4[] = [];
  private cols: number[] = [];
  constructor(private geo: THREE.BufferGeometry, private mat: THREE.Material) {}
  add(m: THREE.Matrix4, color?: number): void {
    this.mats.push(m);
    if (color !== undefined) this.cols.push(color);
  }
  flush(group: THREE.Group): void {
    if (!this.mats.length) return;
    const im = new THREE.InstancedMesh(this.geo, this.mat, this.mats.length);
    const c = new THREE.Color();
    this.mats.forEach((m, i) => {
      im.setMatrixAt(i, m);
      if (this.cols.length) im.setColorAt(i, c.setHex(this.cols[i]));
    });
    group.add(im);
  }
}

/** A strip following the road between two edges given as [lateral, height]: flat ribbons, walls, slopes. */
function strip(at: At, from: number, to: number, a: [number, number], b: [number, number], step = 4): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  let k = 0;
  for (let s = from; s <= to; s += step, k++) {
    const p = at(s, a[0]);
    const r = at(s, b[0]);
    pos.push(p.x, a[1], p.z, r.x, b[1], r.z);
    if (k > 0) {
      const i = (k - 1) * 2;
      idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A rock face along the road with a jagged top: a wall at `lateral` whose height jumps every step. */
function jaggedWall(at: At, from: number, to: number, lateral: number, minH: number, maxH: number, r: () => number, step = 6): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  let k = 0;
  for (let s = from; s <= to; s += step, k++) {
    const p = at(s, lateral + (r() - 0.5) * 2);
    pos.push(p.x, -0.5, p.z, p.x, minH + r() * (maxH - minH), p.z);
    if (k > 0) {
      const i = (k - 1) * 2;
      idx.push(i, i + 2, i + 1, i + 1, i + 2, i + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g.toNonIndexed(); // separate faces so flat shading shows each slab
}

// ---- Canvas textures (made once, nearest-filtered for the PS1 look) ----

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  if (!g) return null;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const textCache = new Map<string, THREE.Texture | null>();
/** A glowing sign: text on a dark panel. */
function signTex(text: string, color: string, bg = '#0b0a12'): THREE.Texture | null {
  const key = `${text}|${color}|${bg}`;
  if (!textCache.has(key)) {
    textCache.set(key, canvasTexture(128, 48, (g) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, 128, 48);
      g.strokeStyle = color;
      g.lineWidth = 3;
      g.strokeRect(3, 3, 122, 42);
      g.font = 'bold 26px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.shadowColor = color;
      g.shadowBlur = 8;
      g.fillStyle = color;
      g.fillText(text, 64, 26);
    }));
  }
  return textCache.get(key)!;
}

let windowTex: THREE.Texture | null | undefined;
/** Tower-block windows: a grid where some are lit warm or cool. Used as an emissive map. */
function windows(): THREE.Texture | null {
  if (windowTex !== undefined) return windowTex;
  const r = makeRng(42);
  windowTex = canvasTexture(32, 64, (g) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 32, 64);
    for (let y = 2; y < 62; y += 5) {
      for (let x = 2; x < 30; x += 5) {
        const v = r();
        if (v < 0.42) continue;
        g.fillStyle = v < 0.6 ? '#ffd27a' : v < 0.75 ? '#7ad8ff' : v < 0.82 ? '#ff6ad5' : '#1b1a24';
        g.fillRect(x, y, 3, 3);
      }
    }
  });
  return windowTex;
}

// ---- Sky and horizon ----

function sky(horizon: THREE.Group, stars: boolean, moon: boolean): void {
  if (stars) {
    const r = makeRng(5);
    const pts: number[] = [];
    for (let i = 0; i < 500; i++) {
      const a = r() * Math.PI * 2;
      const el = 0.08 + r() * 1.2; // above the horizon
      pts.push(Math.cos(a) * Math.cos(el) * 340, Math.sin(el) * 340, Math.sin(a) * Math.cos(el) * 340);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    horizon.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.2, sizeAttenuation: false, fog: false })));
  }
  if (moon) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(11, 12), unfogged(0xeee8cc));
    m.position.set(140, 120, -270);
    m.lookAt(0, 0, 0);
    const halo = new THREE.Mesh(new THREE.CircleGeometry(20, 12), new THREE.MeshBasicMaterial({ color: 0xeee8cc, transparent: true, opacity: 0.12, fog: false, depthWrite: false }));
    halo.position.copy(m.position).multiplyScalar(1.01);
    halo.lookAt(0, 0, 0);
    horizon.add(halo, m);
  }
}

/** Mountain range ringing the horizon, with snow caps (the old peaks). */
function peaks(horizon: THREE.Group): void {
  const pr = makeRng(11);
  const rock = unfogged(0x15181e);
  const cap = unfogged(0x4a515e);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + pr() * 0.3;
    const dist = 200 + pr() * 140;
    const h = 60 + pr() * 90;
    const w = 70 + pr() * 60;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(w, h, 5), rock);
    peak.position.set(Math.sin(a) * dist, h / 2 - 2, Math.cos(a) * dist);
    const top = new THREE.Mesh(new THREE.ConeGeometry(w * 0.25, h * 0.25, 5), cap);
    top.position.y = h * 0.38;
    peak.add(top);
    horizon.add(peak);
  }
}

/** Desert mesas and buttes: flat-topped silhouettes on the horizon. */
function mesas(horizon: THREE.Group): void {
  const r = makeRng(23);
  const body = unfogged(0x2a1a10);
  const lip = unfogged(0x4a2e1a);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + r() * 0.4;
    const dist = 230 + r() * 110;
    const butte = r() < 0.4;
    const w = butte ? 18 + r() * 14 : 60 + r() * 70;
    const h = 22 + r() * 34;
    const m = new THREE.Mesh(butte ? new THREE.CylinderGeometry(w * 0.4, w * 0.55, h, 7) : new THREE.CylinderGeometry(w * 0.45, w * 0.6, h, 5), body);
    m.position.set(Math.sin(a) * dist, h / 2 - 2, Math.cos(a) * dist);
    m.rotation.y = r() * 6;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(w * (butte ? 0.41 : 0.46), w * (butte ? 0.41 : 0.46), 2, butte ? 7 : 5), lip);
    top.position.y = h / 2;
    m.add(top);
    horizon.add(m);
  }
}

// ---- Shared road details ----

function roadDetails(k: SceneryKit, shoulder: number | null): void {
  const { at, end, hw, group } = k;
  if (shoulder !== null) {
    const m = lambert(shoulder);
    group.add(new THREE.Mesh(strip(at, -80, end, [hw + 0.4, 0.006], [hw + 1.5, 0.006]), m));
    group.add(new THREE.Mesh(strip(at, -80, end, [-hw - 1.5, 0.006], [-hw - 0.4, 0.006]), m));
  }
  // Cat's eyes on the centre line: they catch the headlights.
  const eyes = new Batch(BOX, basic(0xfff1c2));
  for (let s = 6; s < end; s += 12) {
    const p = at(s, 0);
    eyes.add(tf(p.x, 0.02, p.z, p.h, 0.16, 0.04, 0.1));
  }
  eyes.flush(group);
}

/** A sign on a post, facing the oncoming driver. */
function signs(k: SceneryKit, every: number, lateral: number, plate: THREE.Texture | null, fallback: number, first = 120): void {
  const posts = new Batch(BOX, lambert(0x2a2d2f));
  const faces = new Batch(new THREE.PlaneGeometry(1, 1), plate ? new THREE.MeshBasicMaterial({ map: plate, side: THREE.DoubleSide }) : basic(fallback));
  for (let s = first; s < k.end; s += every) {
    const p = k.at(s, lateral);
    k.solid(s, lateral, 0.2, 'A ROAD SIGN');
    posts.add(tf(p.x, 1.1, p.z, p.h, 0.1, 2.2));
    faces.add(tf(p.x, 2.3, p.z, p.h, 1.6, 0.6));
  }
  posts.flush(k.group);
  faces.flush(k.group);
}

// ---- Per scenery ----

function pines(k: SceneryKit, opts: { sides: number[]; capped?: boolean; mixed?: boolean }): void {
  const { at, end, hw, group } = k;
  const r = makeRng(k.seed + 99);
  const body = new Batch(CONE, lambert(k.tree));
  const tier = new Batch(CONE, lambert(k.tree));
  const caps = new Batch(CONE, lambert(0xe8f0f6));
  const trunks = new Batch(BOX, lambert(0x2a2018));
  const blobs = new Batch(BLOB, lambert(0x1c2b1b));
  for (let s = -60; s < end; s += 4) {
    for (const side of opts.sides) {
      if (r() < k.gap) continue;
      const lat = side * (hw + 3 + r() * 22);
      const p = at(s, lat);
      const hgt = 6 + r() * 9;
      const kind = opts.mixed ? r() : 0;
      // Collide with the trunk and the dense middle of the branches, not the wispy outer skirt.
      k.solid(s, lat, kind > 0.8 ? 0.35 : hgt * 0.28 * 0.35, 'A TREE');
      if (kind > 0.8) {
        // Deciduous: a trunk and a lumpy round crown.
        trunks.add(tf(p.x, hgt * 0.2, p.z, 0, 0.35, hgt * 0.4));
        blobs.add(tf(p.x, hgt * 0.55, p.z, r() * 6, hgt * 0.32, hgt * 0.3, hgt * 0.32));
        continue;
      }
      const yaw = r() * 6;
      body.add(tf(p.x, hgt / 2, p.z, yaw, hgt * 0.28, hgt));
      if (kind > 0.55) tier.add(tf(p.x, hgt * 0.35, p.z, yaw + 0.5, hgt * 0.38, hgt * 0.55)); // two-tier pine: a wider skirt
      if (opts.capped) caps.add(tf(p.x, hgt * 0.83, p.z, yaw, hgt * 0.1, hgt * 0.36));
    }
  }
  for (const b of [body, tier, caps, trunks, blobs]) b.flush(group);
}

function forest(k: SceneryKit): SceneryBuild {
  const { at, end, hw, group } = k;
  const r = makeRng(k.seed + 7);
  pines(k, { sides: [-1, 1], mixed: true });
  roadDetails(k, 0x1a1d17);
  const bushes = new Batch(BLOB, lambert(0x17251a));
  const rocks = new Batch(ROCK, lambert(0x2f3631));
  const logs = new Batch(CYL, lambert(0x3a2a1c));
  for (let s = -40; s < end; s += 7) {
    const side = r() < 0.5 ? -1 : 1;
    const p = at(s, side * (hw + 2 + r() * 5));
    const sz = 0.5 + r() * 0.8;
    bushes.add(tf(p.x, sz * 0.4, p.z, r() * 6, sz, sz * 0.7));
    if (r() < 0.35) {
      const q2 = at(s + 3, side * (hw + 2.5 + r() * 10));
      const rs = 0.3 + r() * 0.6;
      rocks.add(tf(q2.x, rs * 0.4, q2.z, r() * 6, rs, rs * 0.8));
    }
    if (r() < 0.06) {
      const q3 = at(s, side * (hw + 7 + r() * 10));
      logs.add(tf(q3.x, 0.3, q3.z, q3.h + r(), 0.3, 4 + r() * 3, 0.3, 0, Math.PI / 2));
    }
  }
  // Wooden fence along some stretches on the right.
  const posts = new Batch(BOX, lambert(0x3b2c1e));
  const railM = lambert(0x4a3826);
  for (let start = 200; start < end - 150; start += 480) {
    k.wall(start, start + 120, hw + 2.6, 'THE FENCE', false);
    for (let s = start; s < start + 120; s += 3) {
      const p = at(s, hw + 2.6);
      posts.add(tf(p.x, 0.55, p.z, p.h, 0.12, 1.1));
    }
    group.add(new THREE.Mesh(strip(at, start, start + 120, [hw + 2.6, 0.75], [hw + 2.6, 0.9], 3), railM));
    group.add(new THREE.Mesh(strip(at, start, start + 120, [hw + 2.6, 0.4], [hw + 2.6, 0.52], 3), railM));
  }
  posts.flush(group);
  for (const b of [bushes, rocks, logs]) b.flush(group);
  signs(k, 420, hw + 1.6, signTex('DEER', '#1a1a1a', '#e0b52c'), 0xe0b52c);
  return { horizon: new THREE.Group() };
}

function snow(k: SceneryKit): SceneryBuild {
  const { at, end, hw, group } = k;
  const r = makeRng(k.seed + 13);
  pines(k, { sides: [-1, 1], capped: true });
  roadDetails(k, null);
  // Snow banks ploughed up along both edges.
  const bank = lambert(0xe2eaf0);
  for (const side of [-1, 1]) {
    group.add(new THREE.Mesh(strip(at, -80, end, [side * (hw + 0.4), 0.01], [side * (hw + 1.3), 0.5]), bank));
    group.add(new THREE.Mesh(strip(at, -80, end, [side * (hw + 1.3), 0.5], [side * (hw + 2.8), 0.05]), bank));
  }
  // Red-and-white snow poles marking the road edge.
  const poles = new Batch(BOX, lambert(0xf2f2f2));
  const tops = new Batch(BOX, basic(0xd8261c));
  for (let s = 10; s < end; s += 25) {
    for (const side of [-1, 1]) {
      const p = at(s, side * (hw + 0.9));
      poles.add(tf(p.x, 0.75, p.z, 0, 0.07, 1.5));
      tops.add(tf(p.x, 1.4, p.z, 0, 0.08, 0.3));
    }
  }
  poles.flush(group);
  tops.flush(group);
  // Snowy lumps, a frozen lake with a lit cabin, and the odd snowman.
  const lumps = new Batch(BLOB, lambert(0xd8e2ea));
  for (let s = 0; s < end; s += 9) {
    const side = r() < 0.5 ? -1 : 1;
    const p = at(s, side * (hw + 3 + r() * 12));
    const sz = 0.5 + r() * 1.2;
    lumps.add(tf(p.x, 0, p.z, r() * 6, sz * 1.4, sz * 0.6, sz));
  }
  lumps.flush(group);
  const ice = lambert(0x9cc0d6);
  const wood = lambert(0x3a2818);
  const roofSnow = lambert(0xeef4f8);
  const glow = basic(0xffd27a);
  for (let s = 300; s < end - 100; s += 700) {
    const side = r() < 0.5 ? -1 : 1;
    const rad = 16 + r() * 12;
    const c = at(s, side * (hw + 8 + rad));
    const lake = new THREE.Mesh(new THREE.CircleGeometry(rad, 10), ice);
    lake.rotation.x = -Math.PI / 2;
    lake.scale.set(1.5, 1, 1);
    lake.position.set(c.x, 0.03, c.z);
    group.add(lake);
    const cab = at(s + rad + 6, side * (hw + 9));
    const cabin = new THREE.Group();
    const body = new THREE.Mesh(BOX, wood);
    body.scale.set(5, 3, 4);
    body.position.y = 1.5;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 2.2, 4), roofSnow);
    roof.position.y = 4.1;
    roof.rotation.y = Math.PI / 4;
    const win = new THREE.Mesh(BOX, glow);
    win.scale.set(1.1, 0.9, 0.05);
    win.position.set(0, 1.7, 2.02);
    const chim = new THREE.Mesh(BOX, wood);
    chim.scale.set(0.5, 1.6, 0.5);
    chim.position.set(1.3, 4.4, 0);
    cabin.add(body, roof, win, chim);
    cabin.position.set(cab.x, 0, cab.z);
    cabin.rotation.y = cab.h + (side > 0 ? -Math.PI / 2 : Math.PI / 2); // window faces the road
    group.add(cabin);
  }
  const snowM = lambert(0xf4f8fb);
  const carrot = basic(0xff7a1a);
  for (let s = 520; s < end; s += 900) {
    const p = at(s, (r() < 0.5 ? -1 : 1) * (hw + 4.5));
    const man = new THREE.Group();
    [[0.6, 0.5], [0.42, 1.25], [0.3, 1.8]].forEach(([rad, y]) => {
      const b = new THREE.Mesh(BALL, snowM);
      b.scale.setScalar(rad);
      b.position.y = y;
      man.add(b);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.3, 4), carrot);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.8, 0.35);
    man.add(nose);
    man.position.set(p.x, 0, p.z);
    man.rotation.y = p.h;
    group.add(man);
  }
  return { horizon: new THREE.Group() };
}

function mountain(k: SceneryKit): SceneryBuild {
  const { at, end, hw, group } = k;
  const r = makeRng(k.seed + 17);
  pines(k, { sides: [-1] }); // the right side is cliff
  roadDetails(k, 0x2c2d2b);
  // Cliff on the right: a near rock face and a taller one behind it.
  group.add(new THREE.Mesh(jaggedWall(at, -80, end, hw + 3.5, 5, 13, r), lambert(0x3a3c3f)));
  k.wall(-80, end, hw + 3.5, 'THE ROCK FACE', true);
  group.add(new THREE.Mesh(jaggedWall(at, -80, end, hw + 10, 14, 32, r, 9), lambert(0x2c2e31)));
  const boulders = new Batch(ROCK, lambert(0x4a4d50));
  for (let s = 0; s < end; s += 5) {
    if (r() < 0.45) continue;
    const p = at(s, hw + 1.9 + r() * 1.2);
    const sz = 0.25 + r() * 0.55;
    boulders.add(tf(p.x, sz * 0.5, p.z, r() * 6, sz, sz * 0.8));
  }
  boulders.flush(group);
  // Guard rail on the drop side: it holds the car on the road, at a cost.
  k.wall(-80, end, -hw - 0.8, 'THE GUARD RAIL', false);
  const rail = lambert(0x8a9096);
  group.add(new THREE.Mesh(strip(at, -80, end, [-hw - 0.8, 0.45], [-hw - 0.8, 0.75], 2), rail));
  const posts = new Batch(BOX, lambert(0x5a6066));
  for (let s = -80; s < end; s += 4) {
    const p = at(s, -hw - 0.85);
    posts.add(tf(p.x, 0.35, p.z, p.h, 0.1, 0.7));
  }
  posts.flush(group);
  signs(k, 450, hw + 1.6, signTex('ROCKS!', '#c81e1e', '#f2f2f2'), 0xf2f2f2, 180);
  // Short tunnels, centred on multiples of 80 m so they never swallow a street lamp (lamps sit at 40 + 80n).
  const wallM = lambert(0x34363a);
  const lightM = basic(0xffb347);
  for (let c = 640; c < end - 60; c += 640) {
    const p = at(c, 0);
    const t = new THREE.Group();
    const len = 40;
    for (const side of [-1, 1]) k.wall(c - len / 2, c + len / 2, side * (hw + 1.2), 'THE TUNNEL WALL', false);
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(BOX, wallM);
      w.scale.set(1.2, 6, len);
      w.position.set(side * (hw + 1.8), 3, 0);
      const portal = new THREE.Mesh(BOX, wallM);
      portal.scale.set(8, 12, 1.5);
      portal.position.set(side * (hw + 5.6), 6, len / 2);
      t.add(w, portal);
    }
    const roof = new THREE.Mesh(BOX, wallM);
    roof.scale.set(2 * hw + 4.8, 1.2, len);
    roof.position.y = 6.4;
    const lintel = new THREE.Mesh(BOX, wallM);
    lintel.scale.set(2 * hw + 12, 6, 1.5);
    lintel.position.set(0, 9.5, len / 2);
    t.add(roof, lintel);
    for (let z = -len / 2 + 4; z < len / 2; z += 6) {
      const l = new THREE.Mesh(BOX, lightM);
      l.scale.set(0.6, 0.1, 0.3);
      l.position.set(0, 5.75, z);
      t.add(l);
    }
    t.position.set(p.x, 0, p.z);
    t.rotation.y = p.h;
    group.add(t);
  }
  const horizon = new THREE.Group();
  peaks(horizon);
  sky(horizon, true, true);
  return { horizon };
}

function desert(k: SceneryKit): SceneryBuild {
  const { at, end, hw, group } = k;
  const r = makeRng(k.seed + 19);
  roadDetails(k, 0x5a4228);
  // Low scrub (the old shrubs), rocks, and saguaro cacti.
  const scrub = new Batch(CONE, lambert(k.tree));
  const rocks = new Batch(ROCK, lambert(0x6a5038));
  const cactus = new Batch(CYL, lambert(0x3d5a2e));
  for (let s = -60; s < end; s += 4) {
    for (const side of [-1, 1]) {
      if (r() < k.gap) continue;
      const p = at(s, side * (hw + 3 + r() * 22));
      const hgt = 0.6 + r() * 1.4;
      scrub.add(tf(p.x, hgt / 2, p.z, r() * 6, hgt * 0.9, hgt));
    }
    if (r() < 0.3) {
      const p = at(s, (r() < 0.5 ? -1 : 1) * (hw + 2.5 + r() * 18));
      const sz = 0.3 + r() * 0.9;
      rocks.add(tf(p.x, sz * 0.4, p.z, r() * 6, sz * 1.3, sz * 0.7, sz));
    }
    if (r() < 0.12) {
      const lat = (r() < 0.5 ? -1 : 1) * (hw + 4 + r() * 20);
      const p = at(s, lat);
      k.solid(s, lat, 0.4, 'A CACTUS');
      const h = 3 + r() * 3.5;
      cactus.add(tf(p.x, h / 2, p.z, 0, 0.32, h));
      const yaw = r() * 6;
      for (const arm of r() < 0.5 ? [1] : [1, -1]) {
        const ay = h * (0.4 + r() * 0.25);
        const ox = Math.cos(yaw) * arm * 0.6;
        const oz = Math.sin(yaw) * arm * 0.6;
        cactus.add(tf(p.x + ox / 2, ay, p.z + oz / 2, -yaw, 0.2, 0.7, 0.2, 0, Math.PI / 2)); // elbow
        cactus.add(tf(p.x + ox, ay + 0.7, p.z + oz, 0, 0.22, 1.4)); // arm up
      }
    }
  }
  for (const b of [scrub, rocks, cactus]) b.flush(group);
  // Telephone poles with sagging wires on the right.
  const poles = new Batch(BOX, lambert(0x3a2a1a));
  const wire: number[] = [];
  let prev: THREE.Vector3[] | null = null;
  for (let s = -60; s < end; s += 40) {
    const p = at(s, hw + 4.5);
    k.solid(s, hw + 4.5, 0.15, 'A TELEGRAPH POLE');
    poles.add(tf(p.x, 3.5, p.z, p.h, 0.2, 7));
    poles.add(tf(p.x, 6.6, p.z, p.h + Math.PI / 2, 0.12, 0.12, 1.8));
    const right = { x: Math.cos(p.h), z: -Math.sin(p.h) };
    const ends = [-0.8, 0.8].map((o) => new THREE.Vector3(p.x + right.x * o, 6.65, p.z + right.z * o));
    if (prev) {
      for (let w = 0; w < 2; w++) {
        for (let i = 0; i < 6; i++) {
          for (const f of [i / 6, (i + 1) / 6]) {
            const v = prev[w].clone().lerp(ends[w], f);
            v.y -= Math.sin(f * Math.PI) * 0.9; // sag
            wire.push(v.x, v.y, v.z);
          }
        }
      }
    }
    prev = ends;
  }
  poles.flush(group);
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x120c08 })));
  // A roadside diner with a neon EAT sign.
  const eat = signTex('EAT', '#ff3d8b');
  for (let s = 160; s < end - 40; s += 1200) {
    const p = at(s, -hw - 9);
    const d = new THREE.Group();
    const body = new THREE.Mesh(BOX, lambert(0x8a7458));
    body.scale.set(11, 3.6, 6);
    body.position.y = 1.8;
    const roof = new THREE.Mesh(BOX, lambert(0x4a2c22));
    roof.scale.set(12, 0.4, 7);
    roof.position.y = 3.8;
    const win = new THREE.Mesh(BOX, basic(0xffe0a0));
    win.scale.set(8, 1.1, 0.05);
    win.position.set(0, 1.9, 3.02);
    const pole = new THREE.Mesh(BOX, lambert(0x2a2a2a));
    pole.scale.set(0.25, 7, 0.25);
    pole.position.set(6.5, 3.5, 3);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.5), eat ? new THREE.MeshBasicMaterial({ map: eat, side: THREE.DoubleSide, fog: false }) : basic(0xff3d8b));
    sign.position.set(6.5, 7.4, 3);
    d.add(body, roof, win, pole, sign);
    d.position.set(p.x, 0, p.z);
    d.rotation.y = p.h + Math.PI / 2; // front (+Z) faces the road
    group.add(d);
  }
  // Tumbleweeds that roll across the road some way ahead of the car (visual only).
  const weedM = new THREE.MeshBasicMaterial({ color: 0x9a7a4a, wireframe: true });
  const weeds = Array.from({ length: 5 }, (_, i) => {
    const m = new THREE.Mesh(BALL, weedM);
    m.scale.setScalar(0.45 + (i % 3) * 0.12);
    group.add(m);
    return { m, ahead: 60 + i * 35, t0: i * 2300, dir: i % 2 ? 1 : -1 };
  });
  const horizon = new THREE.Group();
  mesas(horizon);
  sky(horizon, true, true);
  return {
    horizon,
    animate(now, carS) {
      for (const w of weeds) {
        const cycle = 9000;
        const f = ((now + w.t0) % cycle) / cycle; // 0..1 across the road and out the other side
        const lateral = w.dir * (-30 + 60 * f);
        const p = at(carS + w.ahead + Math.floor((now + w.t0) / cycle) % 3 * 20, lateral);
        w.m.position.set(p.x, 0.5 + Math.abs(Math.sin(now / 180 + w.t0)) * 0.35, p.z);
        w.m.rotation.set(now / 300, 0, (now / 250) * w.dir);
      }
    },
  };
}

function city(k: SceneryKit): SceneryBuild {
  const { at, end, hw, group } = k;
  const r = makeRng(k.seed + 29);
  roadDetails(k, null);
  // Raised sidewalks with kerbs.
  const walk = lambert(0x24212c);
  const kerb = lambert(0x3a3646);
  for (const side of [-1, 1]) {
    const a = side * (hw + 0.4);
    const b = side * (hw + 3.2);
    group.add(new THREE.Mesh(strip(at, -80, end, [Math.min(a, b), 0.15], [Math.max(a, b), 0.15]), walk));
    group.add(new THREE.Mesh(strip(at, -80, end, [a, 0], [a, 0.15]), kerb));
  }
  // Tower blocks with lit windows, neon bands, and rooftop billboards.
  const win = windows();
  const towerM = new THREE.MeshLambertMaterial({ color: k.tree, flatShading: true, emissive: 0xffffff, emissiveMap: win ?? undefined, emissiveIntensity: win ? 0.9 : 0 });
  const towers = new Batch(BOX, towerM);
  const bands = new Batch(BOX, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const words = ['SYNC', 'BEER', '24H', 'NOODLE', 'KARAOKE', 'TAXI?'];
  const colours = ['#ff2bd6', '#22e6ff', '#ffd02b', '#7dff6a'];
  const boards = words.map((w, i) => new Batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: signTex(w, colours[i % colours.length]) ?? undefined, color: signTex(w, colours[0]) ? 0xffffff : 0xff2bd6, side: THREE.DoubleSide })));
  const NEON = [0xff2bd6, 0x22e6ff, 0xffd02b];
  let n = 0;
  for (let s = -60; s < end; s += 10) {
    for (const side of [-1, 1]) {
      if (r() < k.gap) continue;
      const w = 4 + r() * 5;
      const lat = side * (hw + 4 + w / 2 + r() * 14);
      const p = at(s, lat);
      k.solid(s, lat, w / 2, 'A BUILDING');
      const hgt = 8 + r() * 26;
      towers.add(tf(p.x, hgt / 2, p.z, p.h, w, hgt));
      for (let b = 0; b < 2; b++) bands.add(tf(p.x, hgt * (0.3 + 0.65 * r()), p.z, p.h, w * 1.04, 0.35), NEON[n++ % NEON.length]);
      if (r() < 0.3) {
        // Billboard on the roof, angled towards the oncoming driver.
        boards[Math.floor(r() * boards.length)].add(tf(p.x, hgt + 2.2, p.z, p.h - side * Math.PI / 4, w * 1.1, w * 0.42));
      }
    }
  }
  towers.flush(group);
  bands.flush(group);
  for (const b of boards) b.flush(group);
  // Traffic lights on the right kerb, and overhead gantry signs.
  const poles = new Batch(BOX, lambert(0x1a1a20));
  const red = new Batch(BOX, basic(0xff2a1a));
  const dim = new Batch(BOX, basic(0x2a2a30));
  const green = new Batch(BOX, basic(0x2aff7a));
  for (let s = 150; s < end; s += 150) {
    const p = at(s, hw + 1.2);
    k.solid(s, hw + 1.2, 0.2, 'A TRAFFIC LIGHT');
    const go = r() < 0.5;
    poles.add(tf(p.x, 2.2, p.z, p.h, 0.15, 4.4));
    poles.add(tf(p.x, 4.6, p.z, p.h, 0.45, 1.3, 0.3));
    (go ? dim : red).add(tf(p.x, 5.0, p.z, p.h, 0.26, 0.26, 0.34));
    dim.add(tf(p.x, 4.6, p.z, p.h, 0.26, 0.26, 0.34));
    (go ? green : dim).add(tf(p.x, 4.2, p.z, p.h, 0.26, 0.26, 0.34));
  }
  const gantrySign = signTex('HOME  ->', '#ffffff', '#106a3a');
  const plates = new Batch(new THREE.PlaneGeometry(1, 1), gantrySign ? new THREE.MeshBasicMaterial({ map: gantrySign, side: THREE.DoubleSide }) : basic(0x106a3a));
  for (let s = 400; s < end; s += 500) {
    const a = at(s, -hw - 1.6);
    const b = at(s, hw + 1.6);
    for (const side of [-1, 1]) k.solid(s, side * (hw + 1.6), 0.2, 'A SIGN GANTRY');
    const c = at(s, 0);
    poles.add(tf(a.x, 3.3, a.z, c.h, 0.25, 6.6));
    poles.add(tf(b.x, 3.3, b.z, c.h, 0.25, 6.6));
    poles.add(tf(c.x, 6.5, c.z, c.h + Math.PI / 2, 0.25, 0.3, 2 * hw + 3.4));
    plates.add(tf(c.x, 5.4, c.z, c.h, 4.4, 1.6));
  }
  for (const bt of [poles, red, dim, green, plates]) bt.flush(group);
  // Wet road: thin neon glints lying on the tarmac.
  const glint = new Batch(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false }));
  for (let s = 0; s < end; s += 6) {
    if (r() < 0.4) continue;
    const p = at(s, (r() - 0.5) * 2 * (hw - 0.4));
    glint.add(tf(p.x, 0.015, p.z, p.h, 0.12, 2 + r() * 3, 1, -Math.PI / 2), NEON[Math.floor(r() * 3)]);
  }
  glint.flush(group);
  const horizon = new THREE.Group();
  sky(horizon, false, true);
  return { horizon };
}

export function buildScenery(scenery: Scenery, k: SceneryKit): SceneryBuild {
  return { forest, snow, mountain, desert, city }[scenery](k);
}
