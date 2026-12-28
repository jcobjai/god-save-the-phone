import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { Rng } from '../core/rng';
import type { Kit } from './kit';

type V3 = readonly [number, number, number];

export interface TreeShape {
  /** Each a line of points from the trunk out into the crown. */
  limbs: V3[][];
  clumps: { x: number; y: number; z: number; r: number; tone: number }[];
}

/** The same hash Dressing sizes its trees with. */
const hash = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** How much bigger or smaller than the model prop `i` is drawn: as wide as the far tree Dressing made of it, and with a house `room` m off no wider than that (step 277). */
export const treeScale = (i: number, room = Infinity): number => {
  const R = GFX.tree.room;
  const fits = Math.max(R.least, 2 * (room - R.gap)) / GFX.tree.kinds[treeKind(i)]!.wide;
  return Math.min(5.2 + hash(i + 7) * 2.6, fits) / GFX.tree.crown;
};

/** And how much taller or shorter: its top where the far tree's is, so that it does not grow as it comes near. Step 290: with a house close by the shorter for being narrow, half in step with it: a young tree. */
export const treeRise = (i: number, room = Infinity): number => (Math.sqrt(treeScale(i, room) / treeScale(i)) * (3 + hash(i) * 1.6 - 0.7 + (5.2 + hash(i + 7) * 2.6) * 0.95)) / (GFX.tree.trunk + GFX.tree.crown);

/**
 * GFX-MAP: a London plane. The far tree is five crossed cards; near the camera it was still those cards while every other
 * kind of street furniture had a model. Here: where the limbs go and where the clumps of leaf sit. Pure, and the same every time.
 */
export function treeShape(kind = 0): TreeShape {
  if (kind) return kind === 1 ? lime() : open();
  // Step 311: a plane's boughs rise from the fork and part, each to a head of leaf of its own, some low and wide, some high;
  // between the heads one sees in, and through. (All the masses lay on one ball.)
  const T = GFX.tree;
  const r = new Rng(T.seed);
  const R = T.crown / 2;
  const top = T.trunk + T.crown;
  const limbs: V3[][] = [];
  const clumps: TreeShape['clumps'] = [];
  const { heads } = T;
  const each = T.clumps / heads.length;
  heads.forEach(([turn, out, up, big], i) => {
    const a = turn * Math.PI * 2 + (r.next() - 0.5) * 0.2;
    const end: V3 = [Math.cos(a) * R * out, T.trunk + T.crown * up, Math.sin(a) * R * out];
    const y0 = T.trunk - 0.8 + (i / heads.length) * 1.3;
    // Out first and then up, as a branch grows to the light.
    limbs.push([[0, y0, 0], [end[0] * 0.5, y0 + (end[1] - y0) * 0.36, end[2] * 0.5], [end[0] * 0.92, y0 + (end[1] - y0) * 0.78, end[2] * 0.92], end]);
    for (let q = 0; q < each; q++) {
      const size = q ? T.clump[0] + r.next() * (T.clump[1] * 0.82 - T.clump[0]) : T.clump[1] * big;
      const b = (q / (each - 1)) * Math.PI * 2 + r.next() * 0.9 + i;
      const off = q ? big * (0.72 + r.next() * 0.38) : 0;
      let [x, z] = [end[0] + Math.cos(b) * off, end[2] + Math.sin(b) * off];
      const far = Math.hypot(x, z);
      const most = R - size;
      if (far > most) [x, z] = [(x * most) / far, (z * most) / far];
      const y = Math.max(T.clear + size, Math.min(top - size, end[1] + (q ? (r.next() - 0.55) * 1.1 * big : 0.1)));
      clumps.push({ x, y, z, r: size, tone: 0.75 + r.next() * 0.5 });
    }
  });
  return { limbs, clumps };
}

/** Step 92: which kind of tree prop `i` is (`GFX.tree.kinds`). */
export function treeKind(i: number): number {
  let v = hash(i + 31);
  const K = GFX.tree.kinds;
  for (let k = 0; k < K.length - 1; k++) if ((v -= K[k]!.share) < 0) return k;
  return K.length - 1;
}

