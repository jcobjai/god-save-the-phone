/**
 * GFX-MAP, step 376: the cloths of the shops' awnings. A map's shop says which it has from 1 (`NavShop`, 0 for none); the
 * bake paints it so from afar and `src/slice/shops.ts` makes it so close to. The first `STRIPED` are striped and have a
 * tile each (`awning_n`); the rest are of one colour, a strip of the first tile's pale stripe under a tint, with `edge`
 * for the tape along the hem. Add at the end only, or bake again.
 */
export interface Canvas {
  cloth: number;
  /** The other stripe, or the tape along the hem. */
  edge: number;
}
export const STRIPED = 3;
export const CANVASES: readonly Canvas[] = [
  { cloth: 0x6a1c22, edge: 0xefe6d2 },
  { cloth: 0x1f5a3a, edge: 0xf2ecdc },
  { cloth: 0x1d2b4f, edge: 0xf0ebdf },
  { cloth: 0x222224, edge: 0xcfc4a4 },
  { cloth: 0x1f4532, edge: 0xe6dcc0 },
  { cloth: 0x5e1a24, edge: 0xe2cfa0 },
  { cloth: 0x1d2b4f, edge: 0xe8e2d2 },
  { cloth: 0xc9bfa6, edge: 0x3a3a38 },
  { cloth: 0xb98a2c, edge: 0x2a2420 },
  { cloth: 0xa04a26, edge: 0xf0e2c4 },
  { cloth: 0x2a5e60, edge: 0xeee6d2 },
  { cloth: 0xb08a86, edge: 0x5a2a2e },
  { cloth: 0x4a3270, edge: 0xe8dcc0 },
];

/** How much of the shops have stripes. */
const STRIPES = 0.32;
/** The pale stripe of the tile. */
export const PALE = 0xcfc7b2;

const rgb = (c: number): [number, number, number] => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
function roll(name: string): number {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

/** The two great stores, on a third of all the awnings between them, have one each of their own (from 1). */
const OWN: Readonly<Record<string, number>> = { 'WEST END HOUSE': 6, 'HART & CROWN': 8 };

/** The awning of the shop called `name`, whose board is `board`: the cloth nearest to it, striped for some. */
export function canvasOf(name: string, board: number): number {
  if (OWN[name]) return OWN[name]!;
  const [from, to] = roll(name) < STRIPES ? [0, STRIPED] : [STRIPED, CANVASES.length];
  const [r, g, b] = rgb(board);
  let best = from;
  let least = Infinity;
  for (let i = from; i < to; i++) {
    const [x, y, z] = rgb(CANVASES[i]!.cloth);
    const d = 2 * (r - x) ** 2 + 4 * (g - y) ** 2 + 3 * (b - z) ** 2;
    if (d < least) [best, least] = [i, d];
  }
  return best + 1;
}

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** The vertex colour that makes the tile's pale stripe this colour. */
export function dyed(cloth: number): [number, number, number] {
  const to = rgb(cloth);
  const pale = rgb(PALE);
  return [0, 1, 2].map((i) => Math.min(1, linear(to[i]! / 255) / linear(pale[i]! / 255))) as [number, number, number];
}
