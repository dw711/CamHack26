// Crash cinematic (render only; the sim just waits CONFIG.headOnAnimMs).
//
// Cuts from the driver's seat to a slow-motion chase camera. Head-on: our car flips over its
// nose and tumbles. Fixed (a tree, lamp post, rock face): the car stops dead, bounces back and
// its rear kicks up. Either way the driver, a low-poly ragdoll, is thrown through the
// windscreen. Then the effects layer fades to black and the end screen takes over.
//
// Car: one rigid body (position, velocity, rotation, spin) with gravity and damped bounces.
// Driver: a Verlet ragdoll: 13 points joined by fixed-length "bones". Each frame every point
// keeps its momentum and falls, then the bones are pulled back to length a few times. That
// is enough to make a body flop convincingly without a physics engine.

import * as THREE from 'three';

const G = 9.8; // m/s^2
const SLOWMO = 0.3; // time runs at this fraction of real speed during the crash
const IMPACT_REAL_S = 0.12; // the first moment of impact plays at full speed
const CAR_HALF_HEIGHT = 0.7; // m, body centre above the ground when resting
const BOUNCE = 0.35; // share of vertical speed kept on each bounce
const GROUND_GRIP = 0.6; // share of sliding speed and spin kept on each bounce
const RAGDOLL_ITER = 6; // bone-length passes per step: more = stiffer body
const ORBIT_RADIUS = 9; // m, chase camera distance from the action
const ORBIT_HEIGHT = 3.5; // m, chase camera height
const ORBIT_SPEED = 0.35; // rad per real second the camera circles

// Ragdoll points, in the car's local frame (x right, y up, z backwards: the car drives to -z),
// relative to the driver's seat. Hands start on the wheel, feet on the pedals.
const POINTS: Record<string, [number, number, number]> = {
  head: [0, 0.85, 0.1],
  neck: [0, 0.62, 0.1],
  shL: [-0.2, 0.58, 0.1],
  shR: [0.2, 0.58, 0.1],
  handL: [-0.2, 0.42, -0.38],
  handR: [0.2, 0.42, -0.38],
  pelvis: [0, 0.12, 0.25],
  hipL: [-0.12, 0.08, 0.25],
  hipR: [0.12, 0.08, 0.25],
  kneeL: [-0.12, 0.18, -0.22],
  kneeR: [0.12, 0.18, -0.22],
  footL: [-0.12, -0.32, -0.46],
  footR: [0.12, -0.32, -0.46],
};
// Bones that are drawn: [from, to, thickness in m].
const BONES: [string, string, number][] = [
  ['head', 'neck', 0.08],
  ['neck', 'pelvis', 0.16],
  ['shL', 'handL', 0.07],
  ['shR', 'handR', 0.07],
  ['shL', 'shR', 0.09],
  ['hipL', 'kneeL', 0.09],
  ['kneeL', 'footL', 0.08],
  ['hipR', 'kneeR', 0.09],
  ['kneeR', 'footR', 0.08],
];
// Hidden bones that keep the torso from folding flat.
const BRACES: [string, string][] = [
  ['neck', 'shL'],
  ['neck', 'shR'],
  ['shL', 'pelvis'],
  ['shR', 'pelvis'],
  ['hipL', 'hipR'],
  ['pelvis', 'hipL'],
  ['pelvis', 'hipR'],
  ['head', 'shL'],
  ['head', 'shR'],
];

interface Point {
  p: THREE.Vector3;
  prev: THREE.Vector3;
}

export interface CrashStart {
  x: number;
  z: number;
  yaw: number; // world yaw of our car (0 = facing -z, + = turned left)
  speedKmh: number;
  // headOn: hit an oncoming car. fixed: hit something that doesn't move (tree, post, rock face).
  kind: 'headOn' | 'fixed';
  roadSide: number; // fixed: -1 / 1, which way the road is from the car (the driver is flung back towards it)
}

export class CrashScene {
  readonly group = new THREE.Group();
  private car = new THREE.Group();
  private bodyMeshes = new Map<string, THREE.Mesh>();
  private head: THREE.Mesh;
  private points = new Map<string, Point>();
  private rest = new Map<string, number>(); // bone rest lengths
  private pos = new THREE.Vector3();
  private vel = new THREE.Vector3();
  private spin = new THREE.Vector3(); // angular velocity, rad/s, world axes
  private startedAt = 0;
  private last = 0;
  private orbitFrom = 0;
  active = false;