/**
 * A lime: narrow, on boughs that go up rather than out. Step 348: each bough has a head of leaf of its own, some out,
 * some short, with bays between them and more than one top: wound evenly round a cone it was a Christmas tree.
 */
function lime(): TreeShape {
  const T = GFX.tree;
  const K = T.kinds[1]!;
  const r = new Rng(K.seed);
  const W = (T.crown / 2) * K.wide;
  const top = T.trunk + T.crown;
  const limbs: V3[][] = [];
  const clumps: TreeShape['clumps'] = [];
  const { limeHeads: heads } = T;
  const each = K.clumps / heads.length;
  heads.forEach(([turn, out, up, big], i) => {
    const a = turn * Math.PI * 2 + (r.next() - 0.5) * 0.2;
    const end: V3 = [Math.cos(a) * W * out, T.trunk + T.crown * up, Math.sin(a) * W * out];
    const y0 = Math.min(end[1] - 0.6, T.trunk - 0.8 + T.crown * 0.55 * up);
    limbs.push([[0, y0, 0], [end[0] * 0.55, y0 + (end[1] - y0) * 0.3, end[2] * 0.55], end]);
    for (let q = Math.round(i * each); q < Math.round((i + 1) * each); q++) {
      const first = q === Math.round(i * each);
      const size = first ? K.clump[1] * big : K.clump[0] + r.next() * (K.clump[1] * 0.85 - K.clump[0]);
      const b = q * 2.4 + r.next() * 0.8;
      const off = first ? 0 : big * (0.4 + r.next() * 0.3);
      let [x, z] = [end[0] + Math.cos(b) * off, end[2] + Math.sin(b) * off];
      const far = Math.hypot(x, z);
      const most = W - size;
      if (far > most) [x, z] = [(x * most) / far, (z * most) / far];
      // A head is taller than it is wide.
      const y = Math.max(T.clear + size, Math.min(top - size, end[1] + (first ? 0 : (r.next() - 0.5) * 1.7 * big)));
      clumps.push({ x, y, z, r: size, tone: 0.75 + r.next() * 0.5 });
    }
  });
  return { limbs, clumps };
}

/** An open crown: a few long boughs, each with its own plates of leaf, and sky between them. */
function open(): TreeShape {
  const T = GFX.tree;
  const K = T.kinds[2]!;
  const r = new Rng(K.seed);
  const R = T.crown / 2;
  const top = T.trunk + T.crown;
  const boughs = 6;
  const limbs: V3[][] = [];
  const clumps: TreeShape['clumps'] = [];
  for (let i = 0; i < boughs; i++) {
    const a = (i / boughs) * Math.PI * 2 * 1.02 + r.next() * 0.35;
    // Low ones go out, high ones up.
    const high = ((i * 5) % boughs) / (boughs - 1);
    const reach = R * (0.72 - 0.42 * high);
    const y0 = T.trunk - 1 + high * 1.2;
    const y1 = T.trunk + 0.9 + high * (T.crown - 2.2);
    const end: V3 = [Math.cos(a) * reach, y1, Math.sin(a) * reach];
    limbs.push([[0, y0, 0], [end[0] * 0.4, y0 + (y1 - y0) * 0.55, end[2] * 0.4], end]);
    const n = Math.round(K.clumps / boughs);
    for (let q = 0; q < n; q++) {
      const size = K.clump[0] + r.next() * (K.clump[1] - K.clump[0]);
      const b = (q / n) * Math.PI * 2 + r.next();
      const out = q === 0 ? 0 : 0.55 + r.next() * 0.45;
      let x = end[0] + Math.cos(b) * out;
      let z = end[2] + Math.sin(b) * out;
      const far = Math.hypot(x, z);
      const most = R - size;
      if (far > most) [x, z] = [(x * most) / far, (z * most) / far];
      const y = Math.max(T.clear + size, Math.min(top - size, y1 + (r.next() - 0.35) * 0.9));
      clumps.push({ x, y, z, r: size, tone: 0.78 + r.next() * 0.44 });
    }
  }
  return { limbs, clumps };
}

