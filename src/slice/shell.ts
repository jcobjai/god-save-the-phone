import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import type { Kit, V3 } from './kit';
import { framed, roomOf, subjectsOf } from './framed';
import { hangingScroll } from './hangingScroll';
import { pictureAt, print } from './prints';
import { sidesFull } from './sideRail';
import type { Past, ShopSpec } from './shops';

/**
 * GFX-MAP, step 321: what is laid on a shop's floor and runs round the foot of its walls. Every room was a box of five flat
 * colours with the furniture in it. Each kind of shop has one of four floors, and walls that go with it: boards (a skirting and
 * a picture rail), a chequer of small tiles (tiled up to the elbow), a carpet with a border (panelling), or large pale slabs.
 */
export type Floor = 'boards' | 'tiles' | 'carpet' | 'slabs';
type Goods = ShopSpec['goods'];

export const FLOORS: { readonly [F in Floor]: readonly Goods[] } = {
  boards: ['shelves', 'pub', 'restaurant', 'records', 'bikes', 'guitars', 'toys', 'books', 'shoes', 'coffee', 'gifts', 'tattoo', 'deli', 'florist', 'piles', 'boarded', 'bar'],
  tiles: ['sweets', 'cakes', 'barber', 'pearl', 'wash', 'fryer', 'lunch', 'steamers', 'roast', 'foodhall'],
  carpet: ['theatre', 'jewels', 'bank', 'hotel', 'tailor', 'curtain'],
  slabs: ['rails', 'bottles', 'gallery', 'screens', 'glasses', 'vape', 'demo', 'counters', 'beauty', 'arcade'],
};
export const floorOf = (goods: Goods): Floor => (Object.keys(FLOORS) as Floor[]).find((f) => FLOORS[f].includes(goods)) ?? 'boards';

export interface Walls {
  /** The walls' inner faces, and how far the floor goes (to the very end where the corner is its own). */
  x0: number;
  x1: number;
  f0: number;
  f1: number;
  /** Step 351: how far the floor goes on past `f0` and `f1`, and how far in from the street. */
  past?: readonly [Past | null, Past | null];
  depth: number;
  /** Ends without a wall. */
  open: readonly [boolean, boolean];
}

/** Shops whose side walls have nothing against them: pictures there. */
const HUNG: ReadonlySet<Goods> = new Set(['shoes', 'restaurant', 'hotel', 'steamers', 'bank', 'lunch', 'roast', 'tailor']);

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const S = GFX.shell;
const times = (c: number, k: number): number => {
  const q = new THREE.Color(c).multiplyScalar(k);
  return q.setRGB(Math.min(1, q.r), Math.min(1, q.g), Math.min(1, q.b)).getHex();
};

/** Where pictures hang along a side wall `depth` m deep (z). */
export function picturesAt(depth: number): number[] {
  const P = S.picture;
  // From behind what stands in the window to where the counter is.
  const fits = Math.min(2, Math.floor((depth - P.from - P.back) / P.every));
  // (Step 363: one in a shallow room too, right behind the window's panelling.)
  if (fits < 1) return depth >= S.lining.wide + P.wide + 0.1 ? [-(depth + S.lining.wide) / 2] : [];
  return Array.from({ length: fits }, (_, i) => -0.02 - P.from - P.every * (i + 0.5));
}