  constructor() {
    const paint = new THREE.MeshLambertMaterial({ color: 0x5a1410, flatShading: true });
    const dark = new THREE.MeshLambertMaterial({ color: 0x15191a, flatShading: true });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.75, 4), paint);
    body.position.y = -0.15;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 2), dark);
    cabin.position.set(0, 0.5, 0.2);
    this.car.add(body, cabin);
    for (const [x, z] of [[-0.85, -1.3], [0.85, -1.3], [-0.85, 1.3], [0.85, 1.3]]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 8), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(x, -0.45, z);
      this.car.add(wheel);
    }

    const cloth = new THREE.MeshLambertMaterial({ color: 0x2e4a6a, flatShading: true });
    const skin = new THREE.MeshLambertMaterial({ color: 0xc9a27e, flatShading: true });
    const limb = new THREE.CylinderGeometry(0.5, 0.5, 1, 6); // scaled per bone each frame
    for (const [a, b] of BONES) this.bodyMeshes.set(`${a}-${b}`, new THREE.Mesh(limb, cloth));
    this.head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.13, 0), skin);

    this.group.add(this.car, this.head, ...this.bodyMeshes.values());
    this.group.visible = false;
  }

  /** Begin the crash from our car's pose at impact. */
  start(c: CrashStart, now: number): void {
    const v = c.speedKmh / 3.6;
    const fwd = new THREE.Vector3(-Math.sin(c.yaw), 0, -Math.cos(c.yaw));
    const right = new THREE.Vector3(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
    this.pos.set(c.x, CAR_HALF_HEIGHT, c.z);
    if (c.kind === 'headOn') {
      // The rear kicks up and the car flips forward over its nose, with a little twist.
      this.vel.copy(fwd).multiplyScalar(v * 0.15).add(new THREE.Vector3(0, 3 + v * 0.06, 0));
      this.spin.copy(right).multiplyScalar(-(2.5 + v * 0.05)).add(new THREE.Vector3(0, 0.6, 0));
    } else {
      // Stopped dead: a small bounce back off the object, the rear lifting, and a twist away from it.
      this.vel.copy(fwd).multiplyScalar(-v * 0.06).add(new THREE.Vector3(0, 1.2 + v * 0.035, 0));
      this.spin.copy(right).multiplyScalar(-(1 + v * 0.03)).add(new THREE.Vector3(0, c.roadSide * (0.4 + v * 0.01), 0));
    }
    this.car.position.copy(this.pos);
    this.car.rotation.set(0, c.yaw, 0);

    // Driver: seated on the right (UK car), thrown forward through the windscreen.
    const seat = this.pos.clone().addScaledVector(right, 0.35).add(new THREE.Vector3(0, -0.1, 0.2));
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw);
    // Fixed objects stop the car harder, so the driver keeps more of the speed and goes higher
    // (over the bonnet and past the tree rather than into it), angled back towards the road.
    const launch =
      c.kind === 'headOn'
        ? fwd.clone().multiplyScalar(v * 0.7).add(new THREE.Vector3(0, 2.5 + v * 0.03, 0))
        : fwd.clone().multiplyScalar(v * 0.75).addScaledVector(right, c.roadSide * v * 0.12).add(new THREE.Vector3(0, 3 + v * 0.05, 0));
    const dt0 = 1 / 60;
    let i = 0;
    for (const [name, local] of Object.entries(POINTS)) {
      const p = new THREE.Vector3(...local).applyQuaternion(rot).add(seat);
      // Each point gets a slightly different push so the body tumbles instead of flying stiff.
      const jitter = new THREE.Vector3(Math.sin(i * 12.9), Math.sin(i * 7.3) * 0.5, Math.cos(i * 4.1)).multiplyScalar(0.8);
      const vel = launch.clone().add(jitter);
      this.points.set(name, { p, prev: p.clone().addScaledVector(vel, -dt0) });
      i++;
    }
    this.rest.clear();
    for (const [a, b] of [...BONES.map(([a, b]) => [a, b] as [string, string]), ...BRACES]) {
      this.rest.set(`${a}-${b}`, this.points.get(a)!.p.distanceTo(this.points.get(b)!.p));
    }

    this.startedAt = now;
    this.last = now;
    this.orbitFrom = c.yaw + Math.PI * 0.75; // start behind and to the side of the car
    this.active = true;
    this.group.visible = true;
    this.draw();
  }

  stop(): void {
    this.active = false;
    this.group.visible = false;
  }

  /** Advance the crash to `now` and point the camera at it. origin: where the camera's (unrotated) parent sits. */
  update(now: number, camera: THREE.PerspectiveCamera, origin: THREE.Vector3): void {
    if (!this.active) return;
    const realDt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    const elapsed = (now - this.startedAt) / 1000;
    const dt = realDt * (elapsed < IMPACT_REAL_S ? 1 : SLOWMO);
    // Small fixed sub-steps keep the ragdoll stable whatever the frame rate.
    const steps = Math.max(1, Math.ceil(dt / (1 / 240)));
    for (let k = 0; k < steps; k++) this.step(dt / steps);
    this.draw();

    // Chase camera: circle slowly around the point between the car and the driver.
    const target = this.pos.clone().lerp(this.points.get('pelvis')!.p, 0.5);
    target.y = Math.max(0.8, target.y);
    const a = this.orbitFrom + elapsed * ORBIT_SPEED;
    camera.position.set(target.x + Math.sin(a) * ORBIT_RADIUS - origin.x, ORBIT_HEIGHT, target.z + Math.cos(a) * ORBIT_RADIUS - origin.z);
    camera.lookAt(target);
  }

  private step(dt: number): void {
    // Car: fly, spin, bounce, slide to a stop.
    this.vel.y -= G * dt;
    this.pos.addScaledVector(this.vel, dt);
    if (this.pos.y < CAR_HALF_HEIGHT) {
      this.pos.y = CAR_HALF_HEIGHT;
      if (this.vel.y < 0) this.vel.y = -this.vel.y * BOUNCE;
      this.vel.x *= GROUND_GRIP;
      this.vel.z *= GROUND_GRIP;
      this.spin.multiplyScalar(GROUND_GRIP);
    }
    const w = this.spin.length();
    if (w > 1e-4) this.car.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(this.spin.clone().divideScalar(w), w * dt));
    this.car.position.copy(this.pos);

    // Ragdoll: Verlet (keep momentum, fall), then hold the bones at length.
    for (const pt of this.points.values()) {
      const move = pt.p.clone().sub(pt.prev).multiplyScalar(0.995);
      pt.prev.copy(pt.p);
      pt.p.add(move).add(new THREE.Vector3(0, -G * dt * dt, 0));
      if (pt.p.y < 0.07) {
        // On the ground: stop sinking and drag along the road.
        pt.p.y = 0.07;
        pt.prev.x = pt.p.x - (pt.p.x - pt.prev.x) * 0.7;
        pt.prev.z = pt.p.z - (pt.p.z - pt.prev.z) * 0.7;
      }
    }
    for (let it = 0; it < RAGDOLL_ITER; it++) {
      for (const [key, len] of this.rest) {
        const [a, b] = key.split('-');
        const pa = this.points.get(a)!.p;
        const pb = this.points.get(b)!.p;
        const d = pb.clone().sub(pa);
        const dist = d.length() || 1e-6;
        // Move both ends half the error each, back towards the bone's rest length.
        const fix = d.multiplyScalar((dist - len) / dist / 2);
        pa.add(fix);
        pb.sub(fix);
      }
    }
  }

  private draw(): void {
    const up = new THREE.Vector3(0, 1, 0);
    for (const [a, b, thick] of BONES) {
      const m = this.bodyMeshes.get(`${a}-${b}`)!;
      const pa = this.points.get(a)!.p;
      const pb = this.points.get(b)!.p;
      const d = pb.clone().sub(pa);
      const len = d.length() || 1e-6;
      // A unit cylinder stretched and turned to lie along the bone.
      m.position.copy(pa).addScaledVector(d, 0.5);
      m.quaternion.setFromUnitVectors(up, d.divideScalar(len));
      m.scale.set(thick, len, thick);
    }
    this.head.position.copy(this.points.get('head')!.p);
  }
}
