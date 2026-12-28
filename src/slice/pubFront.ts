import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { shopType } from '../map/shops';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { ShopSpec } from './shops';

/**
 * GFX-MAP, step 672: a pub from the street. All were painted one green that was nearly black, in plain boards. Now each has the
 * colour its board has, glazed tiles under the windows and up the posts, a gilt line round them, and coloured glass over the transom.
 */
interface Dress { paint: number; tile: number; band: number; glass: readonly [number, number, number] }
const DRESS: Readonly<Record<string, Dress>> = {
  'THE CROOKED CROWN': { paint: 0x1d5038, tile: 0x2c7450, band: 0xe6d8ae, glass: [0xe8a83a, 0xb8322a, 0x3f8a52] },
  'THE SLEEPY DUKE': { paint: 0x26396c, tile: 0x34589a, band: 0xe2d2a4, glass: [0xf0cc6a, 0x3f62b0, 0xb83a34] },
  'THE THREE PIGEONS': { paint: 0x6c2024, tile: 0x8a2c28, band: 0xe6d8ae, glass: [0xe8b04a, 0x4f8a4a, 0xb8322a] },
  'THE WET WHISTLE': { paint: 0x15545e, tile: 0x1f8088, band: 0xf0e6cc, glass: [0xf0c860, 0x2f8a94, 0xc85a2a] },
  'THE FORMER PUB': { paint: 0x302e2a, tile: 0xd8cfb8, band: 0x2a2824, glass: [0xe8dcb4, 0x7a8a94, 0xc89a3a] },
  'THE DRY DOCK': { paint: 0x2b5a7e, tile: 0x3f82a8, band: 0xf2ead6, glass: [0xf0d488, 0x3a7ab0, 0xc8402e] },
};
const BY_LOOK = new Map(Object.entries(DRESS).map(([n, d]) => [lookOf(`sg:${n}`), d]));
export const dressOf = (sign: string): Dress => BY_LOOK.get(lookOf(sign)) ?? DRESS['THE CROOKED CROWN']!;
/** Its colours on it, where it was given its trade's; not where the house is a modern block's. */
export function dressed(s: ShopSpec): ShopSpec {
  if (s.goods !== 'pub' || s.modern || s.paint !== shopType('pub').frame) return s;
  const d = dressOf(s.sign);
  return { ...s, paint: d.paint, tiled: col(d.tile, 0.8).getHex() };
}

const S = 0.152;
/** Tiles from x0 to x1 and y0 to y1 on the face z: grout between them, one here and there fired darker or lighter, a band round all. */
function tiles(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, d: Dress, seed: number): void {
  const [n, m] = [Math.max(1, Math.round((x1 - x0) / S)), Math.max(1, Math.round((y1 - y0) / S))];
  const [w, h] = [(x1 - x0) / n, (y1 - y0) / m];
  const o = new Faces();
  // The field, lighter towards the top, where the sky is in it.
  const [lo, hi] = [col(d.tile, 0.82), col(d.tile, 1.18)];
  o.tri([x0, y0, z], [x1, y0, z], [x1, y1, z], lo, lo, hi);
  o.tri([x0, y0, z], [x1, y1, z], [x0, y1, z], lo, hi, hi);
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    const t = hash01(seed + i, j * 7 + 672);
    const edge = i === 0 || i === n - 1 || j === 0 || j === m - 1;
    const [a, b] = [x0 + i * w, y0 + j * h];
    if (edge && (j === m - 1 || j === 0 || n > 3)) o.quad(a + 0.004, b + 0.004, a + w - 0.004, b + h - 0.004, z + 0.003, col(d.band, 0.86 + t * 0.2));
    else if (t < 0.3) o.quad(a + 0.004, b + 0.004, a + w - 0.004, b + h - 0.004, z + 0.002, col(d.tile, t < 0.15 ? 0.68 : 1.32));
  }
  const grout = col(d.tile, 0.34);
  for (let i = 0; i <= n; i++) o.quad(x0 + i * w - 0.003, y0, x0 + i * w + 0.003, y1, z + 0.004, grout);
  for (let j = 0; j <= m; j++) o.quad(x0, y0 + j * h - 0.003, x1, y0 + j * h + 0.003, z + 0.0045, grout);
  // In the middle of a long one a lozenge.
  if (n > 5) {
    const [x, y] = [(x0 + x1) / 2, (y0 + y1) / 2];
    const lozenge = (r: number, dz: number, c: THREE.Color): void => {
      o.tri([x - r * 1.5, y, z + dz], [x, y - r, z + dz], [x + r * 1.5, y, z + dz], c);
      o.tri([x - r * 1.5, y, z + dz], [x + r * 1.5, y, z + dz], [x, y + r, z + dz], c);
    };
    lozenge(0.2, 0.006, col(d.band, 0.95));
    lozenge(0.155, 0.008, col(d.paint, 0.9));
    lozenge(0.07, 0.01, col(d.band, 1.05));
  }
  o.put(k, 'glazed');
}

