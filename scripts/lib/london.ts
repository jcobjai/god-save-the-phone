/**
 * London street layer for the bake: placed street furniture and painted road markings.
 * Everything here is visual. Markings go in their own `mrk_*` meshes, so ground colliders never see them.
 * Works in map coords [e, n].
 */
import { LONDON as L } from '../../src/config';
import { type Pt, hash01 } from '../../src/map/geom2d';
import { PALETTE } from '../../src/palette';
import type { Tags } from '../../src/map/heights';
import { kerbLines } from '../../src/map/kerbLines';
import { tileLayer } from '../../src/map/tiles';
import type { CityContext } from './buildings';
import { band, kerbRuns } from './kerbLines';
import { type MeshBuilder, type V3, srgbHex } from './glb';

export interface LondonRoad {
  pts: readonly Pt[];
  width: number;
  cls: string;
  name: string;
  tags: Tags;
}
export interface PlacedProp {
  type: string;
  p: Pt;
}

const world = (p: Pt, y: number): V3 => [p[0], y, -p[1]];
const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);

interface Seg {
  a: Pt;
  b: Pt;
  road: number;
}
const CELL = 24;
/** Nearest-road queries over all carriageways. */
export class RoadIndex {
  private readonly cells = new Map<string, Seg[]>();
  constructor(readonly roads: readonly LondonRoad[]) {
    const pad = 22;
    roads.forEach((r, road) => {
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const a = r.pts[i]!;
        const b = r.pts[i + 1]!;
        const seg = { a, b, road };
        for (let x = Math.floor((Math.min(a[0], b[0]) - pad) / CELL); x <= Math.floor((Math.max(a[0], b[0]) + pad) / CELL); x++)
          for (let y = Math.floor((Math.min(a[1], b[1]) - pad) / CELL); y <= Math.floor((Math.max(a[1], b[1]) + pad) / CELL); y++) {
            const k = `${x},${y}`;
            const list = this.cells.get(k);
            if (list) list.push(seg);
            else this.cells.set(k, [seg]);
          }
      }
    });
  }
  /** Nearest road centre-line point, optionally ignoring some roads. */
  nearest(p: Pt, skip: (road: number) => boolean = () => false): { q: Pt; t: Pt; d: number; road: number } | null {
    let best: { q: Pt; t: Pt; d: number; road: number } | null = null;
    for (const s of this.cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) {
      if (skip(s.road)) continue;
      const dx = s.b[0] - s.a[0];
      const dy = s.b[1] - s.a[1];
      const len = Math.hypot(dx, dy);
      if (len < 1e-6) continue;
      const k = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / (len * len)));
      const q: Pt = [s.a[0] + dx * k, s.a[1] + dy * k];
      const d = dist(p, q);
      if (!best || d < best.d) best = { q, t: [dx / len, dy / len], d, road: s.road };
    }
    return best;
  }
  /** Is the point on some other road's carriageway? */
  onOther(p: Pt, own: number, margin: number): boolean {
    for (const s of this.cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) {
      if (s.road === own) continue;
      const r = this.roads[s.road]!;
      const dx = s.b[0] - s.a[0];
      const dy = s.b[1] - s.a[1];
      const l2 = dx * dx + dy * dy || 1;
      const k = Math.max(0, Math.min(1, ((p[0] - s.a[0]) * dx + (p[1] - s.a[1]) * dy) / l2));
      if (Math.hypot(p[0] - s.a[0] - dx * k, p[1] - s.a[1] - dy * k) < r.width / 2 + margin) return true;
    }
    return false;
  }
}

/** Points every `step` metres along a polyline, with the local direction. */
function* walk(pts: readonly Pt[], step: number, start: number): Generator<{ p: Pt; t: Pt; s: number }> {
  let walked = 0;
  let next = start;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    const len = dist(a, b);
    if (len < 1e-6) continue;
    const t: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    while (next <= walked + len) {
      const k = next - walked;
      yield { p: [a[0] + t[0] * k, a[1] + t[1] * k], t, s: next };
      next += step;
    }
    walked += len;
  }
}
const lengthOf = (pts: readonly Pt[]): number => pts.slice(1).reduce((s, p, i) => s + dist(p, pts[i]!), 0);
/** Point to the left (+) or right (-) of travel. */
export const side = (p: Pt, t: Pt, d: number): Pt => [p[0] - t[1] * d, p[1] + t[0] * d];
const along = (p: Pt, t: Pt, d: number): Pt => [p[0] + t[0] * d, p[1] + t[1] * d];

