import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 399: what hangs framed on the walls inside: the theatres' own bills and eight pictures, on one sheet that is lit
 * as the room is (`prints`; painted by `paintPrints.ts`). Places on it in px, from the top left.
 */
export interface Place {
  x: number;
  y: number;
  w: number;
  h: number;
}
export const SHEET = { w: 2048, h: 4090 } as const;
type Kind = 'bill' | 'tall' | 'wide' | 'slate' | 'dishes' | 'bowls' | 'towel' | 'gig' | 'sleeve' | 'flash' | 'cover' | 'old' | 'chalk' | 'glass' | 'long' | 'times' | 'fare' | 'packet' | 'tin' | 'label' | 'remedy' | 'bargain' | 'bean' | 'cakebox' | 'present';
const board = (row: number): Place[] => Array.from({ length: 4 }, (_, i) => ({ x: i * 384, y: 1296 + row * 192, w: 384, h: 192 }));
export const PICTURES: { readonly [K in Kind]: readonly Place[] } = {
  bill: Array.from({ length: 6 }, (_, i) => ({ x: i * 170, y: 0, w: 170, h: 400 })),
  tall: Array.from({ length: 4 }, (_, i) => ({ x: i * 384, y: 400, w: 384, h: 512 })),
  wide: Array.from({ length: 3 }, (_, i): Place => ({ x: i * 512, y: 912, w: 512, h: 384 })).concat({ x: 1024, y: 8, w: 512, h: 384 }),
  // Step 401: what there is to eat, over a counter: in chalk, lit from behind, and for the steamers and the noodles.
  slate: board(0),
  dishes: board(1),
  bowls: board(2),
  // Step 402: tea towels.
  towel: Array.from({ length: 6 }, (_, i) => ({ x: i * 256, y: 1872, w: 256, h: 300 })),
  // Step 403: a bar's posters, the sleeves of records, and what a tattooist can do.
  gig: Array.from({ length: 6 }, (_, i) => ({ x: i * 256, y: 2172, w: 256, h: 352 })),
  sleeve: Array.from({ length: 24 }, (_, i) => ({ x: (i % 12) * 128, y: 2524 + Math.floor(i / 12) * 128, w: 128, h: 128 })),
  flash: Array.from({ length: 12 }, (_, i) => ({ x: i * 128, y: 2780, w: 128, h: 170 })),
  // Step 404: books by their covers; and a pub's walls: what was always there, and what there is today.
  cover: Array.from({ length: 12 }, (_, i) => ({ x: i * 128, y: 2950, w: 128, h: 192 })),
  old: Array.from({ length: 5 }, (_, i) => ({ x: i * 192, y: 3142, w: 192, h: 240 })),
  chalk: Array.from({ length: 3 }, (_, i) => ({ x: 960 + i * 192, y: 3142, w: 192, h: 288 })),
  // Step 406: what is in the looking glasses: the room, and its window from inside. Broad ones and long ones.
  glass: Array.from({ length: 3 }, (_, i) => ({ x: i * 384, y: 3430, w: 384, h: 288 })),
  long: Array.from({ length: 2 }, (_, i) => ({ x: 1152 + i * 176, y: 3430, w: 176, h: 480 })),
  // Step 407: over the box office: what is on, and when.
  times: [{ x: 0, y: 3718, w: 1152, h: 192 }],
  // Step 450: bills of fare (`fare.ts`).
  fare: Array.from({ length: 7 }, (_, i) => ({ x: i * 128, y: 3912, w: 128, h: 176 })),
  // Step 544: down the right-hand side, what corner shops sell (`packets.ts`). Step 545: a chemist's and a cheap shop's under it. Step 546: a café's, a baker's and a gift shop's; and that side is full but for 26 px.
  packet: Array.from({ length: 32 }, (_, i) => ({ x: 1536 + (i % 4) * 128, y: Math.floor(i / 4) * 176, w: 128, h: 176 })),
  tin: Array.from({ length: 16 }, (_, i) => ({ x: 1536 + (i % 4) * 128, y: 1408 + Math.floor(i / 4) * 96, w: 128, h: 96 })),
  label: Array.from({ length: 16 }, (_, i) => ({ x: 1536 + (i % 8) * 64, y: 1792 + Math.floor(i / 8) * 80, w: 64, h: 80 })),
  remedy: Array.from({ length: 16 }, (_, i) => ({ x: 1536 + (i % 4) * 128, y: 1952 + Math.floor(i / 4) * 176, w: 128, h: 176 })),
  bargain: Array.from({ length: 16 }, (_, i) => ({ x: 1536 + (i % 4) * 128, y: 2656 + Math.floor(i / 4) * 176, w: 128, h: 176 })),
  bean: Array.from({ length: 8 }, (_, i) => ({ x: 1536 + (i % 4) * 128, y: 3360 + Math.floor(i / 4) * 176, w: 128, h: 176 })),
  cakebox: Array.from({ length: 4 }, (_, i) => ({ x: 1536 + i * 128, y: 3712, w: 128, h: 176 })),
  present: Array.from({ length: 4 }, (_, i) => ({ x: 1536 + i * 128, y: 3888, w: 128, h: 176 })),
};

/** The `i`th of a kind, `w` by `h` about (x, y), facing +z turned by `yaw`; as much of it as fits the frame. `tone`: how light it is there; `mat`: `posted` out of doors. */
export function print(k: Kit, kind: Kind, i: number, x: number, y: number, z: number, w: number, h: number, yaw = 0, tone = 1, mat = 'prints'): void {
  const l = PICTURES[kind];
  const p = l[((i % l.length) + l.length) % l.length]!;
  // (A little in from its edges, so that no neighbour shows from afar.)
  const [pw, ph] = [p.w - 8, p.h - 8];
  const s = Math.min(pw / w, ph / h);
  const [cx, cy, hw, hh] = [p.x + p.w / 2, p.y + p.h / 2, (w * s) / 2, (h * s) / 2];
  const [u0, u1, v0, v1] = [(cx - hw) / SHEET.w, (cx + hw) / SHEET.w, 1 - (cy + hh) / SHEET.h, 1 - (cy - hh) / SHEET.h];
  const g = Math.round(Math.min(1, tone) * 255);
  k.move(x, y, z, () => k.poly(mat, [[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]], (g << 16) | (g << 8) | g, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]), yaw);
}

/** Which picture for the `n`th place in a shop, none twice running. */
export const pictureAt = (look: number, n: number): number => Math.floor(hash01(look, 399) * 4) + n;

/** A round one of radius `r` about (x, y), facing +z. */
export function printRound(k: Kit, kind: Kind, i: number, x: number, y: number, z: number, r: number, tone = 1): void {
  const p = PICTURES[kind][i % PICTURES[kind].length]!;
  const g = Math.round(Math.min(1, tone) * 255);
  const [at, uv]: [[number, number, number][], [number, number][]] = [[], []];
  for (let q = 0; q < 24; q++) {
    const [c, s] = [Math.cos((q * Math.PI) / 12), Math.sin((q * Math.PI) / 12)];
    at.push([x + c * r, y + s * r, z]);
    uv.push([(p.x + p.w / 2 + (c * (p.h - 8)) / 2) / SHEET.w, 1 - (p.y + p.h / 2 - (s * (p.h - 8)) / 2) / SHEET.h]);
  }
  k.poly('prints', at, (g << 16) | (g << 8) | g, uv);
}