export interface FarClump {
  x: number;
  y: number;
  z: number;
  /** Its radius, and how far it reaches up and down from `y`. */
  r: number;
  up: number;
  tone: number;
}

/**
 * GFX-MAP, step 47: the crown of the far tree for prop `i`: the near tree's own clumps, as big and as high as the near
 * model is drawn there (`treeScale`, `treeRise`). The far tree was five crossed cards of a paler green, so a tree
 * changed kind as it was ridden up to. Step 50: only `far.clumps` of them, those that make the outline first (the
 * furthest out each way round, the highest, the lowest) and then those that fill most of it; the rest are buried.
 */
export function farCrown(i: number, room?: number): FarClump[] {
  const w = treeScale(i, room);
  const h = treeRise(i, room);
  const kind = treeKind(i);
  return (farKept[kind] ??= farKeep(kind)).map((c) => ({ x: c.x * w, y: c.y * h, z: c.z * w, r: c.r * w * GFX.tree.far.big, up: c.r * 0.82 * h * GFX.tree.far.big, tone: c.tone }));
}

/** How light the under and the upper half of a far clump of prop `i` are: the near leaf's own sum (`tree`), a value a half. */
export function farShade(c: FarClump, i: number, room?: number): [under: number, top: number] {
  const T = GFX.tree;
  const y = c.y / treeRise(i, room);
  const high = 0.25 * Math.min(1, Math.max(0, (y - T.trunk - T.crown * 0.42) / (T.crown * 0.5) + 0.5));
  const k = c.tone * T.far.tone;
  return [k * (0.5 + high), k * (0.5 + 0.3 * 0.6 + high)];
}

/** Which clumps the far trees of a kind keep: the same for all of them, so picked once. */
const farKept: TreeShape['clumps'][] = [];
function farKeep(kind: number): TreeShape['clumps'] {
  const all = treeShape(kind).clumps;
  // (Smaller masses hide less of each other, so more of them are kept.)
  const enough = Math.round(((kind ? 1.25 : 1) * GFX.tree.far.clumps * all.length) / GFX.tree.kinds[0]!.clumps);
  const keep = new Set<number>();
  const most = (score: (c: TreeShape['clumps'][number]) => number): void => {
    let best = 0;
    all.forEach((c, n) => {
      if (score(c) > score(all[best]!)) best = n;
    });
    keep.add(best);
  };
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    most((c) => c.x * Math.cos(a) + c.z * Math.sin(a) + c.r);
  }
  most((c) => c.y + c.r);
  most((c) => -(c.y - c.r));
  // Then whichever fills most of the crown's outline still open, seen level from all round and from above (step 58: by
  // how far out they stood, the top went, since high clumps sit further in).
  const at = all.map((c) => outlineOf(c));
  const open = new Set(at.flat());
  for (const n of keep) for (const q of at[n]!) open.delete(q);
  while (keep.size < enough) {
    let best = -1;
    let most = -1;
    at.forEach((cells, n) => {
      if (keep.has(n)) return;
      const fills = cells.reduce((sum, q) => sum + (open.has(q) ? 1 : 0), 0);
      if (fills > most) [best, most] = [n, fills];
    });
    if (best < 0) break;
    keep.add(best);
    for (const q of at[best]!) open.delete(q);
  }
  return all.filter((_, n) => keep.has(n));
}

