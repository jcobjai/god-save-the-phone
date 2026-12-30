import * as THREE from 'three';
import { GFX } from '../config';
import { foretold } from '../core/foretold';
import { hash01, simplifyLine } from '../map/geom2d';
import { PAV, avenue, marketRect } from '../map/marketPlan';
import type { LocalRect } from '../map/projection';
import type { NavData, XZ } from '../map/types';

/**
 * GFX-MAP, step 144: which way slabs are laid. They all lay square to the map, so on most streets they ran askew to the
 * kerb. A mason lays them along it. A coarse picture of the map says which length of street is nearest each place, and the
 * ground's shader (`look.ts`) weighs the few it finds there against each other by how far their kerbs are, so that where two
 * streets meet the slabs of one stop against the other's in a clean line.
 */
const L = GFX.laying;
const ROW = 256;
/** How far (m) to either side to feel how fast one kerb draws nearer than the other. */
const FEEL = 0.05;
const BUTT = (L.edge.turn * Math.PI) / 180;

export interface Length {
  a: XZ;
  b: XZ;
  /** Half the street's width (m). */
  half: number;
  /** Step 317: what it is paved with (`STONE`); slabs if not said. */
  stone?: number;
}
/** Step 317: big sawn slabs; small granite setts; slabs with a band of setts across every few metres. */
export const STONE = { slabs: 0, setts: 1, bands: 2 } as const;
export interface Laying {
  /** Which length is nearest (from 1; 0 for none), two bytes to a place. */
  ids: Uint8Array;
  w: number;
  h: number;
  /** Two points a length: its ends; and its way (cos, sin) and half its street's width. */
  lengths: Float32Array;
  count: number;
  /** The way slabs run at (x, z), radians. The shader's `laidAt`. */
  at(x: number, z: number): number;
  /** What is laid there (`STONE`). */
  stone(x: number, z: number): number;
  /** How much farther the next kerb is that has other stones, or has them laid another way (m): nought on the joint between them. */
  joint(x: number, z: number): number;
  /** Step 369: whether the granite edge between setts and slabs is there. */
  edged(x: number, z: number): boolean;
  /** Step 385: how far the nearest joint between two stones of that edge is (m). The shader's `laidButt.x`. */
  butt(x: number, z: number): number;
}

const turned = (s: Length): number => {
  const half = Math.round(180 / L.step);
  const k = Math.round(((Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]) / Math.PI) * 180) / L.step);
  // Drawn from either end it is the same street.
  return ((((k % half) + half) % half) * L.step * Math.PI) / 180;
};

/** A street's line as lengths to lay along: a bend in a few, not a fan of slivers. */
export const lengthsOf = (points: readonly XZ[], half: number, stone = 0): Length[] => {
  const p = simplifyLine(points, L.bend).map(([x, z]): XZ => [x, z]);
  return p.slice(1).map((b, i) => ({ a: p[i]!, b, half, stone }));
};

/** What each street for walking is paved with: the same all along it, though the map has it in pieces; where one turns off it may be other stones. */
export function stonesOf(edges: readonly { a: number; b: number; points: readonly XZ[] }[]): number[] {
  const up = edges.map((_, i) => i);
  const top = (i: number): number => (up[i] === i ? i : (up[i] = top(up[i]!)));
  const ends = new Map<number, { i: number; way: XZ }[]>();
  const way = (p: XZ, q: XZ): XZ => {
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  };
  edges.forEach(({ a, b, points: p }, i) => {
    for (const [node, w] of [[a, way(p[0]!, p[1]!)], [b, way(p.at(-1)!, p.at(-2)!)]] as const) {
      for (const o of ends.get(node) ?? []) if (o.way[0] * w[0] + o.way[1] * w[1] < -Math.cos((L.same * Math.PI) / 180)) up[Math.max(top(i), top(o.i))] = Math.min(top(i), top(o.i));
      ends.set(node, [...(ends.get(node) ?? []), { i, way: w }]);
    }
  });
  return edges.map((_, i) => {
    const [x, z] = edges[top(i)]!.points[0]!;
    const h = hash01(Math.round(x) * 73856 + Math.round(z) * 19349);
    return h < L.setts ? STONE.setts : h < L.setts + L.bands ? STONE.bands : STONE.slabs;
  });
}

