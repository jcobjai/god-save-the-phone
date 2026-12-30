import { foretold } from '../core/foretold';
import { giveBack } from '../core/giveBack';
import * as THREE from 'three';
import { GFX, TRAFFIC } from '../config';
import { TOUCH } from '../core/device';
import { hash01 } from '../map/geom2d';
import type { LocalRect } from '../map/projection';
import type { NavGraph, RoadEdge } from '../map/types';
import { letGoOfNumbers } from './spent';

/**
 * GFX-MAP, step 141: where wheels run. The tar was the same all over; on a street that is used, two lines to a lane are worn
 * smooth and pale and dry first after rain, and oil darkens the strip between them. A small picture of the map says how far
 * each place is from the middle of its street, how wide a lane is there, and how much of this there is; the ground's shader
 * (`look.ts`) works out the lines from it, so they cost no faces and no draw.
 */
const K = GFX.tracks;
const n = (v: number): string => v.toFixed(3);
const FROM_LANE = 'abs(d - lane * floor(d / lane) - lane * 0.5)';

/** How worn it is `d` m from the middle of a street with lanes `lane` m wide: in words GLSL and the tests both read. */
export const TRACK_SUM = `exp(-(${FROM_LANE} - ${n(K.half)}) * (${FROM_LANE} - ${n(K.half)}) * ${n(1 / (K.wide * K.wide))})`;

export const trackUniforms = {
  uTracks: { value: null as THREE.Texture | null },
  /** Its corner (x, z) and one over its size (m). */
  uTracksAt: { value: new THREE.Vector4(0, 0, 0, 0) },
};

/** For a fragment shader: `wheelTracks(p)`: how worn, and how oiled. Needs `gfxNoise`. */
export const TRACKS_GLSL = /* glsl */ `
uniform sampler2D uTracks;
uniform vec4 uTracksAt;
// Step 240: how much of a line that was burnt off there is here (wheelTracks sets it).
float trackGhost = 0.0;
vec2 wheelTracks(vec2 p) {
  if (uTracksAt.z <= 0.0) return vec2(0.0);
  vec4 q = texture(uTracks, (p - uTracksAt.xy) * uTracksAt.zw);
  float d = q.r * ${n(K.far)};
  float thin = fwidth(d);
  trackGhost = q.a * (1.0 - smoothstep(${n(K.ghost.wide / 2 - 0.02)}, ${n(K.ghost.wide / 2 + 0.03)} + thin, abs(d - ${n(K.ghost.at)}))) * (1.0 - smoothstep(0.1, 0.4, thin));
  float lane = max(q.g * ${n(K.lane)}, 1.0);
  float much = q.b * (1.0 - smoothstep(0.15, 0.6, thin));
  if (much <= 0.004) return vec2(0.0);
  // Step 222: nobody drives quite where the last one did, and the tar is not worn evenly: it is lost and found again along the way, and ragged with its own stones.
  d += (gfxNoise(p / ${n(K.wander[0])} + 40.0) - 0.5) * ${n(K.wander[1])};
  float patchy = smoothstep(0.2, 0.75, gfxNoise(p / 5.3 + 9.0) * 0.6 + gfxNoise(p / 1.3 + 3.0) * 0.25 + gfxNoise(p / 0.17) * 0.3 - 0.08);
  float mid = ${FROM_LANE};
  return clamp(vec2(${TRACK_SUM}, exp(-mid * mid * ${n(1 / (K.oil * K.oil))})) * much * patchy, 0.0, 1.0);
}
`;

export interface TrackField {
  data: Uint8Array;
  w: number;
  h: number;
  metres: number;
  at(x: number, z: number): { d: number; lane: number; much: number; ghost: number };
}

/** Lanes across: one on a narrow street or a narrow one-way one; otherwise as many each way. */
function lanes(e: RoadEdge): number {
  if (e.oneway) return Math.max(1, Math.round(e.width / K.usual));
  return e.width < K.two ? 1 : 2 * Math.max(1, Math.round(e.width / 2 / K.usual));
}

/** One way through a junction: from which edge to which (their places in `roads.edges`), the middle of its lane, and how much it is used. */
export interface Turn {
  from: number;
  to: number;
  line: [number, number][];
  /** Its lane's width where it leaves the one street and where it joins the other (m). */
  lane: readonly [number, number];
  /** Where wheels keep to one side of a street, the far side of its lane is to their left. */
  sided: boolean;
  much: number;
}

type Arm = { edge: number; e: RoadEdge; count: number; lane: number; busy: number; points: readonly (readonly [number, number])[]; long: number; in: boolean; out: boolean };

/** What has to be kept clear round a node where more than two streets meet, `wide` the widest (m). */
const clearOf = (wide: number): number => wide / 2 + K.clear;