/** The squares of a coarse grid (0.2 m) a clump covers, seen level from six sides and from above. */
function outlineOf(c: TreeShape['clumps'][number]): number[] {
  const cells: number[] = [];
  const views = 6;
  for (let q = 0; q <= views; q++) {
    const a = (q / views) * Math.PI;
    const u = q < views ? c.x * Math.cos(a) + c.z * Math.sin(a) : c.x;
    const v = q < views ? c.y : c.z;
    const up = q < views ? c.r * 0.82 : c.r;
    for (let x = Math.ceil((u - c.r) / 0.2); x * 0.2 <= u + c.r; x++)
      for (let y = Math.ceil((v - up) / 0.2); y * 0.2 <= v + up; y++)
        if (((x * 0.2 - u) / c.r) ** 2 + ((y * 0.2 - v) / up) ** 2 <= 1) cells.push((q * 256 + x + 64) * 256 + y + 64);
  }
  return cells;
}

export interface TreeLeaf {
  /** Where its stalk end is. */
  at: V3;
  /** Which way is out of the crown there (unit): what it is lit by. */
  out: V3;
  /** Which way it points, stalk to tip (unit). */
  along: V3;
  size: number;
  tone: number;
}

/**
 * GFX-MAP, step 43: the crown was round masses and nothing else, which read as balloons against the sky. Leaves stand
 * out of the skin of every clump: `sprays.per` to a clump, mostly where they are seen (the outside of the crown and its
 * top), hanging a little. Pure, from a stream of its own, so the shape of the tree is as it was.
 */
export function treeLeaves(shape: TreeShape): TreeLeaf[] {
  const S = GFX.tree.sprays;
  const r = new Rng(S.seed);
  const unit = (x: number, y: number, z: number): V3 => {
    const l = Math.hypot(x, y, z) || 1;
    return [x / l, y / l, z / l];
  };
  const out: TreeLeaf[] = [];
  for (const c of shape.clumps) {
    // Step 92: a mass at the foot of the crown is looked up at: its leaves are under it as much as round it.
    const low = c.y - c.r < GFX.tree.clear + 1.4;
    for (let i = 0; i < S.per; i++) {
      let d: V3 = [0, 1, 0];
      // Out of the crown or up, not in towards the trunk where nobody sees it: a few tries, then as it falls.
      for (let tries = 0; tries < 5; tries++) {
        const y = r.next() * 2 - 1;
        const a = r.next() * Math.PI * 2;
        const w = Math.sqrt(Math.max(0, 1 - y * y));
        d = [Math.cos(a) * w, y, Math.sin(a) * w];
        // Step 229: a quarter of them on top all the same: it is seen from over the road.
        if (low ? (i % 4 ? d[1] < 0.35 : d[1] > 0.35) : d[0] * c.x + d[2] * c.z >= 0 || d[1] > 0.3) break;
      }
      // Step 368: shoots stand out of the mass and there are hollows between them, where it was a ball stuck full of leaves.
      const shoot = Math.sin(d[0] * S.fine + c.x * 5) * Math.sin(d[1] * S.fine + c.z * 5) + Math.sin(d[2] * S.fine + c.y * 5) * Math.sin(d[0] * S.fine * 1.7 + 1);
      const f = c.r * (S.out[0] + r.next() * (S.out[1] - S.out[0]) + S.shoots * Math.max(-0.4, shoot));
      const face = unit(d[0] + (r.next() - 0.5) * 2 * S.askew, d[1] + (r.next() - 0.5) * 2 * S.askew, d[2] + (r.next() - 0.5) * 2 * S.askew);
      const size = S.size[0] + r.next() * (S.size[1] - S.size[0]);
      const at: V3 = [c.x + d[0] * f, Math.max(GFX.tree.clear - 0.45 + size, c.y + d[1] * f * 0.82), c.z + d[2] * f];
      out.push({ at, out: face, along: unit(d[0] * 0.7 + (r.next() - 0.5) * 0.9, d[1] * 0.7 - S.droop + (r.next() - 0.5) * 0.5, d[2] * 0.7 + (r.next() - 0.5) * 0.9), size, tone: c.tone * (1 - S.mix / 2 + r.next() * S.mix) });
    }
  }
  return out;
}

