// Homecoming cutscene (render only; the sim just waits CONFIG.homeCutsceneMs, Enter skips).
//
// The team gets home... fade to black, "You made it home." Then you're standing by the car,
// and the building in front of you is the pub. The camera turns to the car: it's totalled,
// wrapped round the car-park lamp post. You never left the car park. Whatever happened on the
// drive, the car always ends up wrecked: the point is the warning, not the score.
//
// The set is built away from the road (SET), so nothing from the route shows in the shots.

import * as THREE from 'three';

/** Where the pub-car-park set stands: behind the start line, well clear of any route. */
export const SET = new THREE.Vector3(0, 0, 2600);

export type Shot = 'drive' | 'black' | 'pub' | 'pan' | 'car';

export interface Moment {
  shot: Shot;
  black: number; // 0..1 fade to black over the picture
  caption: string | null;
  pan: number; // 0..1, the camera's turn from the pub to the car
}

// The cutscene, in ms from reaching home. Changing these changes the pacing; keep the total
// in step with CONFIG.homeCutsceneMs.
const T = {
  fadeOut: 700, // first-person view fades to black
  card: 2600, // black card "You made it home." until here
  fadeIn: 3300, // fade back in, standing by the car, looking at the building
  pubHold: 6000, // look at the pub sign until here
  panEnd: 7000, // turn to the car
  carHold: 10000, // look at the wreck until here
  end: 11000, // fade to black; the end screen follows
};

const ramp = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));

/** What is on screen at ms into the cutscene. Pure, so it can be tested. */
export function homeTimeline(ms: number): Moment {
  if (ms < T.fadeOut) return { shot: 'drive', black: ramp(ms, 0, T.fadeOut), caption: null, pan: 0 };
  if (ms < T.card) return { shot: 'black', black: 1, caption: 'You made it home.', pan: 0 };
  if (ms < T.pubHold) {
    return { shot: 'pub', black: 1 - ramp(ms, T.card, T.fadeIn), caption: ms < T.fadeIn ? null : "This isn't home. It's the pub.", pan: 0 };
  }
  if (ms < T.panEnd) return { shot: 'pan', black: 0, caption: null, pan: ramp(ms, T.pubHold, T.panEnd) };
  return {
    shot: 'car',
    black: ramp(ms, T.carHold, T.end),
    caption: ms < T.carHold ? 'You never left the car park. You were never fit to drive.' : null,
    pan: 1,
  };
}

const lambert = (color: number) => new THREE.MeshLambertMaterial({ color, flatShading: true });
const glow = (color: number) => new THREE.MeshBasicMaterial({ color });

/** A box whose vertices are pushed about, so it reads as crumpled metal. */
function crumpled(w: number, h: number, d: number, crushFront: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d, 4, 2, 6);
  const p = g.attributes.position as THREE.BufferAttribute;
  let r = seed;
  const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    const front = Math.max(0, -z / (d / 2)); // 1 at the front (-z), 0 from the middle back
    // The front is pushed in and down; everything gets a little random dent.
    p.setZ(i, z + front * front * crushFront);
    p.setY(i, p.getY(i) - front * 0.15 + rnd() * 0.08);
    p.setX(i, p.getX(i) * (1 - front * 0.12) + rnd() * 0.08);
  }
  g.computeVertexNormals();
  return g;
}

/** The pub sign: painted text on a board (needs a browser canvas; skipped where there is none). */
export function signTexture(text: string): THREE.Texture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1d140c';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#c9a24a';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#f0c060';
  ctx.font = 'bold 30px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; // keep the PS1 look
  return t;
}

export class Homecoming {
  readonly group = new THREE.Group();
  private hazards: THREE.Mesh[] = [];
  private smoke: THREE.Mesh[] = [];
  private pubLook = new THREE.Vector3(0, 3.2, -14); // relative to SET
  private carLook = new THREE.Vector3(-3.2, 0.7, 0.5);

