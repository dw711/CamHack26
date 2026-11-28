// End-screen sync graph: sync across the run as a line, with red dots at each Miss, orange ticks
// along the bottom for each hit, and the two biggest sync losses labelled. Returns an SVG string.
// Plain SVG (no chart library): it is one small fixed picture.

import type { SyncTrace } from '../sim/trace';

const W = 836; // px, matches the WHAT COST YOU box
const H = 104;
const PAD = { left: 34, right: 10, top: 16, bottom: 22 }; // room for the axis labels
const LABELLED = 2; // how many of the biggest sync losses get their cause written on the graph

/** label: turns a loss cause ("SHIFT", "POTHOLE") into the text shown (scenery names). */
export function syncGraphSvg(tr: SyncTrace, endS: number, label: (cause: string) => string): string {
  if (tr.values.length < 2) return '';
  const spanS = Math.max(endS, (tr.values.length - 1) * tr.stepS, 1);
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (t: number) => PAD.left + (t / spanS) * plotW;
  const y = (sync: number) => PAD.top + (1 - sync / 100) * plotH;
  // Sync at any time, read off the samples (for placing the Miss dots on the line).
  const at = (t: number) => {
    const i = Math.min(tr.values.length - 1, Math.max(0, Math.round(t / tr.stepS)));
    return tr.values[i];
  };

  const line = tr.values.map((v, i) => `${x(i * tr.stepS).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const grid = [0, 50, 100]
    .map((v) => `<line class="sg-grid" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y(v)}" y2="${y(v)}"/><text class="sg-axis" x="${PAD.left - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`)
    .join('');
  const misses = tr.marks.filter((m) => m.what === 'sync');
  const hits = tr.marks.filter((m) => m.what === 'car');
  const dots = misses.map((m) => `<circle class="sg-miss" cx="${x(m.t).toFixed(1)}" cy="${y(at(m.t)).toFixed(1)}" r="4"/>`).join('');
  const ticks = hits.map((m) => `<line class="sg-hit" x1="${x(m.t).toFixed(1)}" x2="${x(m.t).toFixed(1)}" y1="${H - PAD.bottom}" y2="${H - PAD.bottom - 8}"/>`).join('');
  const labels = [...misses]
    .sort((a, b) => b.amount - a.amount)
    .slice(0, LABELLED)
    .map((m) => {
      const lx = Math.min(W - PAD.right - 4, Math.max(PAD.left + 4, x(m.t)));
      const anchor = lx > W * 0.8 ? 'end' : lx < W * 0.2 ? 'start' : 'middle';
      return `<text class="sg-label" x="${lx.toFixed(1)}" y="${Math.max(12, y(at(m.t)) - 9).toFixed(1)}" text-anchor="${anchor}">${label(m.cause)}</text>`;
    })
    .join('');
  const time = `<text class="sg-axis" x="${PAD.left}" y="${H - 5}">0 s</text><text class="sg-axis" x="${W - PAD.right}" y="${H - 5}" text-anchor="end">${Math.round(spanS)} s</text>`;

  return `<svg class="sync-graph" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Sync over the run">${grid}${ticks}<polyline class="sg-line" points="${line}"/>${dots}${labels}${time}</svg>`;
}
