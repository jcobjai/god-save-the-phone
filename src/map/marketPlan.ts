import { GFX } from '../config';
import { facing, fitRect } from './fitRect';
import type { NavData } from './types';

/** The market hall's plan (m): its colonnade's depth, the ranges behind it, a corner pavilion's side, a bay. */
export const COL = 2.6;
export const RANGE = 6.4;
export const PAV = COL + RANGE;
export const BAY = 3.4;

/** Step 204: its shops, in order round it: the name over each, and what it sells. */
export const STALLS = [
  ['PUNCH & JELLY', 'toys'], ['PIAZZA PRESERVES', 'deli'], ['TINY HAT EMPORIUM', 'gifts'], ['FUDGE BY APPOINTMENT', 'sweets'], ['SNOW GLOBES OF NOTE', 'gifts'], ['THE TEA MERCHANT', 'coffee'],
  ['PHONE CASES, AS SEEN', 'screens'], ['MARMALADE ROYAL', 'deli'], ['CANDLES (UNLIT)', 'beauty'], ["BUSKERS' SUPPLY CO", 'guitars'], ['SOUVENIR OF A SOUVENIR', 'gifts'], ['LOST, FOUND & SOLD', 'shelves'],
] as const;

/** Half as wide as its avenue is, and the portico at either end of it. */
export const avenue = (W: number): number => Math.min(7, (W - 2 * PAV) / 6);
export const porticoWide = (W: number): number => avenue(W) * 2 + 2.4;

/** The runs of bays along a side `len` long, from one of its ends: two on an end (`end`), either side of the way in. */
export function baysOf(len: number, W: number, end: boolean): { runs: number[]; half: number; bays: number } {
  const run = len - 2 * PAV;
  const half = end ? run / 2 - porticoWide(W) / 2 - 0.4 : run;
  return { runs: end ? [PAV, len - PAV - half] : [PAV], half, bays: Math.max(1, Math.round(half / BAY)) };
}

export interface MarketLamp {
  x: number;
  z: number;
  y: number;
}

/**
 * GFX-MAP, step 331: where its lamps hang, about its middle, the long way along x: down the avenue, and in every other bay
 * of the colonnade. Drawn by `market` in `src/slice/landmarks.ts`; their light is put in by `porticoLights.ts`.
 */
export function marketLamps(L: number, W: number): { hall: MarketLamp[]; walk: MarketLamp[]; side: MarketLamp[] } {
  const M = GFX.market;
  const hx = L / 2 - PAV;
  const n = Math.round((hx * 2) / M.every);
  const hall = Array.from({ length: n }, (_, i) => ({ x: -hx + (hx * (2 * i + 1)) / n, z: 0, y: M.lamps.hall.y }));
  // Step 533: and down the middle of the hall on either side, by every other bay.
  const side = [-1, 1].flatMap((s) => hall.filter((_, i) => i % 2 === (s > 0 ? 1 : 0) || i === 0 || i === n - 1).map((l) => ({ ...l, z: (s * (avenue(W) + W / 2 - PAV)) / 2 })));
  const walk: MarketLamp[] = [];
  for (const [len, end] of [[W, true], [L, false]] as const) {
    const { runs, half, bays } = baysOf(len, W, end);
    for (const from of runs)
      for (let i = 0; i < bays; i += 2) {
        const [a, out] = [from + ((i + (bays % 2 ? 0.5 : 1)) * half) / bays - len / 2, (end ? L : W) / 2 - COL / 2 - 0.35];
        for (const s of [-1, 1]) walk.push(end ? { x: s * out, z: -s * a, y: M.lamps.walk.y } : { x: -s * a, z: s * out, y: M.lamps.walk.y });
      }
  }
  return { hall, walk, side };
}

/** Where it stands, its -x towards the church; null on a map that has none. */
export function marketRect(nav: Pick<NavData, 'landmarks'>): ReturnType<typeof fitRect> | null {
  const [church, market] = ['church', 'market'].map((id) => nav.landmarks?.find((l) => l.id === id));
  return market?.ring ? facing(fitRect(market.ring), church ? [church.x, church.z] : undefined) : null;
}

/** Step 526: what is under glass: the ground there stays dry (`src/render/shelter.ts`). */
export function glassRoofs(nav: Pick<NavData, 'landmarks'>): number[][] {
  const r = marketRect(nav);
  return r ? [[[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([a, b]) => {
    const [x, z] = [(a! * r.L) / 2, (b! * r.W) / 2];
    return [r.c[0] + r.u[0] * x - r.u[1] * z, r.c[1] + r.u[1] * x + r.u[0] * z];
  })] : [];
}
