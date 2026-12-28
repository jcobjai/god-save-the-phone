import * as THREE from 'three';
import type { Rng } from '../core/rng';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { doily } from './pastries';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 569: a sweet shop close to. Cartons in runs of a sort with a picture on each, jars of loose sweets between
 * them, tubs in the window that each hold one kind of thing, and the suitcases such shops also sell, nobody knows why.
 * It throws the same number of dice as the plain boxes did: the hand-built street's shops share one stream.
 */
type P2 = readonly [number, number];
type Art = readonly (readonly [ink: number, points: readonly P2[]])[];
const ring = (u: number, v: number, ru: number, rv: number, n: number, from = 0, to = Math.PI * 2): P2[] =>
  Array.from({ length: n }, (_, i) => [u + Math.cos(from + ((to - from) * i) / (to - from >= Math.PI * 2 ? n : n - 1)) * ru, v + Math.sin(from + ((to - from) * i) / (to - from >= Math.PI * 2 ? n : n - 1)) * rv]);

/** What is printed on a carton: convex shapes over its front, across from -0.5 to 0.5 and up from 0 to 1, in the first ink or the second. */
export const ARTS: Readonly<Record<string, Art>> = {
  lolly: [[1, [[-0.03, 0.1], [0.03, 0.1], [0.03, 0.5], [-0.03, 0.5]]], [0, ring(0, 0.62, 0.32, 0.25, 8)], ...[0, 2.1, 4.2].map((a) => [1, [[0, 0.62], [Math.cos(a) * 0.3, 0.62 + Math.sin(a) * 0.23], [Math.cos(a + 0.7) * 0.3, 0.62 + Math.sin(a + 0.7) * 0.23]]] as const)],
  humbug: [[1, [[-0.1, 0.52], [-0.42, 0.72], [-0.42, 0.32]]], [1, [[0.1, 0.52], [0.42, 0.32], [0.42, 0.72]]], [0, ring(0, 0.52, 0.25, 0.2, 7)], [1, [[-0.1, 0.35], [0, 0.33], [0.1, 0.69], [0, 0.71]]]],
  stripes: [-0.28, 0, 0.28].map((u, i) => [i % 2, [[u - 0.15, 0.08], [u - 0.01, 0.08], [u + 0.15, 0.92], [u + 0.01, 0.92]]] as const),
  crown: [[0, [[-0.3, 0.3], [0.3, 0.3], [0.36, 0.74], [0.15, 0.5]]], [0, [[-0.3, 0.3], [0.15, 0.5], [0, 0.82], [-0.15, 0.5]]], [0, [[-0.3, 0.3], [-0.15, 0.5], [-0.36, 0.74]]], [1, [[-0.3, 0.17], [0.3, 0.17], [0.3, 0.26], [-0.3, 0.26]]]],
  telephone: [[0, [[-0.2, 0.12], [0.2, 0.12], [0.2, 0.9], [-0.2, 0.9]]], [1, [[-0.15, 0.24], [0.15, 0.24], [0.15, 0.82], [-0.15, 0.82]]], [1, [[-0.04, 0.15], [0.04, 0.15], [0.04, 0.2], [-0.04, 0.2]]]],
  drops: ([[-0.26, 0.7], [0.02, 0.76], [0.27, 0.62], [-0.14, 0.38], [0.16, 0.32]] as const).map(([u, v], i) => [i % 2, ring(u, v, 0.11, 0.095, 5)] as const),
};
export interface Sort { card: number; inks: readonly [number, number]; art: string }
const [ROSE, SUN, SKY, LIME, TANG, PLUM, MILK, COLA] = [0xe83a78, 0xf4c62c, 0x35b4dc, 0x74c84a, 0xf07a2a, 0x8a4ac0, 0xf8f4ec, 0x5a2a22];
export const SORTS: readonly Sort[] = [
  { card: SKY, inks: [ROSE, MILK], art: 'lolly' }, { card: MILK, inks: [ROSE, SUN], art: 'humbug' }, { card: ROSE, inks: [MILK, SUN], art: 'stripes' }, { card: PLUM, inks: [SUN, MILK], art: 'crown' },
  { card: SUN, inks: [COLA, SKY], art: 'telephone' }, { card: LIME, inks: [MILK, ROSE], art: 'drops' }, { card: TANG, inks: [MILK, COLA], art: 'lolly' }, { card: COLA, inks: [SUN, MILK], art: 'humbug' },
  { card: MILK, inks: [SKY, ROSE], art: 'stripes' }, { card: ROSE, inks: [SUN, MILK], art: 'crown' }, { card: SKY, inks: [MILK, SUN], art: 'telephone' }, { card: SUN, inks: [ROSE, PLUM], art: 'drops' },
];