/** Under the glass from a to b, `n` lights of it, the sill at `riser`; the wall there is behind, at z 0.12. */
export function pubRiser(k: Kit, a: number, b: number, n: number, riser: number, s: ShopSpec): void {
  const d = dressOf(s.sign);
  k.fine(() => {
    for (let i = 0; i < n; i++) tiles(k, a + ((b - a) * i) / n + 0.03, a + ((b - a) * (i + 1)) / n - 0.03, 0.13, riser - 0.03, 0.124, d, Math.round(a * 31) + i * 17);
  });
}

/** Tiles in the lower field of a post at x, and a gilt line in the upper. */
export function pubPost(k: Kit, x: number, s: ShopSpec): void {
  const d = dressOf(s.sign);
  k.fine(() => {
    tiles(k, x - 0.09, x + 0.09, 0.44, 1.42, 0.174, d, Math.round(x * 13));
    const o = new Faces();
    const c = col(0xe0b858);
    for (const e of [-1, 1]) o.quad(x + e * 0.07 - 0.004, 1.58, x + e * 0.07 + 0.004, 2.86, 0.174, c);
    for (const y of [1.58, 2.86]) o.quad(x - 0.074, y - 0.004, x + 0.074, y + 0.004, 0.174, c);
    o.tri([x - 0.03, 2.22, 0.175], [x, 2.15, 0.175], [x + 0.03, 2.22, 0.175], c);
    o.tri([x - 0.03, 2.22, 0.175], [x + 0.03, 2.22, 0.175], [x, 2.29, 0.175], c);
    o.put(k, 'brass');
  });
}

/** Coloured glass in one small pane over the transom, x0 to x1 and y0 to y1, just inside it: a border, corners, a flower in lead; clear between. */
export function pubPane(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, i: number, s: ShopSpec): void {
  const [amber, one, two] = dressOf(s.sign).glass;
  k.fine(() => {
    const o = new Faces();
    const b = Math.min(0.045, (x1 - x0) * 0.14);
    // The room's light behind it: brighter below.
    const strip = (u0: number, v0: number, u1: number, v1: number, hex: number): void => {
      const at = (v: number): THREE.Color => col(hex, 0.76 - 0.3 * ((v - y0) / (y1 - y0)));
      o.tri([u0, v0, z], [u1, v0, z], [u1, v1, z], at(v0), at(v0), at(v1));
      o.tri([u0, v0, z], [u1, v1, z], [u0, v1, z], at(v0), at(v1), at(v1));
    };
    strip(x0 + b, y0, x1 - b, y0 + b, amber);
    strip(x0 + b, y1 - b, x1 - b, y1, amber);
    strip(x0, y0 + b, x0 + b, y1 - b, amber);
    strip(x1 - b, y0 + b, x1, y1 - b, amber);
    for (const [u, v] of [[x0, y0], [x1 - b, y0], [x0, y1 - b], [x1 - b, y1 - b]] as const) strip(u, v, u + b, v + b, one);
    const [x, y, r] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.min(0.125, (x1 - x0) / 2 - b - 0.012)];
    for (let q = 0; q < 6; q++) {
      const t = (q * Math.PI) / 3 + Math.PI / 6;
      const [c, d] = [Math.cos(t), Math.sin(t)];
      const petal = q % 2 === i % 2 ? one : two;
      const at = (l: number, e: number): number[] => [x + c * l - d * e, y + d * l + c * e, z];
      o.tri(at(r * 0.2, 0), at(r * 0.68, -r * 0.36), at(r, 0), col(amber), col(petal, 1.1), col(petal, 0.75));
      o.tri(at(r * 0.2, 0), at(r, 0), at(r * 0.68, r * 0.36), col(amber), col(petal, 0.75), col(petal, 1.1));
    }
    // Lead from the flower to the border.
    const lead = col(0x1c1c20);
    o.quad(x - 0.003, y + r, x + 0.003, y1 - b, z + 0.002, lead);
    o.quad(x - 0.003, y0 + b, x + 0.003, y - r, z + 0.002, lead);
    for (const e of [-1, 1]) o.quad(e < 0 ? x0 + b : x + r * 0.87, y - 0.003, e < 0 ? x - r * 0.87 : x1 - b, y + 0.003, z + 0.002, lead);
    // (Not of the room's material: it belongs to the front.)
    o.put(k, 'bulb');
  });
}
