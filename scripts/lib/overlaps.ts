/**
 * Finds same-facing triangles that lie in (almost) the same plane and overlap: the ones that flicker.
 * Works on a baked GLB. Used by the tests, and by `npm run overlaps` while hunting.
 */
import { readFileSync } from 'node:fs';
import { TILES } from '../../src/map/tiles';
import type { GlbMesh } from './glb';

type P3 = [number, number, number];
type P2 = [number, number];
export interface Overlap {
  area: number;
  at: P3;
  normal: P3;
  gap: number;
  tiles: [string, string];
}
interface Tri {
  p: [P3, P3, P3];
  n: P3;
  d: number;
  tile: number;
  /** Source mesh and first index, when the triangle came from a mesh in memory. */
  src?: { mesh: GlbMesh; k: number };
}

function load(path: string, prefix: string): Tri[] {
  const buf = readFileSync(path);
  const jl = buf.readUInt32LE(12);
  const j = JSON.parse(buf.subarray(20, 20 + jl).toString('utf8'));
  const bo = 28 + jl;
  const out: Tri[] = [];
  for (const m of j.meshes) {
    if (!m.name.startsWith(prefix)) continue;
    const pr = m.primitives[0];
    const acc = (i: number) => j.accessors[i];
    const off = (i: number): number => bo + j.bufferViews[acc(i).bufferView].byteOffset;
    const pos = off(pr.attributes.POSITION);
    const til = off(pr.attributes._TILE);
    const idx = off(pr.indices);
    const wide = acc(pr.indices).componentType === 5125;
    const n = acc(pr.indices).count;
    const at = (k: number): number => (wide ? buf.readUInt32LE(idx + k * 4) : buf.readUInt16LE(idx + k * 2));
    const v = (i: number): P3 => [buf.readFloatLE(pos + i * 12), buf.readFloatLE(pos + i * 12 + 4), buf.readFloatLE(pos + i * 12 + 8)];
    for (let k = 0; k < n; k += 3) {
      const p: [P3, P3, P3] = [v(at(k)), v(at(k + 1)), v(at(k + 2))];
      const [a, b, c] = p;
      const u: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const w: P3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const nn: P3 = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      const l = Math.hypot(...nn);
      if (l < 1e-4) continue;
      const nr: P3 = [nn[0] / l, nn[1] / l, nn[2] / l];
      out.push({ p, n: nr, d: nr[0] * a[0] + nr[1] * a[1] + nr[2] * a[2], tile: buf[til + at(k) * 4]! });
    }
  }
  return out;
}

/** Area shared by two triangles in 2D (clip one by the other). */
function shared(a: P2[], b: P2[]): number {
  const area = (p: P2[]): number => p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length]![1] - p[(i + 1) % p.length]![0] * q[1], 0) / 2;
  const ccw = (p: P2[]): P2[] => (area(p) < 0 ? [...p].reverse() : p);
  let poly = ccw(a);
  const clip = ccw(b);
  for (let i = 0; i < 3 && poly.length > 0; i++) {
    const c0 = clip[i]!;
    const c1 = clip[(i + 1) % 3]!;
    const side = (q: P2): number => (c1[0] - c0[0]) * (q[1] - c0[1]) - (c1[1] - c0[1]) * (q[0] - c0[0]);
    const next: P2[] = [];
    poly.forEach((q, k) => {
      const r = poly[(k + 1) % poly.length]!;
      const sq = side(q);
      const sr = side(r);
      if (sq >= 0) next.push(q);
      if (sq >= 0 !== sr >= 0) next.push([q[0] + ((r[0] - q[0]) * sq) / (sq - sr), q[1] + ((r[1] - q[1]) * sq) / (sq - sr)]);
    });
    poly = next;
  }
  return poly.length < 3 ? 0 : Math.abs(area(poly));
}

/** `gap`: planes closer than this (m) fight; `minArea`: ignore slivers (m2). */
export function findOverlaps(path: string, prefix: string, gap: number, minArea: number): Overlap[] {
  return pairs(load(path, prefix), gap, minArea).map(({ s, t, c, area, gap: g }) => ({ area, at: c, normal: s.n, gap: g, tiles: [TILES[s.tile]!, TILES[t.tile]!] as [string, string] }));
}