/**
 * Leaves in one piece: each a pointed blade of two triangles, lit by the way out of what it grows on; `shade` by where it is and that way.
 * Step 253: a tree's (`mat` crown) are oblongs, which `leafLight.ts` cuts into sprigs; `uv` there is -1 to -2 up the stalk, -1 to 1 across.
 */
export function leafBlades(k: Kit, leaves: readonly TreeLeaf[], shade: (at: THREE.Vector3, out: THREE.Vector3) => number, green: number = GFX.tree.leaf, mat = 'leaf', petal = false): void {
  // (A petal is widest towards its end.)
  const [far, half] = petal ? [0.7, 0.42] : [0.45, 0.3];
  const G = mat === 'crown' ? GFX.tree.sprig : null;
  const uv = new Float32Array(leaves.length * 12);
  const pos = new Float32Array(leaves.length * 18);
  const nor = new Float32Array(leaves.length * 18);
  const a = new THREE.Vector3();
  const side = new THREE.Vector3();
  const o = new THREE.Vector3();
  leaves.forEach((l, i) => {
    a.set(...l.along);
    o.set(...l.out);
    side.crossVectors(a, o);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize().multiplyScalar(l.size * half);
    const [x, y, z] = l.at;
    if (G) {
      const long = l.size * G.grow;
      side.normalize().multiplyScalar(long * G.across);
      const foot = (s: number): number[] => [x + side.x * s, y + side.y * s, z + side.z * s];
      const head = (s: number): number[] => [x + a.x * long + side.x * s, y + a.y * long + side.y * s, z + a.z * long + side.z * s];
      pos.set([...foot(-1), ...foot(1), ...head(1), ...foot(-1), ...head(1), ...head(-1)], i * 18);
      uv.set([-1, -1, -1, 1, -2, 1, -1, -1, -2, 1, -2, -1], i * 12);
      for (let q = 0; q < 6; q++) nor.set(l.out, i * 18 + q * 3);
      return;
    }
    const mid = [x + a.x * l.size * far, y + a.y * l.size * far, z + a.z * l.size * far];
    const tip = [x + a.x * l.size, y + a.y * l.size, z + a.z * l.size];
    const left = [mid[0]! + side.x, mid[1]! + side.y, mid[2]! + side.z];
    const right = [mid[0]! - side.x, mid[1]! - side.y, mid[2]! - side.z];
    pos.set([x, y, z, ...left, ...tip, x, y, z, ...tip, ...right], i * 18);
    for (let q = 0; q < 6; q++) nor.set(l.out, i * 18 + q * 3);
  });
  const blades = new THREE.BufferGeometry();
  blades.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  blades.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  blades.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  let at = 0;
  k.add(mat, blades, green, (q, n) => leaves[Math.floor(at++ / 6)]!.tone * shade(q, n));
}

/** Lay the picture by the metre: `round` m of it about the trunk, and as far up it as up the trunk. */
function byMetre(g: THREE.BufferGeometry, round: number): THREE.BufferGeometry {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * round, p.getY(i));
  return g;
}

/**
 * How far out (m) the skin of a mass of leaf is, where a ball its size would be at (x, y, z) from its middle: ragged at two sizes.
 * Step 229: `core` of the size it was, as its bumps stood out through its leaves.
 */
export function massRadius(c: TreeShape['clumps'][number], core: number, x: number, y: number, z: number): number {
  return c.r * core * (1 + 0.2 * Math.sin(x * 5.1 + c.x * 3) * Math.sin(y * 4.3 + c.z * 2) + 0.1 * Math.sin(z * 7.7 + c.y) + 0.07 * Math.sin(x * 19 + y * 23 + z * 17));
}