/** `s` m out along an arm and `left` m to the left of whoever drives out along it. */
function along(a: Arm, s: number, left: number): [number, number] {
  let gone = 0;
  for (let i = 1; ; i++) {
    const [p, q] = [a.points[i - 1]!, a.points[i]!];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (s > gone + l && i < a.points.length - 1) {
      gone += l;
      continue;
    }
    const [ux, uz] = l > 0.001 ? [(q[0] - p[0]) / l, (q[1] - p[1]) / l] : [0, 0];
    return [p[0] + ux * (s - gone) + uz * left, p[1] + uz * (s - gone) - ux * left];
  }
}

/** The lanes driven one way on an arm: how far each is to the left of the street's middle for whoever drives it, the leftmost first. */
function driven(a: Arm): number[] {
  if (a.count === 1) return [0];
  const n = a.e.oneway ? a.count : a.count / 2;
  const first = a.e.oneway ? ((n - 1) / 2) * a.lane : (n - 0.5) * a.lane;
  return Array.from({ length: n }, (_, i) => first - i * a.lane);
}

/**
 * Step 239: the ways wheels take through a junction. Every street's tracks stopped short of it in a straight edge, and the
 * middle was as new. Straight on in every lane both streets have; a left turn from the left lane to the left, a right turn
 * from the right one to the right, and less used. The most used first. `at`: the arms' edges, if known.
 */
export function turnsAt(roads: NavGraph<RoadEdge>, node: number, at?: readonly number[]): Turn[] {
  const arms: Arm[] = [];
  for (const i of at ?? roads.edges.keys()) {
    const e = roads.edges[i]!;
    if (e.alley || (e.a !== node && e.b !== node) || e.a === e.b || e.points.length < 2) continue;
    const points = e.a === node ? e.points : [...e.points].reverse();
    const long = points.reduce((s, p, k) => (k ? s + Math.hypot(p[0] - points[k - 1]![0], p[1] - points[k - 1]![1]) : 0), 0);
    const count = lanes(e);
    if (long > 1) arms.push({ edge: i, e, count, lane: e.width / count, busy: TRAFFIC.classes.includes(e.class) ? 1 : K.quiet, points, long, in: !e.oneway || e.b === node, out: !e.oneway || e.a === node });
  }
  if (arms.length < 3) return [];
  const clear = clearOf(Math.max(...arms.map((a) => a.e.width)));
  const turns: Turn[] = [];
  for (const a of arms)
    for (const b of arms) {
      if (a === b || !a.in || !b.out) continue;
      const near = [a, b].map((q) => Math.min(clear, q.long / 2)) as [number, number];
      // To where the street's own tracks are there in full.
      const far = [a, b].map((q, i) => Math.min(near[i]! + K.fade, q.long)) as [number, number];
      const [a0, a1, b0, b1] = [along(a, near[0], 0), along(a, near[0] + 0.1, 0), along(b, near[1], 0), along(b, near[1] + 0.1, 0)];
      const [u, v] = [[(a0[0] - a1[0]) * 10, (a0[1] - a1[1]) * 10], [(b1[0] - b0[0]) * 10, (b1[1] - b0[1]) * 10]] as [[number, number], [number, number]];
      const ahead = u[0] * v[0] + u[1] * v[1];
      // (Nobody turns round here.)
      if (ahead < -0.7) continue;
      const straight = ahead > 0.8;
      const right = -u[1] * v[0] + u[0] * v[1] > 0;
      const [from, to] = [driven(a), driven(b)];
      const pairs = straight ? from.slice(0, to.length).map((f, i) => [f, to[i]!] as const) : right ? [[from[from.length - 1]!, to[to.length - 1]!] as const] : [[from[0]!, to[0]!] as const];
      for (const [f, t] of pairs) {
        const line: [number, number][] = [];
        // (An arm's own left is the right of whoever comes in along it.)
        for (let s = far[0]; s > near[0]; s -= 1) line.push(along(a, s, -f));
        const [p, q] = [along(a, near[0], -f), along(b, near[1], t)];
        const h = Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.4;
        const steps = Math.max(2, Math.ceil(h * 2.5));
        for (let i = 0; i <= steps; i++) {
          const w = i / steps;
          const c = [(1 - w) ** 3, 3 * w * (1 - w) ** 2, 3 * w * w * (1 - w), w ** 3] as const;
          line.push([0, 1].map((k) => c[0] * p[k]! + c[1] * (p[k]! + u[k]! * h) + c[2] * (q[k]! - v[k]! * h) + c[3] * q[k]!) as [number, number]);
        }
        for (let s = near[1] + 1; s < far[1]; s += 1) line.push(along(b, s, t));
        line.push(along(b, far[1], t));
        turns.push({ from: a.edge, to: b.edge, line, lane: [a.lane, b.lane], sided: a.count > 1 || b.count > 1, much: Math.min(a.busy, b.busy) * (straight ? 1 : K.turn) });
      }
    }
  return turns.sort((p, q) => q.much - p.much);
}

