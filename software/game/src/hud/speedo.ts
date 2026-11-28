// Big HUD speedometer (bottom right). The dashboard dial is unreadable at 320x180, and
// playtesters couldn't tell their speed, so they never knew when to shift.
//
// Shows: a needle and a large digital speed, the current gear, the current gear's speed
// band shaded on the arc (where this gear works), and an orange "shift up" zone at the top
// of the band. Below the band (lugging) the band turns red. Reads state only.

import { CONFIG } from '../sim/config';
import type { GameState } from '../sim/state';

const MAX_KMH = 140; // end of the dial. The needle stops here even if Endless goes faster
const SWEEP_DEG = 270; // dial arc, from bottom-left round the top to bottom-right
const START_DEG = 135; // angle of 0 km/h, clockwise from 3 o'clock (SVG y points down)
const SHIFT_ZONE_KMH = CONFIG.shiftZoneKmh; // width of the orange "shift up" zone below the top of the band
const CX = 110; // dial centre in the 220 x 220 SVG
const CY = 110;
const R = 92; // radius of the band arc

const svgNs = 'http://www.w3.org/2000/svg';

/** Angle in degrees for a speed. */
const angle = (kmh: number) => START_DEG + (Math.min(MAX_KMH, Math.max(0, kmh)) / MAX_KMH) * SWEEP_DEG;

/** Point on a circle of radius r at a speed's angle. */
function at(kmh: number, r: number): [number, number] {
  const a = (angle(kmh) * Math.PI) / 180;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
}

/** SVG path for the arc between two speeds. */
function arc(from: number, to: number, r: number): string {
  const [x0, y0] = at(from, r);
  const [x1, y1] = at(to, r);
  const large = angle(to) - angle(from) > 180 ? 1 : 0;
  return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

function make<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent: Element): SVGElementTagNameMap[K] {
  const e = document.createElementNS(svgNs, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  parent.appendChild(e);
  return e;
}

export class Speedo {
  private root: HTMLDivElement;
  private band: SVGPathElement;
  private shiftZone: SVGPathElement;
  private needle: SVGLineElement;
  private digits: HTMLDivElement;
  private gear: HTMLDivElement;
  private shownGear = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'speedo';
    parent.appendChild(this.root);
    const svg = make('svg', { viewBox: '0 0 220 220', 'aria-hidden': 'true' }, this.root);

    // Dial track, then the current gear's band and shift zone on top of it.
    make('path', { d: arc(0, MAX_KMH, R), class: 'sp-track' }, svg);
    this.band = make('path', { d: '', class: 'sp-band' }, svg);
    this.shiftZone = make('path', { d: '', class: 'sp-shift' }, svg);

    // Ticks every 10 km/h, longer with a number every 30.
    for (let v = 0; v <= MAX_KMH; v += 10) {
      const major = v % 30 === 0;
      const [x0, y0] = at(v, R - 10);
      const [x1, y1] = at(v, R - (major ? 22 : 16));
      make('line', { x1: x0, y1: y0, x2: x1, y2: y1, class: major ? 'sp-tick major' : 'sp-tick' }, svg);
      if (major) {
        const [tx, ty] = at(v, R - 36);
        const t = make('text', { x: tx, y: ty + 6, class: 'sp-num' }, svg);
        t.textContent = String(v);
      }
    }

    // The needle is drawn pointing to 3 o'clock and rotated into place.
    this.needle = make('line', { x1: CX, y1: CY, x2: CX + R - 14, y2: CY, class: 'sp-needle' }, svg);
    make('circle', { cx: CX, cy: CY, r: 7, class: 'sp-hub' }, svg);

    const read = document.createElement('div');
    read.className = 'sp-read';
    this.root.appendChild(read);
    this.digits = document.createElement('div');
    this.digits.className = 'sp-digits';
    read.appendChild(this.digits);
    const unit = document.createElement('div');
    unit.className = 'sp-unit';
    unit.textContent = 'KM/H';
    read.appendChild(unit);
    this.gear = document.createElement('div');
    this.gear.className = 'sp-gear';
    read.appendChild(this.gear);
  }

  update(s: GameState): void {
    const car = s.car;
    const [lo, hi] = CONFIG.gearBands[car.gear - 1];
    if (car.gear !== this.shownGear) {
      // The band only changes with the gear, so rebuild the arcs then.
      this.shownGear = car.gear;
      this.band.setAttribute('d', arc(lo, hi, R));
      this.shiftZone.setAttribute('d', car.gear < 4 ? arc(hi - SHIFT_ZONE_KMH, hi, R) : '');
      this.gear.textContent = `GEAR ${car.gear}`;
    }
    this.needle.setAttribute('transform', `rotate(${angle(car.speed).toFixed(1)} ${CX} ${CY})`);
    const digits = String(Math.round(car.speed));
    if (this.digits.textContent !== digits) this.digits.textContent = digits;

    const moving = car.engineOn && car.connected;
    // Lugging: below this gear's band. Shift: in the top zone with more gears to go.
    this.root.classList.toggle('lug', moving && car.gear > 1 && car.speed < lo);
    this.root.classList.toggle('shift', moving && car.gear < 4 && car.speed >= hi - SHIFT_ZONE_KMH);
    this.root.classList.toggle('stalled', !car.engineOn);
  }
}