export function layingOf(all: readonly Length[], b: LocalRect): Laying {
  const use = all.filter((s) => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 0.05).slice(0, 65535);
  const m = L.metres;
  const [w, h] = [Math.ceil((b.maxX - b.minX) / m), Math.ceil((b.maxZ - b.minZ) / m)];
  const near = new Float32Array(w * h).fill(L.reach);
  const which = new Uint16Array(w * h);
  const lengths = new Float32Array(ROW * 2 * Math.max(1, Math.ceil(use.length / ROW)) * 4);
  const far = (s: Length, x: number, z: number): number => {
    const [ux, uz] = [s.b[0] - s.a[0], s.b[1] - s.a[1]];
    const raw = ((x - s.a[0]) * ux + (z - s.a[1]) * uz) / (ux * ux + uz * uz);
    const t = Math.max(0, Math.min(1, raw));
    const d = Math.hypot(s.a[0] + ux * t - x, s.a[1] + uz * t - z);
    // Step 514: past the point two run from, the one that would go on less that way has it.
    return d - s.half + (L.edge.past * Math.abs(raw - t) * Math.hypot(ux, uz)) / Math.max(d, 1e-4);
  };
  /** From the nearest point of a length to (x, z), 1 m long. */
  const from = (s: Length, x: number, z: number): XZ => {
    const [ux, uz] = [s.b[0] - s.a[0], s.b[1] - s.a[1]];
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * ux + (z - s.a[1]) * uz) / (ux * ux + uz * uz)));
    const [dx, dz] = [x - s.a[0] - ux * t, z - s.a[1] - uz * t];
    const l = Math.max(Math.hypot(dx, dz), 1e-4);
    return [dx / l, dz / l];
  };
  use.forEach((s, i) => {
    const way = turned(s);
    lengths.set([...s.a, ...s.b, Math.cos(way), Math.sin(way), s.half, s.stone ?? 0], i * 8);
    const pad = L.reach + s.half;
    const x0 = Math.max(0, Math.floor((Math.min(s.a[0], s.b[0]) - pad - b.minX) / m));
    const x1 = Math.min(w - 1, Math.ceil((Math.max(s.a[0], s.b[0]) + pad - b.minX) / m));
    const z0 = Math.max(0, Math.floor((Math.min(s.a[1], s.b[1]) - pad - b.minZ) / m));
    const z1 = Math.min(h - 1, Math.ceil((Math.max(s.a[1], s.b[1]) + pad - b.minZ) / m));
    for (let iz = z0; iz <= z1; iz++)
      for (let ix = x0; ix <= x1; ix++) {
        const d = far(s, b.minX + (ix + 0.5) * m, b.minZ + (iz + 0.5) * m);
        if (d >= near[iz * w + ix]!) continue;
        near[iz * w + ix] = d;
        which[iz * w + ix] = i + 1;
      }
  });
  const ids = new Uint8Array(w * h * 4);
  which.forEach((v, k) => ids.set([v & 255, v >> 8, 0, 255], k * 4));
  const weigh = (x: number, z: number): { s?: Length; d: number }[] => {
    const [ix, iz] = [Math.floor((x - b.minX) / m - 0.5), Math.floor((z - b.minZ) / m - 0.5)];
    const found = new Map<string, { s: Length; d: number }>();
    for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const v = ix + i < 0 || iz + j < 0 || ix + i >= w || iz + j >= h ? 0 : which[(iz + j) * w + ix + i]!;
      if (!v) continue;
      const s = use[v - 1]!;
      const [d, key] = [far(s, x, z), `${turned(s)},${s.stone ?? 0}`];
      if (d < (found.get(key)?.d ?? Infinity)) found.set(key, { s, d });
    }
    return [...found.values()].sort((p, q) => p.d - q.d);
  };
  // Step 514: as far as one walks to it, twice over: by how fast the one kerb nears as the other goes.
  const joint = (x: number, z: number): number => {
    const [p, q] = weigh(x, z);
    if (!q) return L.reach;
    const more = (u: number, v: number): number => far(q.s!, u, v) - far(p!.s!, u, v);
    const fast = Math.hypot(more(x + FEEL, z) - more(x - FEEL, z), more(x, z + FEEL) - more(x, z - FEEL)) / (4 * FEEL);
    return fast < L.edge.slow ? L.reach : (q.d - p!.d) / fast;
  };
  return {
    ids, w, h, lengths, count: use.length,
    at: (x, z) => { const s = weigh(x, z)[0]?.s; return s ? turned(s) : 0; },
    stone: (x, z) => weigh(x, z)[0]?.s?.stone ?? 0,
    joint,
    // (Going across, the one kerb comes as much nearer as the other goes away.)
    butt: (x, z) => {
      const [p, q] = weigh(x, z);
      if (!q) return 9;
      const [a, b] = [from(p!.s!, x, z), from(q.s!, x, z)];
      const turn = Math.floor(Math.atan2(b[1] - a[1], b[0] - a[0]) / BUTT + 0.5) * BUTT;
      const along = (z * Math.cos(turn) - x * Math.sin(turn)) / L.edge.long;
      return Math.abs(along - Math.floor(along) - 0.5) * -L.edge.long + 0.5 * L.edge.long;
    },
    edged: (x, z) => { const [p, q] = weigh(x, z); return !!q && ((p!.s!.stone ?? 0) === STONE.setts) !== ((q.s!.stone ?? 0) === STONE.setts) && joint(x, z) < L.edge.wide; },
  };
}