/** The model, standing at the origin: mottled trunk, limbs and leaf. (What it stands in is `treeFoot`.) */
export function tree(k: Kit, kind = 0): void {
  const T = GFX.tree;
  const { leaf, bark, core } = T.kinds[kind]!;
  const s = treeShape(kind);
  // The lime's goes on up through its crown; the others fork.
  const up = kind === 1 ? 2.6 : 0;
  const trunk = new THREE.LatheGeometry([[0.36, 0], [0.27, 0.35], [0.22, 1.2], [0.19, T.trunk - 0.6], [0.16, T.trunk + 0.5 + up * 0.4], [0.07, T.trunk + 1.6 + up], [0, T.trunk + 1.7 + up]].map(([a, b]) => new THREE.Vector2(a, b)), 14);
  k.add('bark', byMetre(trunk, 1), bark);
  for (const l of s.limbs) {
    const curve = new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(...p)));
    const g = new THREE.TubeGeometry(curve, 8, 0.075, 6);
    // Along a bough the picture runs with it, as it does up the trunk.
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    const long = curve.getLength();
    // Step 311: it thins on its way out. (Rings of seven corners, nine of them.)
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const on = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const t = Math.floor(i / 7) / 8;
      curve.getPointAt(t, on);
      const f = T.bough[0] + (T.bough[1] - T.bough[0]) * t;
      p.setXYZ(i, on.x + (p.getX(i) - on.x) * f, on.y + (p.getY(i) - on.y) * f, on.z + (p.getZ(i) - on.z) * f);
    }
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.5, uv.getX(i) * long);
    k.add('bark', g, bark);
  }
  const mid = T.trunk + T.crown * 0.42;
  for (const c of s.clumps) {
    const g = new THREE.IcosahedronGeometry(c.r, T.detail);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const nrm = g.getAttribute('normal') as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    // Ragged at two sizes, by where each corner points, so that shared corners stay together; the normal is the way
    // out of the clump, so it is lit as a round mass and not as facets.
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = massRadius(c, core, v.x, v.y, v.z) / c.r;
      nrm.setXYZ(i, v.x / c.r, v.y / c.r, v.z / c.r);
      p.setXYZ(i, v.x * n, v.y * n * 0.82, v.z * n);
    }
    g.translate(c.x, c.y, c.z);
    // Darker underneath and inside, lighter where the sky reaches, and mottled leaf by leaf.
    k.add('crown', g, leaf, (q, n) => T.sprays.behind * c.tone * (0.5 + 0.3 * Math.max(0, n.y) + 0.25 * Math.min(1, Math.max(0, (q.y - mid) / (T.crown * 0.5) + 0.5))) * (0.86 + 0.28 * Math.abs(Math.sin(q.x * 31 + q.y * 37) * Math.sin(q.z * 29 - q.y * 23))));
  }
  // Step 43: the leaves.
  leafBlades(k, treeLeaves(s), (q, n) => T.sprays.light * (0.55 + 0.3 * Math.max(0, n.y) + 0.25 * Math.min(1, Math.max(0, (q.y - mid) / (T.crown * 0.5) + 0.5))), leaf, 'crown');
}

/**
 * GFX-MAP, step 287: what a tree stands in. On a pavement a cast-iron grille, its bars running out from the trunk over dark
 * earth; on a lawn (`soft`) a round of bare earth, a little heaped, that the mower keeps off.
 */