/** Flat pieces by colour, put down in one go for each. */
class Flats {
  private readonly of = new Map<number, number[]>();
  private readonly from = new Map<number, number[]>();
  add(color: number, pts: readonly (readonly [number, number, number])[]): void {
    const l = this.of.get(color) ?? [];
    const f = this.from.get(color) ?? [];
    f.push(l.length / 3);
    this.from.set(color, f);
    for (let i = 1; i + 1 < pts.length; i++) l.push(...pts[0]!, ...pts[i]!, ...pts[i + 1]!);
    this.of.set(color, l);
  }
  lay(k: Kit, shade: Room['shade']): void {
    for (const [color, at] of this.of) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.computeVertexNormals();
      g.userData.loose = this.from.get(color);
      k.add('shop', g, color, shade);
    }
  }
}
const mul = (c: number, by: number): number => {
  const q = new THREE.Color(c).multiplyScalar(by);
  return q.setRGB(Math.min(1, q.r), Math.min(1, q.g), Math.min(1, q.b)).getHex();
};

type Corner = readonly [number, number, number];
const [WHITE, CLEAR] = [new THREE.Color(0xffffff), new THREE.Color(0xdce8ec)];
/** Many small things in one part, a colour to every corner, each asked by itself whether it is in the room (`userData.loose`). */
class Loose {
  private readonly at: number[] = [];
  private readonly tone: number[] = [];
  private readonly from: number[] = [];
  next(): void {
    this.from.push(this.at.length / 3);
  }
  tri(a: Corner, b: Corner, c: Corner, ...tones: readonly THREE.Color[]): void {
    this.at.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.tone.push(...(tones[i] ?? tones[tones.length - 1]!).toArray());
  }
  lay(k: Kit): void {
    if (!this.at.length) return;
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(this.at, 3));
    g.userData.loose = this.from;
    g.userData.marks = this.tone;
    k.add('shop', g);
  }
}