interface Pair {
  s: Tri;
  t: Tri;
  c: P3;
  area: number;
  gap: number;
}
function pairs(tris: readonly Tri[], gap: number, minArea: number): Pair[] {
  const cells = new Map<string, number[]>();
  const CELL = 8;
  tris.forEach((t, i) => {
    const lo = [0, 1, 2].map((k) => Math.floor(Math.min(...t.p.map((q) => q[k]!)) / CELL));
    const hi = [0, 1, 2].map((k) => Math.floor(Math.max(...t.p.map((q) => q[k]!)) / CELL));
    for (let x = lo[0]!; x <= hi[0]!; x++)
      for (let y = lo[1]!; y <= hi[1]!; y++)
        for (let z = lo[2]!; z <= hi[2]!; z++) {
          const key = `${x},${y},${z}`;
          const list = cells.get(key);
          if (list) list.push(i);
          else cells.set(key, [i]);
        }
  });
  const seen = new Set<number>();
  const out: Pair[] = [];
  for (const list of cells.values())
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        const s = tris[list[a]!]!;
        const t = tris[list[b]!]!;
        if (s.n[0] * t.n[0] + s.n[1] * t.n[1] + s.n[2] * t.n[2] < 0.9998) continue;
        const g = Math.max(...t.p.map((q) => Math.abs(s.n[0] * q[0] + s.n[1] * q[1] + s.n[2] * q[2] - s.d)));
        // Only as near as they are across the triangle: compare at the centroid too.
        const c: P3 = [0, 1, 2].map((k) => (t.p[0][k]! + t.p[1][k]! + t.p[2][k]!) / 3) as P3;
        const gc = Math.abs(s.n[0] * c[0] + s.n[1] * c[1] + s.n[2] * c[2] - s.d);
        if (Math.min(g, gc) > gap) continue;
        const key = list[a]! * tris.length + list[b]!;
        if (seen.has(key)) continue;
        seen.add(key);
        // Drop the normal's biggest axis.
        const ax = [0, 1, 2].reduce((m, k) => (Math.abs(s.n[k]!) > Math.abs(s.n[m]!) ? k : m), 0);
        const keep = [0, 1, 2].filter((k) => k !== ax);
        const flat = (q: P3): P2 => [q[keep[0]!]!, q[keep[1]!]!];
        const area = shared(s.p.map(flat), t.p.map(flat)) / Math.abs(s.n[ax]!);
        if (area < minArea) continue;
        out.push({ s, t, c, area, gap: Math.min(g, gc) });
      }
  return out.sort((x, y) => y.area - x.area);
}

/**
 * Last pass of the bake: push the less important face of any remaining flickering pair back along its normal (blank walls
 * give way to windowed ones). Edits the meshes in place and returns how many triangles moved.
 */
export function separate(meshes: readonly GlbMesh[], gap: number, minArea: number, push: number): number {
  let moved = 0;
  for (let pass = 0; pass < 6; pass++) {
    const tris: Tri[] = [];
    for (const mesh of meshes) {
      const v = (i: number): P3 => [mesh.positions[i * 3]!, mesh.positions[i * 3 + 1]!, mesh.positions[i * 3 + 2]!];
      for (let k = 0; k < mesh.indices.length; k += 3) {
        const i = mesh.indices[k]!;
        const a = v(i);
        const n: P3 = [mesh.normals[i * 3]!, mesh.normals[i * 3 + 1]!, mesh.normals[i * 3 + 2]!];
        tris.push({ p: [a, v(mesh.indices[k + 1]!), v(mesh.indices[k + 2]!)], n, d: n[0] * a[0] + n[1] * a[1] + n[2] * a[2], tile: mesh.tiles[i * 4]!, src: { mesh, k } });
      }
    }
    const found = pairs(tris, gap, minArea);
    if (found.length === 0) break;
    const done = new Set<string>();
    const blank = (t: Tri): boolean => TILES[t.tile]!.endsWith('_blank');
    for (const { s, t } of found) {
      const loser = blank(s) !== blank(t) ? (blank(s) ? s : t) : t;
      const { mesh, k } = loser.src!;
      for (let c = 0; c < 3; c++) {
        const i = mesh.indices[k + c]!;
        const key = `${mesh.name}/${i}`;
        if (done.has(key)) continue;
        done.add(key);
        // Different steps per pass and vertex family, so two losers do not land together again.
        const d = push * (1 + (pass % 3) * 0.6);
        for (let a = 0; a < 3; a++) mesh.positions[i * 3 + a]! -= loser.n[a]! * d;
      }
      moved++;
    }
  }
  return moved;
}