export const layingUniforms = {
  uLaid: { value: null as THREE.Texture | null },
  uLengths: { value: null as THREE.Texture | null },
  /** The picture's corner (x, z); 1 when there is one. */
  uLaidAt: { value: new THREE.Vector3(0, 0, 0) },
};

/** For a fragment shader: `laidAt(p)`: which way slabs run at `p` (cos, sin), how far off the joint to those laid another way or to other stones is (about, m), and which stones (`STONE`; 10 more where the others are setts and these are not, or these are and they are not). */
export const LAYING_GLSL = /* glsl */ `
uniform highp sampler2D uLaid;
uniform highp sampler2D uLengths;
uniform vec3 uLaidAt;
int laidId(ivec2 at, ivec2 size) {
  if (at.x < 0 || at.y < 0 || at.x >= size.x || at.y >= size.y) return 0;
  vec2 q = texelFetch(uLaid, at, 0).rg * 255.0 + 0.5;
  return int(q.x) + int(q.y) * 256;
}
// Step 385: of the granite edge there: how far the nearest joint across it is (m), and which stone it is.
vec2 laidButt = vec2(9.0, 0.0);
// From the nearest point of the length e, 1 m long; d: how far that is, and a little more beyond its own ends (step 514: past the point two run from, the one that would go on less that way has it).
vec2 laidFrom(vec2 p, vec4 e, out float d) {
  vec2 u = e.zw - e.xy;
  float raw = dot(p - e.xy, u) / dot(u, u);
  float on = clamp(raw, 0.0, 1.0);
  vec2 to = p - e.xy - u * on;
  d = max(length(to), 1e-4);
  to /= d;
  d += ${L.edge.past.toFixed(3)} * abs(raw - on) * length(u) / d;
  return to;
}
float laidMore(vec2 p, vec4 a, vec4 b) {
  float da;
  float db;
  laidFrom(p, a, da);
  laidFrom(p, b, db);
  return db - da;
}
vec4 laidAt(vec2 p) {
  if (uLaidAt.z < 0.5) return vec4(1.0, 0.0, 9.0, 0.0);
  ivec2 size = textureSize(uLaid, 0);
  ivec2 at = ivec2(floor((p - uLaidAt.xy) / ${L.metres.toFixed(2)} - 0.5));
  int ids[4] = int[](laidId(at, size), laidId(at + ivec2(1, 0), size), laidId(at + ivec2(0, 1), size), laidId(at + ivec2(1, 1), size));
  bool one = ids[0] == ids[1] && ids[1] == ids[2] && ids[2] == ids[3];
  if (one) {
    if (ids[0] == 0) return vec4(1.0, 0.0, 9.0, 0.0);
    vec4 all = texelFetch(uLengths, ivec2(((ids[0] - 1) % ${ROW}) * 2 + 1, (ids[0] - 1) / ${ROW}), 0);
    return vec4(all.xy, 9.0, all.w);
  }
  float best = 1e6;
  float next = 1e6;
  vec3 way = vec3(1.0, 0.0, 0.0);
  float other = 0.0;
  vec2 toBest = vec2(0.0);
  vec2 toNext = vec2(0.0);
  vec4 bestE = vec4(0.0, 0.0, 1.0, 0.0);
  vec4 nextE = bestE;
  for (int k = 0; k < 4; k++) {
    if (ids[k] == 0) continue;
    ivec2 cell = ivec2(((ids[k] - 1) % ${ROW}) * 2, (ids[k] - 1) / ${ROW});
    vec4 e = texelFetch(uLengths, cell, 0);
    float d;
    vec2 to = laidFrom(p, e, d);
    vec4 own = texelFetch(uLengths, cell + ivec2(1, 0), 0);
    d -= own.z;
    bool same = distance(own.xyw, way) < 0.001;
    if (d < best) { if (!same) { next = best; other = way.z; toNext = toBest; nextE = bestE; } best = d; way = own.xyw; toBest = to; bestE = e; }
    else if (!same && d < next) { next = d; other = own.w; toNext = to; nextE = e; }
  }
  bool edge = next < 1e5 && (abs(way.z - ${STONE.setts}.0) < 0.5) != (abs(other - ${STONE.setts}.0) < 0.5);
  if (edge) {
    // The way it runs, to the nearest ${L.edge.turn} degrees: a joint far from the map's middle would wander with anything finer.
    vec2 over = toNext - toBest;
    float turn = floor(atan(over.y, over.x + 1e-6) / ${BUTT.toFixed(6)} + 0.5) * ${BUTT.toFixed(6)};
    float along = (p.y * cos(turn) - p.x * sin(turn)) / ${L.edge.long.toFixed(3)};
    laidButt = vec2((0.5 - abs(fract(along) - 0.5)) * ${L.edge.long.toFixed(3)}, floor(abs(along)));
  }
  // Step 514: how far one walks to it, twice over.
  float fast = 0.0;
  if (next < 1e5) {
    vec2 q = vec2(${FEEL.toFixed(3)}, 0.0);
    fast = length(vec2(laidMore(p + q, bestE, nextE) - laidMore(p - q, bestE, nextE), laidMore(p + q.yx, bestE, nextE) - laidMore(p - q.yx, bestE, nextE))) * ${(1 / (4 * FEEL)).toFixed(3)};
  }
  return vec4(way.xy, fast < ${L.edge.slow.toFixed(4)} ? 9.0 : min((next - best) / fast, 9.0), way.z + (edge ? 10.0 : 0.0));
}
`;

