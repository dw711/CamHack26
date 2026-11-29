import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/sim/config';
import { createState, startRun, step } from '../src/sim/sim';
import type { GameState, Prop, Wall } from '../src/sim/state';
import { buildScenery } from '../src/render/scenery';
import { SCENERIES } from '../src/render/scene';

const DT = 1 / 60;
const TICK = 1000 / 60;

/** A straight empty Easy road, rolling at speed in 3rd, with the given props and walls. */
function road(props: Prop[], walls: Wall[] = []): GameState {
  const s = createState(1, 0, 'driveHome', 'easy');
  s.route.obstacles = [];
  s.route.markers = [];
  s.route.chunks.forEach((c) => (c.curvature = 0));
  s.route.props = props;
  s.route.walls = walls;
  startRun(s, 0);
  Object.assign(s.car, { z: 200, gear: 3, speed: 60, connected: true });
  return s;
}

function run(s: GameState, ms: number) {
  for (let t = TICK; t <= ms; t += TICK) step(s, [], DT, t);
}

describe('roadside props', () => {
  it('driving into a tree ends the run after the crash animation', () => {
    const s = road([{ z: 220, x: s0x(), r: 0.5, name: 'A TREE' }]);
    run(s, 2000);
    expect(s.phase).toBe('crashing');
    expect(s.propCrash?.name).toBe('A TREE');
    run(s, 2000 + CONFIG.headOnAnimMs + 100);
    expect(s.phase).toBe('ended');
    expect(s.result?.outcome).toBe('CRASHED');
    expect(s.result?.rank).toBe(4); // always D, like a head-on
  });

  it('passing a tree beside the road does nothing', () => {
    const s = road([{ z: 220, x: -6.5, r: 0.5, name: 'A TREE' }]);
    run(s, 3000);
    expect(s.phase).toBe('playing');
  });

  it('the rock face ends the run; the guard rail only scrapes and holds the car', () => {
    const rock = road([], [{ from: 0, to: 1000, x: 7, name: 'THE ROCK FACE', ends: true }]);
    rock.car.x = 6.5;
    run(rock, 100);
    expect(rock.phase).toBe('crashing');

    const rail = road([], [{ from: 0, to: 1000, x: -4.3, name: 'THE GUARD RAIL', ends: false }]);
    rail.car.x = -3.8;
    rail.car.heading = -0.3; // heading for the drop
    run(rail, 1500);
    expect(rail.phase).toBe('playing');
    expect(rail.car.x - CONFIG.carHalfWidth).toBeGreaterThanOrEqual(-4.3 - 1e-6);
    expect(rail.health).toBeLessThanOrEqual(CONFIG.startHealth - CONFIG.wallScrape);
  });
});

/** The car's own lane centre, so a prop there is dead ahead. */
function s0x() {
  return -CONFIG.laneWidth / 2;
}

describe('scenery colliders', () => {
  it('every scenery records solid things the car can reach', () => {
    const reach = CONFIG.verge + CONFIG.carHalfWidth;
    for (const scenery of SCENERIES) {
      const props: Prop[] = [];
      const walls: Wall[] = [];
      buildScenery(scenery, {
        group: new THREE.Group(),
        at: (s, lat) => ({ x: lat, z: -s, h: 0 }),
        end: 1500,
        hw: CONFIG.roadHalfWidth,
        seed: 7,
        tree: 0x224422,
        gap: 0.4,
        solid: (z, x, r, name) => props.push({ z, x, r, name }),
        wall: (from, to, x, name, ends) => walls.push({ from, to, x, name, ends }),
      });
      const reachable = props.filter((p) => Math.abs(p.x) - p.r < reach).length + walls.length;
      expect(reachable, scenery).toBeGreaterThan(5);
      if (scenery === 'mountain') expect(walls.some((w) => w.ends && w.x > 0)).toBe(true);
    }
  });
});