/** The cartons and jars on the shelves of three walls. */
export function cartons(k: Kit, q: Room, r: Rng): void {
  const [w, back] = [q.x1 - q.x0, -q.depth];
  const [near, far] = [new Flats(), new Flats()];
  /** One of `s`, its front in the plane through `at`, `right` along it and `out` towards one. */
  const carton = (s: Sort, x: number, y: number, z: number, yaw: number, cw: number, h: number, deep: number, ends: readonly number[]): void => {
    const [c, n] = [Math.cos(yaw), Math.sin(yaw)];
    const p = (u: number, v: number, o: number): readonly [number, number, number] => [x + u * cw * c + o * n, y + v * h, z - u * cw * n + o * c];
    near.add(s.card, [p(-0.5, 0, 0), p(0.5, 0, 0), p(0.5, 1, 0), p(-0.5, 1, 0)]);
    // (Nobody sees what lies on top of the topmost.)
    if (y < 1.75) near.add(mul(s.card, 1.1), [p(-0.5, 1, 0), p(0.5, 1, 0), p(0.5, 1, -deep), p(-0.5, 1, -deep)]);
    // (Side by side as they stand, the one end is as good as never seen.)
    for (const e of ends) near.add(mul(s.card, 0.78), e < 0 ? [p(e, 0, -deep), p(e, 0, 0), p(e, 1, 0), p(e, 1, -deep)] : [p(e, 0, 0), p(e, 0, -deep), p(e, 1, -deep), p(e, 1, 0)]);
    ARTS[s.art]!.forEach(([ink, pts], i) => near.add(s.inks[ink]!, pts.map(([u, v]) => p(u, v, 0.002 + i * 0.0006))));
  };
  const glass = new Loose();
  /** Step 707: a jar with loose sweets in it, only the half one sees: some of each colour lying every way, light down the glass, a ball on the lid. */
  const jar = (s: Sort, x: number, y: number, z: number, lot: number): void => {
    glass.next();
    const N = 4;
    const at = (i: number, R: number, h: number): Corner => [x - Math.cos((i * Math.PI) / N) * R, y + h, z + Math.sin((i * Math.PI) / N) * R];
    const dye = [s.card, s.inks[0], s.inks[1]].map((c) => new THREE.Color(c));
    const some = (i: number, j: number, by: number): THREE.Color => dye[(i * 2 + j * 5 + lot + ((i * j) % 2)) % 3]!.clone().multiplyScalar(by);
    // Round the back of the glass it is darker.
    const turn = (i: number): number => 0.74 + 0.32 * Math.sin((i * Math.PI) / N);
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < 3; j++) {
        const [h0, h1, lean] = [j * 0.058, (j + 1) * 0.058, (i + j + lot) % 2];
        glass.tri(at(i, 0.1, h0), at(i + 1, 0.1, h0), at(lean ? i : i + 1, 0.1, h1), some(i, j, turn(i) * 0.9));
        glass.tri(at(lean ? i + 1 : i, 0.1, h0), at(i + 1, 0.1, h1), at(i, 0.1, h1), some(i + 1, j + 1, turn(i) * 1.08));
      }
      const [clear, edge, lid] = [CLEAR.clone().multiplyScalar(turn(i)), CLEAR.clone().multiplyScalar(turn(i) * 0.72), new THREE.Color(s.inks[0])];
      glass.tri(at(i, 0.1, 0.174), at(i + 1, 0.1, 0.174), at(i + 1, 0.068, 0.222), clear, clear, edge);
      glass.tri(at(i, 0.1, 0.174), at(i + 1, 0.068, 0.222), at(i, 0.068, 0.222), clear, edge, edge);
      glass.tri(at(i, 0.08, 0.22), at(i + 1, 0.08, 0.22), at(i + 1, 0.072, 0.25), lid.clone().multiplyScalar(turn(i) * 0.7), lid.clone().multiplyScalar(turn(i) * 0.7), lid.clone().multiplyScalar(turn(i) * 1.1));
      glass.tri(at(i, 0.08, 0.22), at(i + 1, 0.072, 0.25), at(i, 0.072, 0.25), lid.clone().multiplyScalar(turn(i) * 0.7), lid.clone().multiplyScalar(turn(i) * 1.1), lid.clone().multiplyScalar(turn(i) * 1.1));
      if (y < 1.5) glass.tri(at(i, 0.072, 0.25), at(i + 1, 0.072, 0.25), [x, y + 0.272, z], lid);
    }
    for (const [u, w, v0, v1] of [[1.3, 0.11, 0.02, 0.17]] as const) {
      glass.tri(at(u, 0.103, v0), at(u + w, 0.103, v0), at(u + w, 0.103, v1), WHITE);
      glass.tri(at(u, 0.103, v0), at(u + w, 0.103, v1), at(u, 0.103, v1), WHITE);
    }
  };
  let sort = SORTS[0]!;
  let row = 0;
  for (let y = 0.15; y < 2.9; y += 0.36, row++) {
    k.box('shop', (q.x0 + q.x1) / 2, y, back + 0.25, w - 0.1, 0.03, 0.4, 0xffffff, 0, q.shade);
    let i = 0;
    const jars = row === 3 || row === 5;
    for (let x = q.x0 + 0.17; x < q.x1 - 0.05; x += 0.24, i++) {
      const [a, b] = [r.next(), r.next()];
      // Two or three of a sort together.
      if (i % 3 === 0 || (i % 3 === 2 && b < 0.3)) sort = SORTS[Math.floor(a * SORTS.length)]!;
      if (jars) jar(sort, x, y + 0.03, back + 0.3, Math.floor(b * 7));
      else carton(sort, x, y + 0.03, back + 0.37, 0, 0.21, 0.24 + (b > 0.8 ? 0.03 : 0), 0.22, [x < (q.x0 + q.x1) / 2 ? 0.5 : -0.5]);
      far.add(mul(sort.card, 0.95), [[x - 0.1, y + 0.03, back + 0.37], [x + 0.1, y + 0.03, back + 0.37], [x + 0.1, y + 0.28, back + 0.37], [x - 0.1, y + 0.28, back + 0.37]]);
    }
    for (const [x, a] of [[q.x0 + 0.2, 1], [q.x1 - 0.2, -1]] as const) {
      i = 0;
      const [from, to] = [back + 0.45, -0.47];
      if (to - from > 0.2) k.box('shop', x, y, (from + to) / 2, 0.36, 0.03, to - from, 0xffffff, 0, q.shade);
      for (let z = -0.6; z > back + 0.6; z -= 0.26, i++) {
        const lot = r.next();
        if (i % 2 === 0) sort = SORTS[Math.floor(lot * SORTS.length)]!;
        carton(sort, x + a * 0.14, y + 0.03, z, (a * Math.PI) / 2, 0.22, 0.25, 0.24, [a / -2]);
        far.add(mul(sort.card, 0.85), [-1, 1, 1, -1].map((s, j) => [x + a * 0.14, y + (j < 2 ? 0.03 : 0.28), z - a * s * 0.1] as const));
      }
    }
  }
  k.fine(() => { near.lay(k, q.shade); glass.lay(k); });
  k.afar(() => far.lay(k, q.shade));
}