export function shell(k: Kit, q: Walls, goods: Goods, wall: number, floor: number, look: number, shade?: Shade, paint = wall): void {
  if (goods === 'none') return;
  const kind = floorOf(goods);
  const y = 0.02 + S.over;
  const [z0, z1] = [-0.02, -q.depth];
  // Pieces of the floor, gathered by tone: one geometry for each.
  const laid = new Map<number, V3[][]>();
  const lay = (color: number, a: number, b: number, c: number, d: number): void => {
    const put = (lo: number, hi: number, fore: number): void => {
      const [xa, xb, za, zb] = [Math.max(lo, a), Math.min(hi, b), Math.min(fore, c), Math.max(z1, d)];
      if (xb - xa < 0.01 || za - zb < 0.01) return;
      laid.set(color, [...(laid.get(color) ?? []), [[xa, y, za], [xb, y, za], [xb, y, zb], [xa, y, zb]]]);
    };
    put(q.f0, q.f1, z0);
    const [s, e] = [q.past?.[0], q.past?.[1]];
    if (s) put(q.f0 - s.out, q.f0, -s.from);
    if (e) put(q.f1, q.f1 + e.out, -e.from);
  };
  const tone = (i: number, j: number, by: number): number => 1 + (Math.floor(hash01(i * 131 + j, look) * 5) / 4 - 0.5) * by;

  if (kind === 'boards') {
    const [w, long, gap] = [S.board.wide, S.board.long, S.gap];
    for (let i = -Math.ceil((q.past?.[0]?.out ?? 0) / w); q.f0 + i * w < q.f1 + (q.past?.[1]?.out ?? 0); i++)
      for (let j = 0, z = z0 + hash01(i, look + 1) * long; z > z1; j++, z -= long) lay(times(floor, tone(i, j, S.board.vary)), q.f0 + i * w + gap / 2, q.f0 + (i + 1) * w - gap / 2, z, z - long + gap);
  } else if (kind === 'carpet') {
    const [e, b] = [S.carpet.edge, S.carpet.band];
    lay(times(floor, 1.7), q.f0 + e, q.f1 - e, z0 - e, z0 - e - b);
    lay(times(floor, 1.7), q.f0 + e, q.f1 - e, z1 + e + b, z1 + e);
    lay(times(floor, 1.7), q.f0 + e, q.f0 + e + b, z0 - e - b, z1 + e + b);
    lay(times(floor, 1.7), q.f1 - e - b, q.f1 - e, z0 - e - b, z1 + e + b);
    // A lozenge in every other square of it.
    const n = S.carpet.figure;
    const r = n * 0.3;
    const figures: V3[][] = [];
    for (let x = q.f0 + e + b + n / 2; x < q.f1 - e - b - r; x += n)
      for (let z = z0 - e - b - n / 2; z > z1 + e + b + r; z -= n) figures.push([[x - r, y, z], [x, y, z + r], [x + r, y, z], [x, y, z - r]]);
    if (figures.length) laid.set(times(floor, 1.35), figures);
  } else {
    const n = kind === 'tiles' ? S.tile : S.slab;
    for (let i = -Math.ceil((q.past?.[0]?.out ?? 0) / n); q.f0 + i * n < q.f1 + (q.past?.[1]?.out ?? 0); i++)
      for (let j = 0; z0 - j * n > z1; j++) {
        const dark = kind === 'tiles' && (i + j) % 2 === 0;
        lay(times(floor, (dark ? S.chequer : 1.08) * tone(i, j, S.vary)), q.f0 + i * n + S.gap / 2, q.f0 + (i + 1) * n - S.gap / 2, z0 - j * n - S.gap / 2, z0 - (j + 1) * n + S.gap / 2);
      }
  }

  k.fine(() => {
    for (const [color, pieces] of laid) {
      const g = new THREE.BufferGeometry();
      const at = pieces.flatMap((p) => [0, 1, 2, 0, 2, 3].map((i) => p[i]!));
      g.setAttribute('position', new THREE.Float32BufferAttribute(at.flat(), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(at.flatMap(() => [0, 1, 0]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(at.flatMap((p) => [p[0], p[2]]), 2));
      k.add('shop', g, color);
    }
    // A strip along the foot of each wall there is, from `foot` to `foot + high`, `out` from it.
    const strip = (foot: number, high: number, out: number, color: number): void => {
      k.box('shop', (q.x0 + q.x1) / 2, foot, z1 + out / 2, q.x1 - q.x0, high, out, color, 0, shade);
      for (const s of [0, 1] as const) if (!q.open[s]) k.box('shop', s ? q.x1 - out / 2 : q.x0 + out / 2, foot, (z0 + z1) / 2, out, high, z0 - z1, color, 0, shade);
    };
    const W = S.wall;
    if (HUNG.has(goods) && !sidesFull(goods, look, q.depth))
      for (const s of [0, 1] as const) {
        const P = S.picture;
        for (const [i, z] of q.open[s] ? [] : picturesAt(q.depth).entries()) {
          if (goods === 'roast' || goods === 'steamers') {
            // (Step 685.) No two in a room the same, nor all rooms of a name.
            const [x, way] = s ? [q.x1, -1] : [q.x0, 1];
            const by = shade?.(new THREE.Vector3(x, 1.8, z), new THREE.Vector3(way, 0, 0)) ?? 1;
            hangingScroll(k, (u, v, out) => [x + way * out, P.foot + P.high / 2 + v, z - way * u], look + Math.round((q.x1 - q.x0) * 7) + s * 2 + i, by * 1.12);
            continue;
          }
          const put = (yy: number, dz: number, high: number, wide: number, out: number, color: number): void => k.box('shop', s ? q.x1 - out / 2 : q.x0 + out / 2, yy, z + dz, out, high, wide, color, 0, shade);
          put(P.foot, 0, P.high, P.wide, 0.02, 0x2a221c);
          if (goods === 'restaurant') {
            // Step 664.
            const own = roomOf(look, q.x0, q.x1, 0, q.depth) + 31 + s * 2 + i;
            k.move(s ? q.x1 - 0.021 : q.x0 + 0.021, P.foot + P.high / 2, z, () => framed(k, subjectsOf(look)[(s * 2 + i + 1) % 3]!, own, P.wide, P.high, 0x2a221c, 0.94), s ? -Math.PI / 2 : Math.PI / 2);
            continue;
          }
          // (Step 399: a pale mount, and the picture in it.)
          put(P.foot + 0.03, 0, P.high - 0.06, P.wide - 0.06, 0.023, 0xe9e2d2);
          print(k, 'tall', pictureAt(look, s * 2 + i), s ? q.x1 - 0.026 : q.x0 + 0.026, P.foot + P.high / 2, z, P.wide - 0.15, P.high - 0.17, s ? -Math.PI / 2 : Math.PI / 2);
        }
      }
    // Step 363: the window's own panelling, returned into the room: two panels one over the other between a skirting and a cornice.
    const N = S.lining;
    if (goods !== 'boarded')
      for (const s of [0, 1] as const) {
        const wide = Math.min(N.wide, q.depth - 0.05);
        if (q.open[s] || wide < N.least) continue;
        const put = (out: number, foot: number, high: number, from: number, long: number, color: number): void =>
          k.box('shop', s ? q.x1 - out / 2 : q.x0 + out / 2, foot, z0 - from - long / 2, out, high, long, color, 0, shade);
        put(0.02, 0.02, N.high, 0, wide, times(paint, 0.85));
        put(0.045, 0.02, 0.2, 0, wide, paint);
        put(0.045, N.high, 0.09, 0, wide, paint);
        put(0.04, 0.22, N.high - 0.2, wide - 0.07, 0.07, times(paint, 1.15));
        for (const [a, b] of [[0.32, N.rail - 0.05], [N.rail + 0.09, N.high - 0.08]] as const) if (wide > 0.3) put(0.032, a, b - a, 0.09, wide - 0.25, times(paint, 1.08));
      }
    if (kind === 'tiles') {
      strip(0.02, W.tiled, 0.012, times(floor, 1.25));
      strip(0.02 + W.tiled, 0.05, 0.02, times(floor, 0.7));
      for (let c = 1; c * W.course < W.tiled; c++) strip(0.02 + c * W.course, 0.008, 0.0135, times(floor, 0.95));
    } else if (kind === 'carpet' || goods === 'restaurant') {
      strip(0.02, W.skirt * 1.3, 0.03, times(wall, 0.62));
      strip(0.02 + W.panel, 0.06, 0.035, times(wall, 0.62));
      for (const s of [0, 1] as const) {
        if (q.open[s]) continue;
        const n = Math.max(1, Math.round((z0 - z1) / 0.75));
        const each = (z0 - z1) / n;
        for (let i = 0; i < n; i++) k.box('shop', s ? q.x1 - 0.01 : q.x0 + 0.01, 0.28, z0 - each * (i + 0.5), 0.02, W.panel - 0.38, each - 0.16, times(wall, 0.86), 0, shade);
      }
    } else {
      strip(0.02, kind === 'slabs' ? W.skirt * 0.6 : W.skirt, 0.02, times(wall, kind === 'slabs' ? 0.5 : 0.8));
      if (kind === 'boards') strip(W.rail, 0.05, 0.025, times(wall, 0.72));
    }
  });
}

/**
 * Step 583: a shop that keeps a corner is seen from behind through the glass of the one round it. `span`: from where to
 * where its back wall goes; `keeps`: which end is the corner. A back for that wall, clear of what stands flush with it, with
 * a skirting and two pictures, and floor and ceiling some way on: the two shops are seldom quite square to each other.
 */
export function behindShell(k: Kit, span: readonly [number, number], depth: number, keeps: readonly [boolean, boolean], wall: number, floor: number, look: number, scrolls = false): void {
  if (!keeps[0] && !keeps[1]) return;
  const [a, b] = span;
  const { clear, on, foot, wide, high, from, every } = GFX.shell.behind;
  const z = -depth - clear;
  const lie = (y: number, color: number): void => k.poly('shop', [[a, y, -depth], [b, y, -depth], [b, y, -depth - on], [a, y, -depth - on]], color);
  k.poly('shop', [[b, 0, z], [a, 0, z], [a, 3.2, z], [b, 3.2, z]], wall);
  lie(0.008, times(floor, 0.8));
  lie(3.112, wall);
  k.poly('shop', [[b, 0, z - 0.01], [a, 0, z - 0.01], [a, 0.16, z - 0.01], [b, 0.16, z - 0.01]], times(wall, 0.62));
  k.fine(() => {
    for (const s of [0, 1] as const) for (let i = 0; i < 2; i++) {
      if (!keeps[s]) continue;
      const x = s ? b - from - i * every : a + from + i * every;
      // (Each end has its half of the wall where both are corners.)
      if (keeps[0] && keeps[1] && (s ? x - wide / 2 < (a + b) / 2 : x + wide / 2 > (a + b) / 2)) continue;
      if (x < a + wide || x > b - wide) continue;
      // Step 702: a Chinese shop's are what hangs in the rest of it.
      if (scrolls) {
        hangingScroll(k, (u, v, out) => [x - u, foot + high / 2 + v, z - out], look + 3 + i + s * 2, 0.95);
        continue;
      }
      for (const [e, out, color] of [[0, 0.02, 0x2a221c], [0.03, 0.023, 0xe9e2d2]] as const) k.box('shop', x, foot + e, z - out / 2, wide - e * 2, high - e * 2, out, color);
      print(k, 'tall', pictureAt(look, 7 + i + s * 2), x, foot + high / 2, z - 0.026, wide - 0.15, high - 0.17, Math.PI);
    }
  });
}