// ---------------------------------------------------------------------------
// Furniture
// ---------------------------------------------------------------------------

/** Lamps along both kerbs, staggered, skipping junctions and buildings. */
export function placeLamps(index: RoadIndex, plazas: readonly (readonly Pt[])[], ctx: CityContext, existing: readonly Pt[], inside: (p: Pt) => boolean): PlacedProp[] {
  const out: PlacedProp[] = [];
  const taken: Pt[] = [...existing];
  const tryPlace = (p: Pt): void => {
    if (!inside(p) || ctx.occupied(p, 0.4) || taken.some((q) => dist(p, q) < L.lampMinGap)) return;
    taken.push(p);
    out.push({ type: 'lamp', p });
  };
  index.roads.forEach((r, i) => {
    if (!L.lampClasses.includes(r.cls)) return;
    let k = Math.floor(hash01(i, 5) * 2);
    for (const w of walk(r.pts, L.lampSpacing / 2, 4)) {
      const p = side(w.p, w.t, (k++ % 2 ? 1 : -1) * (r.width / 2 + L.lampKerb));
      if (!index.onOther(p, i, 0.5)) tryPlace(p);
    }
  });
  plazas.forEach((pts, i) => {
    let k = i;
    for (const w of walk(pts, L.lampSpacing, 8)) {
      const p = side(w.p, w.t, (k++ % 2 ? 1 : -1) * 1.9);
      if (!index.onOther(p, -1, 0.4)) tryPlace(p);
    }
  });
  return out;
}

