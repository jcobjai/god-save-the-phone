import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { share } from '../core/share';
import { CAB, HATCH, car } from './cars';
import { type Building, building } from './front';
import { Kit, type Packed, type Standing, wallFrame } from './kit';
import { slim } from './slim';
import * as St from './street';

/**
 * What stands in the hand-built stretch of Old Compton Street, as plain numbers. GFX-MAP, step 56: put together on another
 * thread while the map loads (`stretchAhead`), so like the town's fronts (`frontJob.ts`) nothing here may need the page or
 * the renderer. Which materials are drawn together is only known once they are painted: `planned` sees to that after.
 */
export type XZ = readonly [number, number];
export const O: XZ = [281.2, 87.42];
export const ALONG: XZ = [326.14, 59.46];
const KERB = 0.14;
export const X0 = 2.5;
export const X1 = 50.5;

const BLACK = 0x15171a;
const WHITE = 0xf0ede4;
const N429 = { a: [281.47, 78.97], b: [290.89, 73.44] } as const;
const N1812 = { a: [290.89, 73.44], b: [296.48, 70.15] } as const;
const N435 = { a: [296.48, 70.15], b: [301.83, 66.91] } as const;
const N331 = { a: [301.83, 66.91], b: [321.94, 55.04] } as const;
const S2165 = { a: [301.85, 81.34], b: [291.43, 87.74] } as const;
const S2164 = { a: [306.14, 78.8], b: [301.85, 81.34] } as const;
const S2163 = { a: [311.94, 75.22], b: [306.14, 78.8] } as const;
const S2162 = { a: [316.91, 72.03], b: [311.94, 75.22] } as const;
const S2161 = { a: [322.07, 69.05], b: [316.91, 72.03] } as const;
export const WALLS = [N429, N1812, N435, N331, S2165, S2164, S2163, S2162, S2161];
/** Step 452: is the middle of a wall, here, one of those built by hand? */
export const byHand = (x: number, z: number): boolean =>
  WALLS.some(({ a, b }) => {
    const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(ux, uz);
    const t = ((x - a[0]) * ux + (z - a[1]) * uz) / l;
    return t > 0 && t < l && Math.abs((z - a[1]) * ux - (x - a[0]) * uz) / l < 1.5;
  });