export function treeFoot(k: Kit, soft: boolean): void {
  k.lean = true;
  if (soft) {
    // Step 364: one skin with an uneven rim, mottled, where it was a folded paper plate; the grass stands over its edge.
    const { earth, blades, litter } = GFX.tree.foot;
    const n = 24;
    const rim = (a: number): number => 0.66 * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.07 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 11));
    const rings = [[1, 0.004], [0.86, 0.024], [0.62, 0.05], [0.36, 0.07]] as const;
    const at: number[] = [];
    for (const [t, y] of rings)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        at.push(Math.cos(a) * rim(a) * t, y * 0.8 + (t < 1 ? 0.012 * hash01(i + 5, Math.round(t * 100)) : 0), Math.sin(a) * rim(a) * t);
      }
    const faces: number[] = [];
    for (let q = 0; q + 1 < rings.length; q++)
      for (let i = 0; i < n; i++) {
        const [a, b] = [q * n + i, q * n + ((i + 1) % n)];
        faces.push(a, a + n, b, b, a + n, b + n);
      }
    const skin = new THREE.BufferGeometry();
    skin.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    skin.setIndex(faces);
    skin.computeVertexNormals();
    // Damp by the trunk, dry and pale half way out, dark again among the grass.
    k.add('canvas', skin, earth[2]!, (p) => {
      const t = Math.hypot(p.x, p.z) / rim(Math.atan2(p.z, p.x));
      return (0.72 + 0.5 * Math.sin(Math.min(1, Math.max(0, (t - 0.25) / 0.85)) * Math.PI)) * (0.8 + 0.4 * hash01(Math.round(p.x * 200), Math.round(p.z * 200)));
    });
    // Lit as the lawn is, from above.
    const flat = (tris: number[], c: number): void => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(tris, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(tris.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
      k.add('canvas', g, c);
    };
    for (let i = 0; i < 130; i++) {
      const a = ((i + hash01(i, 1)) / 130) * Math.PI * 2;
      const r = rim(a) * (0.9 + 0.16 * hash01(i, 2));
      const [tall, lean, turn] = [0.045 + 0.055 * hash01(i, 3), (hash01(i, 4) - 0.75) * 0.07, hash01(i, 5) * Math.PI];
      const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
      const [dx, dz] = [Math.cos(turn) * 0.008, Math.sin(turn) * 0.008];
      const tip = [x + Math.cos(a) * lean, tall, z + Math.sin(a) * lean];
      flat([x - dx, 0, z - dz, x + dx, 0, z + dz, ...tip, x + dx, 0, z + dz, x - dx, 0, z - dz, ...tip], blades[Math.floor(hash01(i, 6) * blades.length)]!);
    }
    // Clods, and leaves come down.
    for (let i = 0; i < 26; i++) {
      const a = hash01(i, 11) * Math.PI * 2;
      const r = 0.3 + 0.32 * hash01(i, 12);
      const leaf = i % 3 === 0;
      const [l, w, t] = [leaf ? 0.05 : 0.02 + 0.02 * hash01(i, 13), leaf ? 0.026 : 0.018, hash01(i, 14) * Math.PI];
      const [ux, uz] = [Math.cos(t), Math.sin(t)];
      const [x, y, z] = [Math.cos(a) * r, 0.078 - 0.06 * (r / rim(a)), Math.sin(a) * r];
      const p = [[x - ux * l, y, z - uz * l], [x - uz * w, y + 0.002, z + ux * w], [x + ux * l, y, z + uz * l], [x + uz * w, y + 0.002, z - ux * w]];
      flat([...p[0]!, ...p[1]!, ...p[2]!, ...p[0]!, ...p[2]!, ...p[3]!], leaf ? litter[(i / 3) % litter.length]! : earth[i % earth.length]!);
    }
    return;
  }
  const { half, iron } = GFX.tree.foot;
  k.poly('canvas', [[-half, 0.006, half], [half, 0.006, half], [half, 0.006, -half], [-half, 0.006, -half]], GFX.tree.foot.under);
  for (const s of [-1, 1]) {
    k.box('iron', 0, 0, s * (half - 0.03), half * 2, 0.026, 0.06, iron);
    k.box('iron', s * (half - 0.03), 0, 0, 0.06, 0.026, half * 2 - 0.12, iron);
  }
  // The bars run to the square's edge; a flat ring half way and one round the trunk.
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const to = (half - 0.05) / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    k.move(0, 0, 0, () => k.poly('iron', [[0.4, 0.022, 0.017], [to, 0.022, 0.026], [to, 0.022, -0.026], [0.4, 0.022, -0.017]], iron), a);
  }
  for (const r of [0.4, 0.56]) k.add('iron', new THREE.RingGeometry(r - 0.02, r + 0.02, 28).rotateX(-Math.PI / 2).translate(0, 0.024, 0), iron);
}