  constructor() {
    const g = this.group;
    g.position.copy(SET);
    g.visible = false;

    // Car park: tarmac with bay lines.
    const tarmac = new THREE.Mesh(new THREE.PlaneGeometry(40, 30), lambert(0x22262a));
    tarmac.rotation.x = -Math.PI / 2;
    tarmac.position.set(0, 0.01, -2);
    g.add(tarmac);
    for (let i = -3; i <= 3; i++) {
      const line = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 4.5), glow(0x8a8f86));
      line.rotation.x = -Math.PI / 2;
      line.position.set(i * 2.8, 0.02, -6);
      g.add(line);
    }

    // The pub: brick front, slate roof, warm windows, a door, and the hanging sign.
    const pub = new THREE.Mesh(new THREE.BoxGeometry(14, 6, 8), lambert(0x4a2a20));
    pub.position.set(0, 3, -16);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(9.5, 3, 4), lambert(0x1a1c20));
    roof.position.set(0, 7.5, -16);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1, 1, 0.6);
    g.add(pub, roof);
    for (const [x, y] of [[-4.5, 2], [4.5, 2], [-4.5, 4.6], [0, 4.6], [4.5, 4.6]]) {
      const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.3), glow(0xf2b860));
      win.position.set(x, y, -11.98);
      g.add(win);
    }
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 2.6), glow(0x3a2010));
    door.position.set(0, 1.3, -11.97);
    g.add(door);
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, 4.2, 0.15), lambert(0x1a1410));
    post.position.set(3, 2.1, -10.6);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.1), lambert(0x1a1410));
    arm.position.set(2.3, 4.1, -10.6);
    const tex = signTexture('THE LAST ORDERS');
    const board = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.65), tex ? new THREE.MeshBasicMaterial({ map: tex }) : glow(0x1d140c));
    board.position.set(2.3, 3.6, -10.55);
    g.add(post, arm, board);

    // Car-park lamp post the car is wrapped round, bent over at the top, with the one real light.
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5, 6), lambert(0x30343a));
    lampPost.position.set(-3.2, 2.5, -1.6);
    lampPost.rotation.z = 0.25;
    const lampHead = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.18, 0.3), glow(0xf0a640));
    lampHead.position.set(-3.85, 4.9, -1.6);
    const light = new THREE.PointLight(0xf0a640, 60, 26, 1.3);
    light.position.set(-3.6, 4.6, -1.0);
    g.add(lampPost, lampHead, light);
    const pubLight = new THREE.PointLight(0xf2b860, 30, 18, 1.4);
    pubLight.position.set(0, 3, -9.5);
    g.add(pubLight);

    // The totalled car: our dark red car, nose crushed into the lamp post.
    const car = new THREE.Group();
    const body = new THREE.Mesh(crumpled(1.8, 0.75, 4, 0.9, 11), lambert(0x5a1410));
    body.position.y = 0.55;
    const cabin = new THREE.Mesh(crumpled(1.6, 0.55, 2, 0.3, 23), lambert(0x15191a));
    cabin.position.set(0, 1.2, 0.3);
    cabin.rotation.z = 0.06;
    // Bonnet folded up into a ridge, and a shattered windscreen.
    const bonnet = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 1.2), lambert(0x6a1a14));
    bonnet.position.set(0, 1.05, -1.3);
    bonnet.rotation.x = 0.7;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.6), new THREE.MeshBasicMaterial({ color: 0xbfd6e0, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    screen.position.set(0, 1.25, -0.7);
    screen.rotation.x = -0.9;
    car.add(body, cabin, bonnet, screen);
    for (let i = 0; i < 9; i++) {
      // Cracks across the windscreen.
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.02, 0.5 + (i % 3) * 0.15), glow(0xe8f4ff));
      crack.position.set(-0.1 + Math.sin(i * 2.1) * 0.15, 1.27, -0.69);
      crack.rotation.set(-0.9, 0, i * 0.7);
      car.add(crack);
    }
    for (const [x, z, off] of [[-0.85, 1.3, 0], [0.85, 1.3, 0], [0.85, -1.1, 0]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 8), lambert(0x101214));
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, 0.33 + off, z);
      car.add(wheel);
    }
    // Hazard lights, blinking in update().
    for (const [x, z] of [[-0.7, -1.6], [0.7, -1.6], [-0.7, 2.01], [0.7, 2.01]]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.06), glow(0xffa020));
      h.position.set(x, 0.7, z);
      car.add(h);
      this.hazards.push(h);
    }
    car.position.set(-3.0, 0, 0.6);
    car.rotation.y = 0.35;
    car.rotation.z = 0.05;
    g.add(car);
    // The front-left wheel came off and lies beside the car.
    const loose = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 8), lambert(0x101214));
    loose.position.set(-5.4, 0.13, -0.6);
    loose.rotation.x = Math.PI / 2;
    g.add(loose);
    // Glass on the ground.
    for (let i = 0; i < 24; i++) {
      const bit = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.08), glow(0xcfe4ee));
      bit.rotation.x = -Math.PI / 2;
      bit.position.set(-3.4 + Math.sin(i * 3.7) * 1.4, 0.02, -1.2 + Math.cos(i * 2.3) * 1.2);
      g.add(bit);
    }
    // Smoke from the crushed bonnet: a few grey puffs that rise, grow and fade, on a loop.
    const smokeMat = new THREE.MeshBasicMaterial({ color: 0x8a9096, transparent: true, opacity: 0.3, depthWrite: false });
    for (let i = 0; i < 8; i++) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), smokeMat.clone());
      g.add(puff);
      this.smoke.push(puff);
    }
  }

  /** Show the set and point the camera for this moment. origin: where the camera's (unrotated) parent sits. */
  update(ms: number, m: Moment, camera: THREE.PerspectiveCamera, origin: THREE.Vector3): void {
    this.group.visible = m.shot !== 'drive' && m.shot !== 'black';
    const t = ms / 1000;
    // Standing by the driver's door; a slow push towards the pub, then a turn to the car.
    const push = Math.min(1, Math.max(0, (ms - 2600) / 4000));
    const eye = new THREE.Vector3(1.8, 1.65, 6 - push * 1.2);
    const look = this.pubLook.clone().lerp(this.carLook, m.pan * m.pan * (3 - 2 * m.pan)); // eased turn
    camera.position.copy(eye).add(SET).sub(origin);
    camera.lookAt(look.add(SET));

    const on = Math.floor(t * 1.6) % 2 === 0;
    for (const h of this.hazards) h.visible = on;
    this.smoke.forEach((p, i) => {
      const life = (t * 0.35 + i / this.smoke.length) % 1; // 0..1 through each puff's rise
      p.position.set(-3.4 + Math.sin(i * 1.7) * 0.3 + life * 0.6, 1.1 + life * 3, -0.9 + Math.cos(i) * 0.2);
      p.scale.setScalar(0.6 + life * 1.8);
      (p.material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - life);
    });
  }
}