/** Step 367: the ways on foot that go by themselves, `L.court.clear` m from any kerb, and long enough to lay a court by: not a pavement's, nor a crossing's. */
function courtWays(nav: NavData): NavData['pavements']['edges'] {
  const cell = 24;
  const roads = new Map<string, (readonly [XZ, XZ, number])[]>();
  const pad = L.court.clear + 12;
  for (const e of nav.roads.edges)
    for (let i = 1; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1]!, e.points[i]!];
      for (let x = Math.floor((Math.min(a[0], b[0]) - pad) / cell); x <= (Math.max(a[0], b[0]) + pad) / cell; x++)
        for (let z = Math.floor((Math.min(a[1], b[1]) - pad) / cell); z <= (Math.max(a[1], b[1]) + pad) / cell; z++) {
          const k = `${x},${z}`;
          const l = roads.get(k) ?? [];
          if (!l.length) roads.set(k, l);
          l.push([a, b, e.width / 2]);
        }
    }
  const alone = (x: number, z: number): boolean => (roads.get(`${Math.floor(x / cell)},${Math.floor(z / cell)}`) ?? []).every(([a, b, half]) => {
    const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)));
    return Math.hypot(a[0] + ux * t - x, a[1] + uz * t - z) - half > L.court.clear;
  });
  // The part of each that is by itself: many run into a street at one end.
  return nav.pavements.edges.flatMap((e) => {
    if (e.kind !== 'footway') return [];
    const points: XZ[] = [];
    for (let i = 1; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1]!, e.points[i]!];
      const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
      for (let q = i === 1 ? 0 : 1; q <= n; q++) points.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n]);
    }
    const from = points.findIndex((p) => alone(...p));
    let to = points.length - 1;
    while (to > from && !alone(...points[to]!)) to--;
    if (from < 0 || (to - from) * 2 < L.court.long || points.slice(from, to).some((p) => !alone(...p))) return [];
    return [{ ...e, points: points.slice(from, to + 1).map(([x, z]): [number, number] => [x, z]) }];
  });
}

