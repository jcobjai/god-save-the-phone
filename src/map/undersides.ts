import * as THREE from 'three';
import { GFX } from '../config';
import { overhead } from '../slice/over';
import { insides } from './cells';
import type { CollisionWall, NavData, NavProp } from './types';

type XZ = readonly [number, number];
/** A flat face: three corners (x, z) and its height. */
type Flat = readonly [number, number, number, number, number, number, number];
/** GFX-MAP, step 342: the underside of storeys that stand out over the pavement. */
export interface Underside {
  y: number;
  /** Seen from below, as the bake has them. */
  tris: readonly (readonly [XZ, XZ, XZ])[];
  /** Its outline, in no order. */
  edges: readonly (readonly [XZ, XZ])[];
  /** The way its longest edge goes (unit). */
  way: XZ;
  /** Where a lamp hangs. */
  lamps: readonly XZ[];
}

export const holds = (tris: Underside['tris'], x: number, z: number): boolean =>
  tris.some((t) => {
    const s = [0, 1, 2].map((i) => {
      const [p, q] = [t[i]!, t[(i + 1) % 3]!];
      return (q[0] - p[0]) * (z - p[1]) - (q[1] - p[1]) * (x - p[0]);
    });
    return s.every((v) => v >= -1e-6) || s.every((v) => v <= 1e-6);
  });
/** The stretches of the line through `p` along `d` that are under it, as distances from `p`. */
export function across(u: Pick<Underside, 'tris'>, p: XZ, d: XZ, step = 0.1): [number, number][] {
  const s = u.tris.flatMap((t) => t.map((q) => (q[0] - p[0]) * d[0] + (q[1] - p[1]) * d[1]));
  const [lo, hi] = [Math.min(...s), Math.max(...s)];
  const n = Math.max(1, Math.ceil((hi - lo) / step));
  const out: [number, number][] = [];
  let from: number | null = null;
  for (let i = 0; i <= n; i++) {
    const at = lo + ((hi - lo) * (i + 0.5)) / n;
    const on = i < n && holds(u.tris, p[0] + d[0] * at, p[1] + d[1] * at);
    if (on) from ??= lo + ((hi - lo) * i) / n;
    else if (from !== null) {
      out.push([from, lo + ((hi - lo) * i) / n]);
      from = null;
    }
  }
  return out;
}