const KINDS: readonly (readonly number[])[] = [[ROSE, SUN, LIME, SKY], [COLA, 0x3a1a16, SUN], [MILK, ROSE, SUN], [LIME, TANG, PLUM]];
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.72 + 0.26 * n.y + 0.14 * n.z;

/** A tub of one kind of sweet, its foot at (x, y, z): 0 round ones, 1 cola bottles, 2 layered ones, 3 wrapped ones. Step 707: round to look at, a band of its colour under the rim. */
export function pickAndMix(k: Kit, x: number, y: number, z: number, kind: number, r: Rng): void {
  const colors = KINDS[kind]!;
  const o = new Faces();
  // The half one sees of the tub, and what is deeper down.
  const N = 6;
  const round = (i: number, R: number, h: number): number[] => [x - Math.cos((i * Math.PI) / N) * R, y + h, z + Math.sin((i * Math.PI) / N) * R];
  for (let i = 0; i < N; i++) {
    const by = (j: number): number => 0.72 + 0.3 * Math.sin((j * Math.PI) / N);
    for (const [r0, h0, r1, h1, c] of [[0.16, 0, 0.18, 0.15, 0xf6f4f2], [0.18, 0.15, 0.1865, 0.2, colors[0]!], [0.192, 0.2, 0.194, 0.222, 0xffffff]] as const) {
      const [p, q] = [col(c, by(i)), col(c, by(i + 1))];
      o.tri(round(i, r0, h0), round(i + 1, r0, h0), round(i + 1, r1, h1), p, q, q);
      o.tri(round(i, r0, h0), round(i + 1, r1, h1), round(i, r1, h1), p, q, p);
    }
  }
  o.turned(x, z, [[0.186, y + 0.205, col(colors[0]!, 0.42)], [0, y + 0.232, col(colors[0]!, 0.75)]], 9);
  const most = [9, 11, 6, 12][kind]!;
  for (let i = 0; i < 16; i++) {
    const [a, b, c, d] = [r.next(), r.next(), r.next(), r.next()];
    if (i >= most) continue;
    // Heaped: they fill it from the middle out.
    const out = Math.sqrt((i + 0.4) / most) * 0.138;
    const turn = i * 2.4 + a * 0.5;
    const [px, py, pz] = [x + Math.cos(turn) * out, y + 0.226 - out * 0.2 + b * 0.012, z + Math.sin(turn) * out];
    const [color, t] = [colors[Math.floor(d * colors.length)]!, c * 6.28];
    const [cs, sn] = [Math.cos(t), Math.sin(t)];
    const on = (u: number, v: number, h: number): number[] => [px + u * cs + v * sn, py + h, pz - u * sn + v * cs];
    /** A lump `l` by `w` and h high, bright on top. */
    const lump = (l: number, w: number, h: number, hex: number, at = 0, n = 5): void => {
      for (let j = 0; j < n; j++) {
        const p = (e: number, by: number, up: number): number[] => on(at + Math.cos((e / n) * 6.2832) * l * by, Math.sin((e / n) * 6.2832) * w * by, up);
        o.tri(p(j, 1, 0), p(j + 1, 1, 0), p(j + 1, 0.62, h * 0.75), col(hex, 0.6), col(hex, 0.6), col(hex, 1.05));
        o.tri(p(j, 1, 0), p(j + 1, 0.62, h * 0.75), p(j, 0.62, h * 0.75), col(hex, 0.6), col(hex, 1.05), col(hex, 1.05));
        o.tri(p(j, 0.62, h * 0.75), p(j + 1, 0.62, h * 0.75), on(at, 0, h), col(hex, 1.05), col(hex, 1.05), col(hex, 1.7));
      }
    };
    if (kind === 0) lump(0.037, 0.037, 0.052, color);
    else if (kind === 1) {
      lump(0.034, 0.021, 0.026, color, 0.014, 4);
      o.tri(on(-0.012, -0.016, 0.012), on(-0.012, 0.016, 0.012), on(-0.056, 0, 0.01), col(color, 0.9), col(color, 0.9), col(color, 1.7));
    } else if (kind === 2) {
      const w = 0.031;
      for (const [e, hex] of [color, 0x2a1c1a, color].entries()) for (const [u0, v0, u1, v1, by] of [[-w, -w, w, -w, 0.8], [w, -w, w, w, 0.9], [w, w, -w, w, 1], [-w, w, -w, -w, 0.86]] as const) {
        const c1 = col(hex, by);
        o.tri(on(u0, v0, e * 0.018), on(u1, v1, e * 0.018), on(u1, v1, e * 0.018 + 0.018), c1);
        o.tri(on(u0, v0, e * 0.018), on(u1, v1, e * 0.018 + 0.018), on(u0, v0, e * 0.018 + 0.018), c1);
      }
      o.tri(on(-w, -w, 0.054), on(w, -w, 0.054), on(w, w, 0.054), col(color, 1.15));
      o.tri(on(-w, -w, 0.054), on(w, w, 0.054), on(-w, w, 0.054), col(color, 1.15));
    } else {
      lump(0.03, 0.022, 0.034, color, 0, 4);
      for (const e of [-1, 1]) o.tri(on(e * 0.022, 0, 0.014), on(e * 0.06, -0.024, 0.01), on(e * 0.06, 0.024, 0.022), col(color, 0.8), col(color, 1.4), col(color, 1.2));
    }
  }
  k.fine(() => o.put(k));
  k.afar(() => {
    k.tube('shop', x, y, z, 0.18, 0.16, 0.2, 0xf6f4f2, 7, true);
    k.tube('shop', x, y + 0.2, z, 0.02, 0.18, 0.05, colors[0]!, 7, true);
  });
}