/** Step 525: the market hall's floor: slabs down its avenue, setts either side; and whether a length is all inside it. */
function hallFloor(nav: NavData): { lengths: Length[]; within: (s: Length) => boolean } {
  const r = marketRect(nav);
  if (!r) return { lengths: [], within: () => false };
  const [hx, hz, aw] = [r.L / 2 - PAV, r.W / 2 - PAV, avenue(r.W)];
  const at = (x: number, z: number): XZ => [r.c[0] + r.u[0] * x - r.u[1] * z, r.c[1] + r.u[1] * x + r.u[0] * z];
  const long = (z: number, half: number, stone: number): Length => ({ a: at(-hx, z), b: at(hx, z), half, stone });
  const inside = ([x, z]: XZ): boolean => {
    const [dx, dz] = [x - r.c[0], z - r.c[1]];
    return Math.abs(dx * r.u[0] + dz * r.u[1]) < r.L / 2 && Math.abs(dz * r.u[0] - dx * r.u[1]) < r.W / 2;
  };
  return {
    lengths: [long(0, aw, STONE.slabs), ...[-1, 1].map((s) => long((s * (aw + hz)) / 2, (hz - aw) / 2, STONE.setts))],
    within: (s) => inside(s.a) && inside(s.b),
  };
}

/** What the map's slabs are laid along: its streets, and those only for walking. */
export function laidLengths(nav: NavData): Length[] {
  // Step 317: walking streets have stones of their own; the pavements of a street with a carriageway are slabs.
  const walks = nav.pavements.edges.filter((e) => e.kind === 'pedestrian');
  const stones = stonesOf(walks);
  const court = courtWays(nav);
  const theirs = stonesOf(court);
  const hall = hallFloor(nav);
  return [
    ...hall.lengths,
    ...[
      ...nav.roads.edges.flatMap((e) => lengthsOf(e.points, e.width / 2)),
      ...walks.flatMap((e, i) => lengthsOf(e.points, L.walk / 2, stones[i])),
      ...nav.pavements.edges.filter((e) => e.kind === 'street').flatMap((e) => lengthsOf(e.points, L.walk / 2)),
      ...court.flatMap((e, i) => lengthsOf(e.points, L.walk / 2, theirs[i])),
    ].filter((s) => !hall.within(s)),
  ];
}

/** Lays the map's slabs. */
export function laySlabs(nav: NavData): void {
  const f = foretold('slabs', () => {
    const { ids, w, h, lengths } = layingOf(laidLengths(nav), nav.bounds);
    return { ids, w, h, lengths };
  });
  const ids = new THREE.DataTexture(f.ids as Uint8Array<ArrayBuffer>, f.w, f.h);
  const all = new THREE.DataTexture(f.lengths as Float32Array<ArrayBuffer>, ROW * 2, f.lengths.length / (ROW * 8), THREE.RGBAFormat, THREE.FloatType);
  for (const [u, t] of [[layingUniforms.uLaid, ids], [layingUniforms.uLengths, all]] as const) {
    t.needsUpdate = true;
    u.value?.dispose();
    u.value = t;
  }
  layingUniforms.uLaidAt.value.set(nav.bounds.minX, nav.bounds.minZ, 1);
}