/** Of flat faces seen from below, those over open ground that are no cornice nor a theatre's canopy (which stands for something else near by), put together where they touch. */
export function undersides(flats: readonly Flat[], open: (x: number, z: number) => boolean): Underside[] {
  const S = GFX.soffit;
  const kept = flats.filter(([ax, az, bx, bz, cx, cz, y]) => {
    const long = Math.max(Math.hypot(bx - ax, bz - az), Math.hypot(cx - bx, cz - bz), Math.hypot(ax - cx, az - cz));
    const wide = Math.abs((bx - ax) * (cz - az) - (bz - az) * (cx - ax)) / long;
    return wide >= (y < S.canopy ? S.low : S.least) && open((ax + bx + cx) / 3, (az + bz + cz) / 3);
  });
  const key = (x: number, z: number, y: number): string => `${Math.round(x * 20)},${Math.round(z * 20)},${Math.round(y * 20)}`;
  const own = kept.map((_, i) => i);
  const root = (i: number): number => (own[i] === i ? i : (own[i] = root(own[i]!)));
  const at = new Map<string, number>();
  kept.forEach((f, i) => {
    for (const q of [0, 2, 4]) {
      const k = key(f[q]!, f[q + 1]!, f[6]);
      if (at.has(k)) own[root(i)] = root(at.get(k)!);
      else at.set(k, i);
    }
  });
  const groups = new Map<number, Flat[]>();
  kept.forEach((f, i) => groups.set(root(i), [...(groups.get(root(i)) ?? []), f]));
  return [...groups.values()].map((l) => {
    const y = l[0]![6];
    const tris = l.map((f): [XZ, XZ, XZ] => [[f[0], f[1]], [f[2], f[3]], [f[4], f[5]]]);
    const met = new Map<string, { e: [XZ, XZ]; n: number }>();
    for (const t of tris)
      for (const i of [0, 1, 2]) {
        const e: [XZ, XZ] = [t[i]!, t[(i + 1) % 3]!];
        const k = e.map(([x, z]) => key(x, z, y)).sort().join('|');
        const was = met.get(k);
        if (was) was.n++;
        else met.set(k, { e, n: 1 });
      }
    const edges = [...met.values()].filter((q) => q.n === 1).map((q) => q.e);
    const [a, b] = edges.reduce((p, q) => (Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) > Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]) + 0.01 ? q : p));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const way: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    const s = tris.flatMap((t) => t.map((q) => (q[0] - a[0]) * way[0] + (q[1] - a[1]) * way[1]));
    const [lo, hi] = [Math.min(...s), Math.max(...s)];
    const n = Math.max(1, Math.round((hi - lo) / S.lamp));
    const lamps = Array.from({ length: n }, (_, i): XZ[] => {
      const d = lo + ((hi - lo) * (i + 0.5)) / n;
      const p: XZ = [a[0] + way[0] * d, a[1] + way[1] * d];
      return across({ tris }, p, [-way[1], way[0]]).filter(([u, v]) => v - u > 1).slice(0, 1).map(([u, v]): XZ => [p[0] - (way[1] * (u + v)) / 2, p[1] + (way[0] * (u + v)) / 2]);
    }).flat();
    return { y, tris, edges, way, lamps };
  });
}

const found = new WeakMap<THREE.Object3D, Underside[]>();
/** All the baked city's (looked for once). */
export function undersidesOf(city: THREE.Object3D, walls: readonly CollisionWall[]): Underside[] {
  const was = found.get(city);
  if (was) return was;
  const [lo, hi] = GFX.soffit.from;
  const flats: Flat[] = [];
  city.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.name.startsWith('bld_')) return;
    const g = o.geometry as THREE.BufferGeometry;
    const pos = g.getAttribute('position');
    for (let k = 0, n = g.index?.count ?? pos.count; k < n; k += 3) {
      const a = g.index?.getX(k) ?? k;
      const y = pos.getY(a);
      if (y < lo || y > hi) continue;
      const [b, c] = [g.index?.getX(k + 1) ?? k + 1, g.index?.getX(k + 2) ?? k + 2];
      if (Math.abs(pos.getY(b) - y) > 0.01 || Math.abs(pos.getY(c) - y) > 0.01) continue;
      const [ax, az, bx, bz, cx, cz] = [pos.getX(a), pos.getZ(a), pos.getX(b), pos.getZ(b), pos.getX(c), pos.getZ(c)];
      if ((bz - az) * (cx - ax) - (bx - ax) * (cz - az) < -GFX.soffit.least) flats.push([ax, az, bx, bz, cx, cz, y]);
    }
  });
  const under = overhead(walls, GFX.over);
  const low = insides(walls.filter((w) => w.y0 <= 1));
  const out = undersides(flats, (x, z) => !under(x, z) && !low(x, z));
  found.set(city, out);
  return out;
}

/** With the lamps under them, which are a passage's, and without the trees that would grow through them. */
export function withSoffitLights(nav: NavData, walls: readonly CollisionWall[], city: THREE.Object3D): NavData {
  const all = undersidesOf(city, walls);
  const lamps = all.flatMap((u) => u.lamps.map(([x, z]): NavProp => ({ type: 'passage_lamp', x, z, h: Math.atan2(u.way[0], -u.way[1]), y: u.y - GFX.soffit.drop })));
  return { ...nav, props: [...nav.props.filter((p) => p.type !== 'tree' || !all.some((u) => u.y < GFX.soffit.tree && holds(u.tris, p.x, p.z))), ...lamps] };
}