export function trackField(roads: NavGraph<RoadEdge>, b: LocalRect): TrackField {
  const m = K.metres;
  const [w, h] = [Math.ceil((b.maxX - b.minX) / m), Math.ceil((b.maxZ - b.minZ) / m)];
  const data = new Uint8Array(w * h * 4);
  // How near to its street's middle each place is so far, as a share of the street's half width: the nearest street has it.
  const best = new Float32Array(w * h).fill(Infinity);
  // Where streets cross, wheels go every way: what has to be kept clear round each node. Alleys do not count.
  const arms = new Map<number, { count: number; wide: number; edges: number[] }>();
  for (const [i, e] of roads.edges.entries())
    if (!e.alley)
      for (const k of [e.a, e.b]) {
        const a = arms.get(k) ?? { count: 0, wide: 0, edges: [] };
        arms.set(k, { count: a.count + 1, wide: Math.max(a.wide, e.width), edges: [...a.edges, i] });
      }
  const clear = (k: number): number => ((arms.get(k)?.count ?? 0) > 2 ? clearOf(arms.get(k)!.wide) : -K.fade);
  for (const [n, e] of roads.edges.entries()) {
    if (e.alley) continue;
    const count = lanes(e);
    const lane = e.width / count;
    const shift = count % 2 ? lane / 2 : 0;
    const reach = e.width / 2 + m * 2;
    // Step 222: few vehicles use a back street.
    const busy = TRAFFIC.classes.includes(e.class) ? 1 : K.quiet;
    // Which side of the middle an old line was, if there was one.
    const old = count % 2 === 0 && !e.oneway && busy === 1 && hash01(n, 240) < K.ghost.share ? (hash01(n, 241) < 0.5 ? -1 : 1) : 0;
    const long = e.points.map((p, i) => (i ? Math.hypot(p[0] - e.points[i - 1]![0], p[1] - e.points[i - 1]![1]) : 0));
    const all = long.reduce((s, l) => s + l, 0);
    const [from, to] = [clear(e.a), clear(e.b)];
    let gone = 0;
    for (let i = 1; i < e.points.length; i++) {
      const [p, q, l] = [e.points[i - 1]!, e.points[i]!, long[i]!];
      if (l > 0.001) {
        const [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
        const x0 = Math.max(0, Math.floor((Math.min(p[0], q[0]) - reach - b.minX) / m));
        const x1 = Math.min(w - 1, Math.ceil((Math.max(p[0], q[0]) + reach - b.minX) / m));
        const z0 = Math.max(0, Math.floor((Math.min(p[1], q[1]) - reach - b.minZ) / m));
        const z1 = Math.min(h - 1, Math.ceil((Math.max(p[1], q[1]) + reach - b.minZ) / m));
        for (let iz = z0; iz <= z1; iz++)
          for (let ix = x0; ix <= x1; ix++) {
            const [dx, dz] = [b.minX + (ix + 0.5) * m - p[0], b.minZ + (iz + 0.5) * m - p[1]];
            const s = Math.max(0, Math.min(l, dx * ux + dz * uz));
            const d = Math.hypot(dx - ux * s, dz - uz * s);
            const k = iz * w + ix;
            if (d > reach || d / e.width >= best[k]!) continue;
            best[k] = d / e.width;
            const along = gone + s;
            const was = old && (dx * uz - dz * ux) * old > 0 && along % (K.ghost.dash + K.ghost.gap) < K.ghost.dash;
            const much = busy * Math.max(0, Math.min(1, (along - from) / K.fade, (all - along - to) / K.fade));
            data[k * 4] = Math.min(255, Math.round(((d + shift) / K.far) * 255));
            data[k * 4 + 1] = Math.min(255, Math.round((lane / K.lane) * 255));
            data[k * 4 + 2] = Math.round(much * 255);
            data[k * 4 + 3] = was && much > busy * 0.6 ? 255 : 0;
          }
      }
      gone += l;
    }
  }
  // Step 239: through the junctions. Each place goes to the most used way over it.
  const taken = new Uint8Array(w * h);
  // Whose each place is, its lane's or the strip beside it (0: a street's own).
  const whose = new Int32Array(w * h);
  // Where two ways meet and do not agree how far it is to the middle: read between the two the lines would run in a squiggle.
  const seam = new Set<number>();
  let way = 0;
  for (const [node, a] of arms) {
    if (a.count < 3) continue;
    for (const t of turnsAt(roads, node, [...new Set(a.edges)])) {
      const near = new Map<number, { d: number; left: number; lane: number }>();
      for (let i = 1; i < t.line.length; i++) {
        const [p, q] = [t.line[i - 1]!, t.line[i]!];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (l < 0.001) continue;
        const [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
        const lane = t.lane[0] + ((t.lane[1] - t.lane[0]) * i) / t.line.length;
        const reach = lane / 2 + m * 2;
        const x1 = Math.min(w - 1, Math.ceil((Math.max(p[0], q[0]) + reach - b.minX) / m));
        const z1 = Math.min(h - 1, Math.ceil((Math.max(p[1], q[1]) + reach - b.minZ) / m));
        for (let iz = Math.max(0, Math.floor((Math.min(p[1], q[1]) - reach - b.minZ) / m)); iz <= z1; iz++)
          for (let ix = Math.max(0, Math.floor((Math.min(p[0], q[0]) - reach - b.minX) / m)); ix <= x1; ix++) {
            const [dx, dz] = [b.minX + (ix + 0.5) * m - p[0], b.minZ + (iz + 0.5) * m - p[1]];
            const s = dx * ux + dz * uz;
            // Not past either end of the way.
            if ((i === 1 && s < 0) || (i === t.line.length - 1 && s > l)) continue;
            const c = Math.max(0, Math.min(l, s));
            const d = Math.hypot(dx - ux * c, dz - uz * c);
            const k = iz * w + ix;
            if (d > reach || d >= (near.get(k)?.d ?? Infinity)) continue;
            near.set(k, { d, left: dx * uz - dz * ux > 0 ? d : -d, lane });
          }
      }
      way++;
      const far = (v: { d: number; left: number; lane: number }): number => Math.max(0, Math.min(255, Math.round(((v.lane / 2 + (t.sided ? v.left : v.d)) / K.far) * 255)));
      for (const [k, v] of near) {
        const over = v.d <= v.lane / 2;
        if (taken[k] || (!over && (whose[k] || data[k * 4 + 2]! > 0))) continue;
        if (over) taken[k] = 1;
        whose[k] = way;
        data[k * 4] = far(v);
        data[k * 4 + 1] = Math.min(255, Math.round((v.lane / K.lane) * 255));
        data[k * 4 + 2] = over ? Math.max(data[k * 4 + 2]!, Math.round(t.much * 255)) : 0;
        if (over) data[k * 4 + 3] = 0;
      }
      for (const k of near.keys()) {
        if (whose[k] !== way || !taken[k]) continue;
        for (const q of [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1]) {
          const v = near.get(k + q);
          if (!v || whose[k + q] === way || Math.abs(far(v) - data[(k + q) * 4]!) * K.far <= 0.3 * 255) continue;
          seam.add(k);
          if (data[(k + q) * 4 + 2]) seam.add(k + q);
        }
      }
    }
  }
  for (const k of seam) data[k * 4 + 2] = 0;
  giveBack(best, taken, whose);
  const at = (x: number, z: number): { d: number; lane: number; much: number; ghost: number } => {
    // As the picture is read by the shader: between its four nearest.
    const [fx, fz] = [(x - b.minX) / m - 0.5, (z - b.minZ) / m - 0.5];
    const [ix, iz] = [Math.floor(fx), Math.floor(fz)];
    if (ix < 0 || iz < 0 || ix >= w - 1 || iz >= h - 1) return { d: 0, lane: 0, much: 0, ghost: 0 };
    const c = (o: number): number => {
      const v = (i: number, j: number): number => data[((iz + j) * w + ix + i) * 4 + o]!;
      const [tx, tz] = [fx - ix, fz - iz];
      return ((v(0, 0) * (1 - tx) + v(1, 0) * tx) * (1 - tz) + (v(0, 1) * (1 - tx) + v(1, 1) * tx) * tz) / 255;
    };
    return { d: c(0) * K.far, lane: c(1) * K.lane, much: c(2), ghost: c(3) };
  };
  return { data, w, h, metres: m, at };
}

/** Lays the map's own tracks. */
export function layTracks(roads: NavGraph<RoadEdge>, b: LocalRect): void {
  const f = foretold('tracks', () => {
    const { data, w, h, metres } = trackField(roads, b);
    return { data, w, h, metres };
  });
  const t = new THREE.DataTexture(f.data as Uint8Array<ArrayBuffer>, f.w, f.h);
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  trackUniforms.uTracks.value?.dispose();
  trackUniforms.uTracks.value = t;
  if (TOUCH) letGoOfNumbers(t);
  trackUniforms.uTracksAt.value.set(b.minX, b.minZ, 1 / (f.w * f.metres), 1 / (f.h * f.metres));
}