export const BUILDINGS: readonly Building[] = [
  { ...N429, h: 15, wall: 'stuccoWhite', wallColor: 0xffffff, bays: 4, storeys: 3, winW: 1.12, win: { dress: 'architrave', panes: [2, 1], frame: WHITE, stone: 'stuccoWhite', stoneColor: 0xf6f2e8, guard: true }, trim: 'stuccoWhite', trimColor: 0xf8f4ea, top: 'bracket', quoins: true, boxes: true, shop: { id: 'swan', paint: 0x10241c, accent: 0xb8924a, sign: 'sgSwan', goods: 'pub', door: 0.5, lights: 6, riser: 0.82 } },
  { ...N1812, h: 15, wall: 'brickStock', wallColor: 0xffffff, bays: 2, storeys: 3, winW: 1.15, win: { dress: 'flat', panes: [3, 2], frame: WHITE, stone: 'portland', stoneColor: 0xe9e2d2, arch: GFX.redBrick.arch }, trim: 'portland', trimColor: 0xe0d8c6, top: 'none', shop: { id: 'candy', paint: 0xff4f9c, accent: 0xffe14a, sign: 'sgCandy', goods: 'sweets', door: 0.78, lights: 2, riser: 0.35 } },
  { ...N435, h: 16.3, wall: 'stuccoBlue', wallColor: 0xffffff, bays: 2, storeys: 3, winW: 1.15, win: { dress: 'pediment', panes: [2, 2], frame: WHITE, stone: 'stuccoWhite', stoneColor: 0xf4f0e4 }, trim: 'stuccoWhite', trimColor: 0xf4f0e4, top: 'dentil', bands: true, boxes: true, shop: { id: 'flour', paint: 0x2f4a5c, accent: 0xd9c9a0, sign: 'sgFlour', goods: 'cakes', shuts: 'grille', door: 0.2, lights: 2, riser: 0.6, awning: { a: 0x2f4a5c, b: 0xf4efe2, drop: 0.5 } } },
  { ...N331, span: [0, 0.5], h: 17.4, wall: 'portland', wallColor: 0xffffff, bays: 4, storeys: 3, winW: 1.2, win: { dress: 'key', panes: [2, 2], frame: BLACK, stone: 'portland', stoneColor: 0xf2ebdb }, trim: 'portland', trimColor: 0xf0e8d6, top: 'bracket', giant: true, shop: { id: 'lantern', paint: 0x1a2848, accent: 0xc9a24a, sign: 'sgLantern', goods: 'theatre', door: 0.5, lights: 8, riser: 0.2 } },
  { ...N331, span: [0.5, 1], h: 17.4, wall: 'brickRed', wallColor: 0xffffff, bays: 4, storeys: 4, winW: 1.15, win: { dress: 'arch', panes: [3, 2], frame: WHITE, stone: 'portland', stoneColor: 0xeae2d0, arch: GFX.redBrick.arch, guard: true }, trim: 'portland', trimColor: 0xeae2d0, top: 'dentil', bands: true, shop: { id: 'fork', paint: 0x1d2b3f, accent: 0xb8924a, sign: 'sgFork', goods: 'restaurant', door: 0.5, lights: 6, riser: 0.72, awning: { a: 0x7a1c22, b: 0xf2ead8, drop: 0.55 } } },
  { ...S2165, h: 17.9, wall: 'terracotta', wallColor: 0xffffff, bays: 5, storeys: 4, winW: 1.15, win: { dress: 'key', panes: [2, 2], frame: 0x24332b, stone: 'portland', stoneColor: 0xe6dcc6 }, trim: 'portland', trimColor: 0xe6dcc6, top: 'bracket', bands: true, quoins: true, shop: { id: 'none', paint: 0x15151a, accent: 0xff3fa4, sign: 'sgBar', goods: 'bar', door: 0.3, lights: 6, riser: 0.5 } },
  { ...S2164, h: 17.1, wall: 'brickSoot', wallColor: 0xffffff, bays: 2, storeys: 4, winW: 1.0, win: { dress: 'flat', panes: [3, 2], frame: WHITE, stone: 'portland', stoneColor: 0xcfc6b4, arch: GFX.redBrick.sooty }, trim: 'portland', trimColor: 0xc9c0ae, top: 'none', shop: { id: 'barber', paint: 0xe9e6dc, accent: 0x7a1c1c, sign: 'sgBarber', goods: 'barber', shuts: 'solid', door: 0.82, lights: 2, riser: 0.5, tiled: 0xffffff } },
  { ...S2163, h: 14.1, wall: 'brickStock', wallColor: 0xfff4e4, bays: 3, storeys: 3, winW: 1.0, win: { dress: 'arch', panes: [2, 2], frame: 0x2a3a3a, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb55f3c, box: true }, trim: 'portland', trimColor: 0xe2dac8, top: 'dentil', boxes: true, shop: { id: 'pearl', paint: 0xf4c9d6, accent: 0xffffff, sign: 'sgPearl', goods: 'pearl', room: 0xdc9ab2, door: 0.2, lights: 3, riser: 0.42 } },
  { ...S2162, h: 10, wall: 'stuccoCream', wallColor: 0xffffff, bays: 2, storeys: 2, winW: 1.05, win: { dress: 'architrave', panes: [3, 2], frame: WHITE, stone: 'stuccoWhite', stoneColor: 0xefe6d0 }, trim: 'stuccoCream', trimColor: 0xf6edd8, top: 'dentil', boxes: true, shop: { id: 'brindle', paint: 0x1f3d2f, accent: 0xc9a24a, sign: 'sgDeli', goods: 'deli', shuts: 'grille', door: 0.5, lights: 4, riser: 0.66, awning: { a: 0x1f5a3a, b: 0xf4efe2, drop: 0.5 } } },
  { ...S2161, h: 16.6, wall: 'glazedWhite', wallColor: 0xffffff, bays: 2, storeys: 4, winW: 1.5, win: { dress: 'plain', panes: [3, 3], frame: 0x17304a, stone: 'granite', stoneColor: 0x8a8884 }, trim: 'granite', trimColor: 0x9a9894, top: 'none', shop: { id: 'groove', paint: 0x17304a, accent: 0xf2b43a, sign: 'sgGroove', goods: 'records', shuts: 'solid', door: 0.22, lights: 3, riser: 0.55 } },
];

