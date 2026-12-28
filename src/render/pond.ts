import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { tileLayer } from '../map/tiles';
import { applyLook } from './look';
import { type P3, TileSoup } from './tileSoup';

type XZ = readonly [number, number];
/** A piece of a pond's edge: its ends, which way is out of the water, and whether the bank there is grass. */
export interface Shore {
  a: XZ;
  b: XZ;
  out: XZ;
  green: boolean;
}
type Tri = readonly [number, number, number, number, number, number];

const inside = (t: Tri, x: number, z: number): boolean => {
  const s = (i: number, j: number): number => (t[j]! - t[i]!) * (z - t[i + 1]!) - (t[j + 1]! - t[i + 1]!) * (x - t[i]!);
  const [p, q, r] = [s(0, 2), s(2, 4), s(4, 0)];
  return (p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0);
};

/** GFX-MAP, step 159: the edges of the baked ground's water: those with no more water beyond them. */
export function pondShores(ground: Iterable<THREE.Mesh>): Shore[] {
  const [water, grass]: [Tri[], Tri[]] = [[], []];
  const [W, G] = [tileLayer('gnd_water'), tileLayer('gnd_grass')];
  for (const { geometry: g } of ground) {
    const tile = g.getAttribute('aTile');
    const pos = g.getAttribute('position');
    const n = g.index?.count ?? pos.count;
    for (let k = 0; k < n; k += 3) {
      const v = [0, 1, 2].map((c) => g.index?.getX(k + c) ?? k + c) as [number, number, number];
      const layer = Math.round(tile.getX(v[0]));
      if (layer === W || layer === G) (layer === W ? water : grass).push(v.flatMap((i) => [pos.getX(i), pos.getZ(i)]) as unknown as Tri);
    }
  }
  const out: Shore[] = [];
  for (const t of water)
    for (const [i, j, k] of [[0, 2, 4], [2, 4, 0], [4, 0, 2]] as const) {
      const [a, b]: [XZ, XZ] = [[t[i], t[i + 1]!], [t[j], t[j + 1]!]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (l < 1e-4) continue;
      let o: XZ = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
      if (o[0] * (t[k] - a[0]) + o[1] * (t[k + 1]! - a[1]) > 0) o = [-o[0], -o[1]];
      const at = (d: number): XZ => [(a[0] + b[0]) / 2 + o[0] * d, (a[1] + b[1]) / 2 + o[1] * d];
      if (water.some((q) => inside(q, ...at(0.03)))) continue;
      out.push({ a, b, out: o, green: grass.some((q) => inside(q, ...at(0.4))) });
    }
  return out;
}

/** The edges end to end, as rings (or runs). */
function chains(shores: readonly Shore[]): Shore[][] {
  const left = new Set(shores);
  const near = (p: XZ, q: XZ): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;
  const out: Shore[][] = [];
  for (const first of shores) {
    if (!left.delete(first)) continue;
    const run = [first];
    for (let end = first.b, next: Shore | undefined; ; run.push(next)) {
      next = undefined;
      for (const s of left) if (near(s.a, end) || near(s.b, end)) next = s;
      if (!next) break;
      left.delete(next);
      if (!near(next.a, end)) next = { ...next, a: next.b, b: next.a };
      end = next.b;
    }
    out.push(run);
  }
  return out;
}

/** Rough stones round the water, and reeds in it by a grass bank. */
export function pondRim(shores: readonly Shore[], y: number): THREE.Mesh {
  const P = GFX.pond;
  const s = new TileSoup();
  const c = new THREE.Color();
  let n = 0;
  const pick = ([lo, hi]: readonly [number, number], salt: number): number => lo + (hi - lo) * hash01(n, salt);
  for (const run of chains(shores)) {
    let gone = 0;
    let next = pick(P.stone.long, 1) / 2;
    for (const e of run) {
      const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]);
      const heading = Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0]);
      for (; next <= gone + l; n++) {
        const t = (next - gone) / l;
        const [x, z] = [e.a[0] + (e.b[0] - e.a[0]) * t, e.a[1] + (e.b[1] - e.a[1]) * t];
        const [long, deep, high] = [pick(P.stone.long, 1), pick(P.stone.deep, 2), pick(P.stone.high, 3)];
        const off = deep / 2 - P.stone.over;
        s.frame(x + e.out[0] * off, y, z + e.out[1] * off, heading + (hash01(n, 4) - 0.5) * 0.24);
        // A stone's outline, its corners knocked off, wider at the foot than on top.
        const ring = (k: number, h: number): P3[] => [[0.36, -0.5], [-0.34, -0.5], [-0.5, -0.3], [-0.5, 0.32], [-0.32, 0.5], [0.34, 0.5], [0.5, 0.28], [0.5, -0.3]].map(([u, v], i) => [u! * long * k * (0.94 + 0.12 * hash01(n, 10 + i)), h, v! * deep * k * (0.92 + 0.16 * hash01(n, 20 + i))]);
        const [foot, top] = [ring(1.04, -0.06), ring(0.9, high)];
        const tone = c.setHex(P.stone.tones[Math.floor(hash01(n, 5) * P.stone.tones.length)]!).multiplyScalar(0.85 + 0.3 * hash01(n, 6)).getHex();
        s.skin([foot, top], 'prop_white', tone, (r, i) => [i / 8, r]);
        for (let i = 0; i < 8; i++) s.tri(top[i]!, top[(i + 1) % 8]!, [0, high * 1.12, 0], [0, 0], [0.1, 0], [0.1, 0.1], 'prop_white', tone);
        if (e.green && hash01(n, 7) < P.reed.share)
          for (let q = 0; q < P.reed.blades; q++) {
            const r = (salt: number): number => hash01(n * 31 + q, salt);
            const [along, into] = [(r(1) - 0.5) * 0.5, 0.12 + r(2) * 0.3];
            s.frame(x - e.out[0] * into + ((e.b[0] - e.a[0]) / l) * along, y, z - e.out[1] * into + ((e.b[1] - e.a[1]) / l) * along, r(3) * Math.PI * 2);
            const tall = P.reed.tall[0] + (P.reed.tall[1] - P.reed.tall[0]) * r(4);
            const lean = tall * (0.05 + 0.3 * r(5));
            const w = 0.011;
            const green = c.setHex(P.reed.tones[q % P.reed.tones.length]!).multiplyScalar(0.8 + 0.4 * r(6)).getHex();
            const [m, tip]: [number, P3] = [tall * 0.6, [0, tall, -lean]];
            for (const f of [1, -1]) {
              s.quad([f * w, 0, 0], [-f * w, 0, 0], [-f * w, m, -lean * 0.36], [f * w, m, -lean * 0.36], 'prop_white', green);
              s.tri([f * w, m, -lean * 0.36], [-f * w, m, -lean * 0.36], tip, [0, 0], [0.1, 0], [0.1, 0.1], 'prop_white', green);
            }
          }
        next += (long + pick(P.stone.long, 1)) / 2 + P.stone.gap;
      }
      gone += l;
    }
  }
  const mesh = new THREE.Mesh(s.geometry(), applyLook(new THREE.MeshLambertMaterial({ vertexColors: true }), { tiled: true }));
  mesh.name = 'pond_rim';
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