/** Bollards across the mouths of pedestrian streets. */
export function placeBollards(index: RoadIndex, plazas: readonly (readonly Pt[])[], ctx: CityContext, inside: (p: Pt) => boolean): PlacedProp[] {
  const out: PlacedProp[] = [];
  for (const pts of plazas) {
    if (lengthOf(pts) < 14) continue;
    for (const rev of [false, true]) {
      const line = rev ? [...pts].reverse() : pts;
      const near = index.nearest(line[0]!);
      if (!near || near.d > 12) continue;
      // First point along the street that is clear of the carriageway.
      for (const w of walk(line, 0.5, 0)) {
        if (w.s > 14) break;
        if (index.onOther(w.p, -1, 0.9)) continue;
        for (const k of [-2.1, -0.7, 0.7, 2.1]) {
          const p = side(w.p, w.t, k);
          if (inside(p) && !ctx.occupied(p, 0.3) && !index.onOther(p, -1, 0.3) && !out.some((o) => dist(o.p, p) < 1)) out.push({ type: 'bollard', p });
        }
        break;
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Markings
// ---------------------------------------------------------------------------

export interface Crossing {
  at: Pt;
  /** Road direction. */
  t: Pt;
  width: number;
  road: number;
}

/** Zebras: every mapped one, plus a few side-street crossings picked by hash. */
export function findZebras(index: RoadIndex, tagged: readonly Pt[], candidates: readonly Pt[], signals: readonly Pt[], inside: (p: Pt) => boolean): Crossing[] {
  const out: Crossing[] = [];
  const addAt = (p: Pt, minGap: number): void => {
    const near = index.nearest(p, (r) => index.roads[r]!.cls === 'service');
    if (!near || near.d > 6 || !inside(near.q) || out.some((o) => dist(o.at, near.q) < minGap)) return;
    // Not where another road runs through the stripes.
    if (index.roads[near.road]!.width < 3.5) return;
    for (const k of [-2, 0, 2]) {
      const q = along(near.q, near.t, k);
      const other = index.nearest(q, (r) => r === near.road || index.roads[r]!.name === index.roads[near.road]!.name || index.roads[r]!.cls === 'service');
      if (other && other.d < index.roads[other.road]!.width / 2 + 0.5) return;
    }
    out.push({ at: near.q, t: near.t, width: index.roads[near.road]!.width, road: near.road });
  };
  for (const p of tagged) addAt(p, 10);
  candidates.forEach((p, i) => {
    if (hash01(i, 77) < L.extraZebraChance && !signals.some((s) => dist(s, p) < 18)) addAt(p, 45);
  });
  return out;
}

export interface MarkingStats {
  zebras: number;
  yellow: number;
  cycle: number;
}

/** Signals mapped on the carriageway: step them to the near kerb, facing the traffic they stop. */
export interface SignalSpot {
  p: Pt;
  facing: Pt;
  stop: { at: Pt; t: Pt; width: number } | null;
}
export function placeSignal(index: RoadIndex, p: Pt): SignalSpot {
  const near = index.nearest(p, (r) => index.roads[r]!.cls === 'service');
  if (!near || near.d > index.roads[near.road]!.width / 2 + 1) return { p, facing: near ? [near.q[0] - p[0], near.q[1] - p[1]] : [0, 1], stop: null };
  const r = index.roads[near.road]!;
  // Drive on the left: traffic along +t keeps to its left kerb.
  const spot = side(near.q, near.t, r.width / 2 + 0.55);
  const at = along(near.q, near.t, -1.6);
  return { p: spot, facing: [-near.t[0], -near.t[1]], stop: index.onOther(at, near.road, 0.3) ? null : { at, t: near.t, width: r.width } };
}

/** Traffic islands: in the middle of wide two-way roads at signals near the box junctions, with a hatched gore each side. */
export function placeIslands(index: RoadIndex, stops: readonly NonNullable<SignalSpot['stop']>[], ctx: CityContext, inside: (p: Pt) => boolean): { at: Pt; t: Pt }[] {
  const out: { at: Pt; t: Pt }[] = [];
  // One on each wide approach to a box junction.
  for (const b of L.boxes)
    for (let k = 0; k < 72; k++) {
      const r = Math.max(...b.half) + L.island.fromBox;
      const a = (k / 72) * Math.PI * 2;
      const near = index.nearest([b.x + r * Math.cos(a), -b.z + r * Math.sin(a)], (i) => index.roads[i]!.cls === 'service');
      if (!near || near.d > 1.2 || index.roads[near.road]!.width < L.island.minRoad) continue;
      const own = index.roads[near.road]!.name;
      const other = index.nearest(near.q, (i) => i === near.road || (own !== '' && index.roads[i]!.name === own) || index.roads[i]!.cls === 'service');
      if (other && other.d < index.roads[other.road]!.width / 2 + 1) continue;
      if (!inside(near.q) || ctx.occupied(near.q, 2) || out.some((o) => dist(o.at, near.q) < 12)) continue;
      out.push({ at: near.q, t: near.t });
    }
  for (const s of stops) {
    if (s.width < L.island.minRoad || !L.boxes.some((b) => Math.hypot(b.x - s.at[0], -b.z - s.at[1]) < L.islandReach)) continue;
    const at = along(s.at, s.t, -6);
    const near = index.nearest(at);
    if (!near || !inside(at) || ctx.occupied(at, 2) || out.some((o) => dist(o.at, at) < 14) || index.onOther(at, near.road, 1)) continue;
    out.push({ at, t: s.t });
  }
  return out;
}

/** Pavement A-boards along the shopping streets. */
export function placeABoards(index: RoadIndex, shopping: readonly string[], ctx: CityContext, inside: (p: Pt) => boolean): PlacedProp[] {
  const out: PlacedProp[] = [];
  index.roads.forEach((r, i) => {
    if (!shopping.includes(r.name) || r.cls === 'service') return;
    let k = i;
    for (const w of walk(r.pts, L.aboardSpacing, 9 + (i % 5) * 3)) {
      const p = side(w.p, w.t, (k++ % 2 ? 1 : -1) * (r.width / 2 + 1.9));
      if (inside(p) && !ctx.occupied(p, 0.8) && !index.onOther(p, i, 1) && !out.some((o) => dist(o.p, p) < 9)) out.push({ type: 'aboard', p });
    }
  });
  return out;
}

export function emitMarkings(index: RoadIndex, islands: readonly { at: Pt; t: Pt }[], stops: readonly NonNullable<SignalSpot['stop']>[], zebras: readonly Crossing[], kerbs: readonly (readonly Pt[])[], builderAt: (p: Pt) => MeshBuilder, inside: (p: Pt) => boolean): MarkingStats {
  const stats = { zebras: zebras.length, yellow: 0, cycle: 0 };
  const white: V3 = [0.66, 0.66, 0.61];
  const yellow: V3 = srgbHex(PALETTE.yellowLine, 1.05);
  const red: V3 = srgbHex(PALETTE.redRoute, 1.05);
  /** Flat strip from a to b, w wide, facing up. */
  const strip = (a: Pt, b: Pt, w: number, color: V3, tile = 'prop_white', v0 = 0, v1 = 0): void => {
    const len = dist(a, b) || 1;
    const t: Pt = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    const y = L.markingHeight;
    const k = tile === 'prop_white' ? 0.1 : 1;
    builderAt(a).addQuad(world(side(a, t, -w / 2), y), world(side(b, t, -w / 2), y), world(side(b, t, w / 2), y), world(side(a, t, w / 2), y), color, color, color, color, {
      layer: tileLayer(tile),
      flat: true,
      uv: [[k, v0], [k, v1], [0, v1], [0, v0]],
    });
  };
  // White hatching before and after each island.
  for (const is of islands) {
    for (const e of [-1, 1])
      for (let k = 0; k < 5; k++) {
        const c = along(is.at, is.t, e * (L.island.length / 2 + 0.6 + k * 1.1));
        const w = (L.island.width / 2) * (1 - k / 5.5);
        strip(along(side(c, is.t, -w), is.t, -0.35 * e), along(side(c, is.t, w), is.t, 0.35 * e), 0.14, white);
      }
  }
  // Stop lines at signals: the left half of the road only.
  for (const st of stops) {
    strip(side(st.at, st.t, 0.15), side(st.at, st.t, st.width / 2 - 0.35), L.stopLine, white);
  }
  // Box junctions: a border and two sets of diagonals, clipped to the box and to the carriageway.
  for (const bx of L.boxes) {
    const t: Pt = [Math.sin(bx.heading), Math.cos(bx.heading)];
    const c: Pt = [bx.x, -bx.z];
    const [hx, hy] = bx.half;
    const at = (u: number, v: number): Pt => side(along(c, t, u), t, v);
    const line = (u0: number, v0: number, u1: number, v1: number): void => {
      // Short pieces, so the parts that would run over a pavement or island drop out.
      const len = Math.hypot(u1 - u0, v1 - v0);
      const n = Math.max(1, Math.ceil(len / 1.2));
      for (let k = 0; k < n; k++) {
        const a = at(u0 + ((u1 - u0) * k) / n, v0 + ((v1 - v0) * k) / n);
        const b = at(u0 + ((u1 - u0) * (k + 1)) / n, v0 + ((v1 - v0) * (k + 1)) / n);
        if (index.onOther(a, -1, -0.3) && index.onOther(b, -1, -0.3)) strip(a, b, 0.11, yellow);
      }
    };
    if (bx.diagonal) {
      // FB-1211-17: Oxford Circus is a diagonal crossing, not a box: a crossing over each arm and two corner to corner,
      // each a band between two lines of white studs. No yellow.
      const D = L.diagonal;
      const dashes = (u0: number, v0: number, u1: number, v1: number): void => {
        const len = Math.hypot(u1 - u0, v1 - v0);
        for (let d = 0; d + D.dash <= len; d += D.dash + D.gap) {
          const a = at(u0 + ((u1 - u0) * d) / len, v0 + ((v1 - v0) * d) / len);
          const b = at(u0 + ((u1 - u0) * (d + D.dash)) / len, v0 + ((v1 - v0) * (d + D.dash)) / len);
          if (index.onOther(a, -1, -0.3) && index.onOther(b, -1, -0.3)) strip(a, b, D.width, white);
        }
      };
      const band = (u0: number, v0: number, u1: number, v1: number): void => {
        const len = Math.hypot(u1 - u0, v1 - v0);
        const nu = (-(v1 - v0) / len) * (D.band / 2);
        const nv = ((u1 - u0) / len) * (D.band / 2);
        dashes(u0 + nu, v0 + nv, u1 + nu, v1 + nv);
        dashes(u0 - nu, v0 - nv, u1 - nu, v1 - nv);
      };
      const o = D.band / 2 + D.out;
      band(hx + o, -hy - D.reach, hx + o, hy + D.reach);
      band(-hx - o, -hy - D.reach, -hx - o, hy + D.reach);
      band(-hx - D.reach, hy + o, hx + D.reach, hy + o);
      band(-hx - D.reach, -hy - o, hx + D.reach, -hy - o);
      band(-hx, -hy, hx, hy);
      band(-hx, hy, hx, -hy);
      continue;
    }
    line(-hx, -hy, hx, -hy);
    line(hx, -hy, hx, hy);
    line(hx, hy, -hx, hy);
    line(-hx, hy, -hx, -hy);
    for (let o = -(hx + hy); o < hx + hy; o += L.boxSpacing) {
      // u - v = o, and u + v = o.
      const lo = Math.max(-hx, o - hy);
      const hi = Math.min(hx, o + hy);
      if (hi - lo < 0.4) continue;
      line(lo, lo - o, hi, hi - o);
      line(lo, o - lo, hi, o - hi);
    }
  }
  /** Inside a box junction (grown by `pad`)? Its hatching replaces every other marking. */
  const inBox = (p: Pt, pad: number): boolean =>
    L.boxes.some((bx) => {
      const t: Pt = [Math.sin(bx.heading), Math.cos(bx.heading)];
      const d: Pt = [p[0] - bx.x, p[1] + bx.z];
      return Math.abs(d[0] * t[0] + d[1] * t[1]) < bx.half[0] + pad && Math.abs(-d[0] * t[1] + d[1] * t[0]) < bx.half[1] + pad;
    });
  const cycleAt: Pt[] = [];
  const busAt: Pt[] = [];
  for (const z of zebras) {
    const n = Math.max(3, Math.floor((z.width - 0.4) / (L.zebra.stripe * 2)));
    for (let i = 0; i < n; i++) {
      const c = side(z.at, z.t, (i - (n - 1) / 2) * L.zebra.stripe * 2);
      strip(along(c, z.t, -L.zebra.length / 2), along(c, z.t, L.zebra.length / 2), L.zebra.stripe, white);
    }
    // Zig-zags on the approaches.
    for (const e of [-1, 1])
      for (const s2 of [-1, 1]) {
        let prev = along(side(z.at, z.t, s2 * (z.width / 2 - 0.5)), z.t, e * (L.zebra.length / 2 + 2));
        for (let k = 1; k <= 4; k++) {
          const next = along(side(z.at, z.t, s2 * (z.width / 2 - (k % 2 ? 0.95 : 0.5))), z.t, e * (L.zebra.length / 2 + 2 + k * 1.7));
          if (!index.onOther(next, z.road, 0.4)) strip(prev, next, 0.13, white);
          prev = next;
        }
      }
    // Give-way dashes either side.
    for (const e of [-1, 1])
      for (let i = 0; i < n; i++) {
        const c = along(side(z.at, z.t, (i - (n - 1) / 2) * L.zebra.stripe * 2), z.t, e * (L.zebra.length / 2 + 1));
        strip(side(c, z.t, -0.3), side(c, z.t, 0.3), 0.22, white);
      }
  }
  index.roads.forEach((r, i) => {
    const total = lengthOf(r.pts);
    const t = r.tags;
    const cycles = (k: string): boolean => ['lane', 'track', 'share_busway'].includes(t[k] ?? '') || ['lane', 'track'].includes(t['cycleway:both'] ?? '') || (t.cycleway ?? '') === 'lane';
    const lanes = { 1: cycles('cycleway:left'), [-1]: cycles('cycleway:right') } as Record<number, boolean>;
    for (const s of [1, -1]) {
      const cycle = lanes[s] && r.width >= 5;
      if (!cycle) continue;
      const step = L.markingStep;
      const pts = [...walk(r.pts, step, 0)];
      for (let k = 0; k + 1 < pts.length; k++) {
        const a = pts[k]!;
        const b = pts[k + 1]!;
        if (a.s < L.junctionClear || b.s > total - L.junctionClear) continue;
        const off = r.width / 2 - (L.cycle.width / 2 + 0.25);
        const pa = side(a.p, a.t, s * off);
        const pb = side(b.p, b.t, s * off);
        if (!inside(pa) || !inside(pb) || index.onOther(pa, i, 0.6) || index.onOther(pb, i, 0.6)) continue;
        if (zebras.some((z) => dist(z.at, a.p) < L.zebra.length + 8)) continue;
        if (inBox(pa, 0.5) || inBox(pb, 0.5)) continue;
        cycleAt.push(pa, pb);
        const [f, g] = s > 0 ? [pa, pb] : [pb, pa]; // the white edge line is on the tile's left, towards traffic
        strip(g, f, L.cycle.width, [1, 1, 1], 'mrk_cycle', (a.s / step) % 2 ? 0.5 : 0, (a.s / step) % 2 ? 1 : 0.5);
        stats.cycle += step;
      }
    }
  });
  // Step 95: the lines at the kerb follow the kerb (`kerbs`: the road's outline, that far in from it).
  const lined = index.roads.map((r) => kerbLines(r.cls, r.name));
  const lineAt = (p: Pt): number => {
    if (!inside(p) || inBox(p, 0.5) || cycleAt.some((q) => dist(q, p) < 3.5)) return -1;
    if (zebras.some((z) => dist(z.at, p) < L.zebra.length + 8)) return -1;
    // The road whose kerb it is.
    const near = index.nearest(p);
    return near ? lined[near.road]! : 0;
  };
  for (const run of kerbRuns(kerbs, lineAt, L.kerbLine)) {
    const c = run.kind === 2 ? red : yellow;
    for (const off of [0, L.yellow.gap])
      for (const q of band(run.pts, run.closed, off, L.yellow.width)) {
        const y = L.markingHeight;
        builderAt(q[0]).addQuad(world(q[0], y), world(q[1], y), world(q[2], y), world(q[3], y), c, c, c, c, { layer: tileLayer('prop_white'), flat: true, uv: [[0.1, 0], [0.1, 0], [0, 0], [0, 0]] });
      }
    for (let i = 0; i + 1 < run.pts.length; i++) stats.yellow += dist(run.pts[i]!, run.pts[i + 1]!);
  }
  // "BUS" on the kerb side of the primary roads.
  index.roads.forEach((r, i) => {
    if (r.cls !== 'primary' || r.width < 6) return;
    const total = lengthOf(r.pts);
    for (const w of walk(r.pts, L.busWordSpacing, 16)) {
      if (w.s > total - 12) break;
      const c = side(w.p, w.t, r.width / 2 - 1.75);
      if (!inside(c) || index.onOther(c, i, 0.8) || inBox(c, 2) || zebras.some((z) => dist(z.at, c) < 9) || cycleAt.some((q) => dist(q, c) < 5) || stops.some((q) => dist(q.at, c) < 8)) continue;
      busAt.push(c);
      const a = along(c, w.t, -L.busWord.long / 2);
      const b = along(c, w.t, L.busWord.long / 2);
      const y = L.markingHeight;
      builderAt(a).addQuad(world(side(a, w.t, -0.8), y), world(side(b, w.t, -0.8), y), world(side(b, w.t, 0.8), y), world(side(a, w.t, 0.8), y), [0.95, 0.95, 0.95], undefined, undefined, undefined, {
        layer: tileLayer('mrk_bus'),
        flat: true,
        uv: [[1, 0], [1, 1], [0, 1], [0, 0]],
      });
    }
  });
  // Centre-line dashes on the bigger roads, only where no other carriageway or marking shares the spot.
  index.roads.forEach((r, i) => {
    if (!L.dash.classes.includes(r.cls)) return;
    const total = lengthOf(r.pts);
    const pts = [...walk(r.pts, L.dash.length + L.dash.gap, L.dash.clear)];
    for (const w of pts) {
      if (w.s + L.dash.length > total - L.dash.clear) break;
      const a = w.p;
      const b = along(w.p, w.t, L.dash.length);
      const mid = along(w.p, w.t, L.dash.length / 2);
      if (!inside(a) || !inside(b) || [a, mid, b].some((q) => index.onOther(q, i, 0.1)) || inBox(mid, 1.5) || islands.some((q) => dist(q.at, mid) < 9)) continue;
      if (zebras.some((z) => dist(z.at, mid) < L.zebra.length + 3) || busAt.some((q) => dist(q, mid) < 3.6)) continue;
      if (stops.some((q) => dist(q.at, mid) < 2.6)) continue;
      strip(a, b, L.dash.width, white);
    }
  });
  return stats;
}