export function frameOf(b: Building): { frame: THREE.Matrix4; length: number } {
  const [t0, t1] = b.span ?? [0, 1];
  const at = (t: number): XZ => [b.a[0] + (b.b[0] - b.a[0]) * t, b.a[1] + (b.b[1] - b.a[1]) * t];
  return wallFrame(at(t0), at(t1), KERB);
}

export interface Stretch {
  full: Packed[];
  lite: Packed[];
  /** Who is in the shops: where they stand (a matrix), and how. */
  people: Standing[];
}

/** `lite`: how light the lighter form is, and (below 0) whether it is the only one. */
export function packStretch(lite: { size: number; span: number; sides: number; dense: number; denseUnder: number; lite: number } = GFX.fronts): Stretch {
  const k = new Kit();
  // GFX-MAP: a lighter form for further off, as the town's fronts have (GFX-FRONTS).
  k.lite = lite;
  const r = new Rng(4207);
  for (const b of BUILDINGS) {
    const { frame, length } = frameOf(b);
    k.at(frame, () => building(k, length, b, r));
  }
  k.at(wallFrame(O, ALONG, 0).frame, () => {
    St.street(k, X0, X1, -7.6, 6.6, r);
    furnish(k, r);
  });
  return { full: lite.lite < 0 ? [] : k.pack(false).map(slim), lite: k.pack(true).map(slim), people: k.standing() };
}

/** The same, from another thread; null when there is none, or it fails (`Slice` then does it itself). */
export async function stretchAhead(): Promise<Stretch | null> {
  let got: Stretch | null = null;
  await share<Parameters<typeof packStretch>[0], Stretch>(1, 1, () => (typeof Worker === 'undefined' ? null : (new Worker(new URL('./stretchWorker.ts', import.meta.url), { type: 'module' }) as never)), () => GFX.fronts, (d) => void (got = d));
  return got;
}

