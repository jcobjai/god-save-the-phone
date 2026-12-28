import { GFX } from '../config';
import { Rng } from '../core/rng';
import { shopType } from '../map/shops';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { dressed } from './pubFront';
import type { ShopSpec } from './shops';
import { windowBox } from './windowBox';

/**
 * GFX-MAP, step 673: the woodwork of a restaurant, a bar or a chicken shop goes with its board. All 866 restaurants, the commonest
 * shop there is, were one brown, whatever stood over them.
 */
interface House { paint: number; /** The line in its panels. */ line: number; /** Which planting (`GFX.windowBox.plantings`) stands under its windows. */ grows?: number }
const HOUSES: Readonly<Record<string, House>> = {
  'THE GILDED FORK': { paint: 0x1c3834, line: 0xd8b050 },
  'SAFFRON STAIRS': { paint: 0x9a5418, line: 0xf4d890, grows: 4 },
  'OLIVE & EMBER': { paint: 0x5a6640, line: 0xe4dcb4, grows: 2 },
  'SMALL PLATES': { paint: 0x93a6a6, line: 0xf4f0e4 },
  'THE LATE TABLE': { paint: 0x2a3a62, line: 0xd8c890 },
  'LA SCALETTA': { paint: 0x8c2824, line: 0xf0dcb0, grows: 0 },
  'THE LOW DOOR': { paint: 0x4a1a30, line: 0xd8a050 },
  'NO SIGN OUTSIDE': { paint: 0x24305e, line: 0x9ac0f0 },
  'AFTER DARK': { paint: 0x46225c, line: 0xf080b0 },
  'FRY SOCIETY': { paint: 0x34343a, line: 0xf4c83a },
  'BATTER & BANTER': { paint: 0x28609a, line: 0xf4ead0 },
};
let byLook: Map<number, House> | null = null;
export function houseOf(s: ShopSpec): House | undefined {
  if (s.modern || !['restaurant', 'bar', 'fryer'].includes(s.goods)) return undefined;
  byLook ??= new Map(Object.entries(HOUSES).map(([n, h]) => [lookOf(`sg:${n}`), h]));
  return byLook.get(lookOf(s.sign));
}
const TRADES = ['restaurant', 'bar', 'chicken', 'takeaway'] as const;
/** The same shop in its own colours, where it was given its trade's. */
export function coloured(s: ShopSpec): ShopSpec {
  const h = houseOf(s);
  return h ? (TRADES.some((t) => shopType(t).frame === s.paint) ? { ...s, paint: h.paint } : s) : dressed(s);
}

/** A line painted round inside a panel x0 to x1 and y0 to y1, its corners cut in. */
export function lined(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, s: ShopSpec): void {
  const h = houseOf(s);
  if (!h || x1 - x0 < 0.12 || y1 - y0 < 0.12) return;
  k.fine(() => {
    const o = new Faces();
    const c = col(h.line, 0.95);
    const [t, i] = [0.006, Math.min(0.035, (x1 - x0) * 0.2)];
    for (const x of [x0, x1 - t]) o.quad(x, y0 + i, x + t, y1 - i, z, c);
    for (const y of [y0, y1 - t]) o.quad(x0 + i, y, x1 - i, y + t, z, c);
    for (const [x, e] of [[x0, 1], [x1, -1]] as const) for (const [y, f] of [[y0, 1], [y1, -1]] as const) {
      o.quad(Math.min(x + e * i, x), y + f * i - t / 2, Math.max(x + e * i, x), y + f * i + t / 2, z, c);
      o.quad(x + e * i - t / 2, Math.min(y + f * i, y), x + e * i + t / 2, Math.max(y + f * i, y), z, c);
    }
    o.put(k, 'paint');
  });
}

/** Under the windows of some, a box of something that flowers, one to each side of the door: `bays` are the glass, `sill` its foot. */
export function planted(k: Kit, bays: readonly (readonly [number, number])[], sill: number, s: ShopSpec): void {
  const h = houseOf(s);
  if (h?.grows === undefined) return;
  const r = new Rng(lookOf(s.sign) ^ Math.round((bays[0]?.[1] ?? 0) * 997));
  const { high, deep, plantings } = GFX.windowBox;
  for (const [a, b] of bays) if (b - a > 0.9) windowBox(k, (a + b) / 2, sill - high - 0.02, 0.13 + deep / 2, Math.min(1.25, b - a - 0.3), r, plantings[h.grows % plantings.length]!);
}