/** Step 707: what the tubs stand on, from x0 to x1: two steps, the upper one striped, paper over their edges. (One block across the way in, and the upper tubs on nothing.) */
export function sweetSteps(k: Kit, q: Room): void {
  for (const [a, b] of [[q.x0 + 0.1, q.d0 - 0.02], [q.d1 + 0.02, q.x1 - 0.1]] as const) {
    const [w, x] = [b - a, (a + b) / 2];
    if (w < 0.3) continue;
    k.box('shop', x, 0, -0.46, w, 0.62, 0.7, 0xff5fa2, 0, q.shade);
    k.box('shop', x, 0.62, -0.635, w, 0.33, 0.35, 0xfdf0f4, 0, q.shade);
    const o = new Faces();
    const n = Math.max(2, Math.round(w / 0.13));
    for (let i = 0; i < n; i += 2) o.quad(a + (i * w) / n, 0.62, a + ((i + 1) * w) / n, 0.95, -0.4585, col(0xe83a78));
    doily(o, a, b, 0.62, -0.1085);
    doily(o, a, b, 0.95, -0.457);
    o.put(k);
  }
}

/** A suitcase hung up by its handle, its foot at `y`: ribbed, on wheels, a crown on it where it has been to. */
export function luggage(k: Kit, x: number, y: number, z: number, color: number): void {
  k.box('shop', x, y + 0.03, z, 0.34, 0.43, 0.2, color, 0.05, lit);
  for (const s of [-1, 1]) k.rod('shop', [x + s * 0.08, y + 0.44, z], [x + s * 0.08, y + 0.6, z], 0.008, 0x3a3c40, 4);
  k.rod('shop', [x - 0.085, y + 0.6, z], [x + 0.085, y + 0.6, z], 0.012, 0x24262a, 5);
  k.fine(() => {
    for (const e of [-0.11, -0.055, 0, 0.055, 0.11]) k.box('shop', x + e, y + 0.07, z + 0.1, 0.018, 0.35, 0.012, mul(color, 0.8), 0, lit);
    for (const s of [-1, 1]) k.box('shop', x + s * 0.12, y - 0.005, z + 0.05, 0.02, 0.05, 0.05, 0x24262a, 0, lit);
    k.box('shop', x + 0.06, y + 0.28, z + 0.108, 0.1, 0.09, 0.003, MILK);
    for (const [, pts] of ARTS.crown!) k.poly('shop', pts.map(([u, v]) => [x + 0.06 + u * 0.09, y + 0.28 + v * 0.08, z + 0.1115] as const), color === PLUM ? ROSE : PLUM);
  });
}