function furnish(k: Kit, r: Rng): void {
  const y = KERB + 0.012;
  const N = -1;
  const S = 1;
  const kerb = (s: number, d: number): number => s * (St.HALF_ROAD + d);
  // Two vehicles: a cab at the north kerb facing Frith Street, a hatchback at the south, with a ticket on it.
  k.move(17.2, 0.028, -2.28, () => car(k, CAB), Math.PI / 2);
  k.move(34.5, 0.028, 2.3, () => {
    car(k, HATCH);
    k.move(-0.32, 1.05, -0.66, () => k.box('ticket', 0, 0, 0, 0.16, 0.004, 0.24, 0xffd21f), 0.3, -0.62);
  }, -Math.PI / 2);
  // Rubbish, and what comes with it.
  for (const [x, s, n] of [[10.6, S, 9], [29.6, S, 7], [40.5, N, 8]] as const)
    for (let i = 0; i < n; i++) {
      const px = x + (r.next() - 0.5) * 1.9;
      const pz = kerb(s, 0.45 + r.next() * 0.35);
      if (i % 3 === 2) St.carton(k, px, y, pz + s * 0.35, 0.34 + r.next() * 0.2, 0.24 + r.next() * 0.2, 0.3, r.next() * 3, r);
      else St.sack(k, px, y + (i > 5 ? 0.3 : 0), pz, 0.23 + r.next() * 0.08, [0x1a1a1d, 0xd4427a, 0xc93a70, 0x1c1c20, 0xb9c4c9][r.int(5)]!, r);
    }
  St.wheelie(k, 25.5, kerb(S, 1.95), y, Math.PI, 0x2a2e31);
  St.wheelie(k, 26.2, kerb(S, 1.97), y, Math.PI + 0.1, 0x2a2e31);
  St.wheelie(k, 46.2, kerb(S, 1.9), y, Math.PI, 0x1f5a3a);
  // Bicycles on a parking post; one lying down.
  St.parkingPlate(k, 22.6, kerb(S, 0.5), y, 'plParking', Math.PI);
  St.parkingPlate(k, 12.4, kerb(N, 0.5), y, 'plLoading', 0);
  St.parkingPlate(k, 43, kerb(N, 0.5), y, 'plParking', 0);
  St.bicycle(k, 22.4, kerb(S, 0.66), y, 0.1, 0x2f6a8a, 0.1);
  St.bicycle(k, 23.0, kerb(S, 0.85), y, -0.06, 0xb5402f, 0.08);
  St.bicycle(k, 43.4, kerb(N, 0.7), y, 0.05, 0x3a8a3f, -0.12);
  // Tables outside the cafe, the restaurant and the deli.
  for (const x of [24.0, 26.0]) St.cafeSet(k, x, -5.55, y, r.next() * 0.4, r);
  for (const x of [41.6, 43.9, 46.2, 48.2]) St.cafeSet(k, x, -5.35, y, r.next() * 0.4, r);
  for (const x of [34.2, 36.4]) St.cafeSet(k, x, 4.75, y, r.next() * 0.4, r);
  St.aBoard(k, 20.6, kerb(N, 0.75), y, 0.5, 'abFlour');
  St.aBoard(k, 31.3, kerb(S, 0.7), y, 2.8, 'abPearl');
  St.aBoard(k, 6.2, kerb(N, 0.8), y, 0.3, 'abSwan');
  for (const x of [4.2, 5.8, 7.4, 47.6, 49.2]) St.bollard(k, x, kerb(S, 0.42), y);
  for (const x of [3.6, 49.6]) St.bollard(k, x, kerb(N, 0.42), y);
  St.lampPost(k, 30.4, kerb(N, 0.55), y, 0);
  St.lampPost(k, 13.2, kerb(S, 0.55), y, 0.3);
  // Over the street.
  const bulbs = [0xffd9a0, 0xffd9a0, 0xff8a9a, 0xffd9a0, 0x9ad0ff, 0xffe06a];
  for (const [x, d] of [[10, 1.5], [17.5, -1.2], [25, 1.2], [32.5, -1.4], [40.5, 1.3]] as const) St.festoon(k, [x, 6.4, -6.75], [x + d, 6.1, 5.85], 0.55, bulbs);
  // Barrels outside the Swan, with a pint forgotten on one.
  for (const x of [8.4, 10.6, 13.9]) {
    const p: [number, number][] = [[0.22, 0], [0.27, 0.25], [0.285, 0.45], [0.27, 0.65], [0.22, 0.9], [0, 0.9]];
    k.add('timber', new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 32).translate(x, y, -5.5), 0x7a5230);
    for (const q of [0.08, 0.28, 0.62, 0.82]) k.tube('iron', x, y + q, -5.5, 0.272 - Math.abs(q - 0.45) * 0.08, 0.272 - Math.abs(q - 0.45) * 0.08, 0.04, 0x2a2c2e, 32, true);
    k.tube('timber', x, y + 0.9, -5.5, 0.36, 0.36, 0.035, 0x5a3820, 36);
    for (const a of [0.4, 2.8]) {
      k.tube('glassware', x + Math.cos(a) * 0.2, y + 0.935, -5.5 + Math.sin(a) * 0.2, 0.032, 0.042, 0.15, 0xe9f0f2, 20);
      k.tube('beer', x + Math.cos(a) * 0.2, y + 0.94, -5.5 + Math.sin(a) * 0.2, 0.029, 0.035, 0.08, 0xb5741c, 20);
    }
  }
}
