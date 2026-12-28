import { GROUND, KERB, paintedBays, storeysOver } from '../map/frontGrid';

/**
 * GFX-MAP, step 241: what a street front looks like from where it is not rebuilt (beyond about 105 m) if the bake left it
 * blank. Where a wall was in several parts, or half behind a neighbour, or had no shop, the bake drew a plain sheet, and its
 * windows and its door came all at once as one rode up to it. Two triangles a storey block, laid just over the old wall and
 * taken away with it.
 */

/** How far before the old wall they lie (m). */
export const PROUD = 0.06;
/** What is over the top windows (m; as in `front.ts`). */
const TOP = 0.85;

export interface Seen {
  h: number;
  length: number;
  /** A wall with no street before it: it has no door when it is rebuilt either. */
  side: boolean;
  family: string;
  /** Pieces of the old wall over the shop and at the pavement, and how many of them are blank. */
  upper: { all: number; blank: number };
  lower: { all: number; blank: number };
}

/** One sheet: from, to over the kerb (m), its picture and how many times that goes across and up. */
export interface Sheet {
  y0: number;
  y1: number;
  tile: string;
  u: number;
  v: number;
}

export function farFace(f: Seen): Sheet[] {
  const out: Sheet[] = [];
  if (f.length < 2) return out;
  const tall = f.h - KERB;
  // As many as it has close to; a picture has two of each.
  const storeys = tall < 7.65 ? 0 : storeysOver(f.family, f.h);
  const bays = paintedBays(f.family, f.length);
  if (storeys >= 1 && f.upper.all && f.upper.blank === f.upper.all) out.push({ y0: GROUND, y1: tall - TOP, tile: `${f.family}_a`, u: bays / 2, v: storeys / 2 });
  if (storeys >= 1 && !f.side && f.lower.all && f.lower.blank === f.lower.all) out.push({ y0: 0, y1: GROUND, tile: `${f.family}_ground`, u: Math.max(1, Math.round(f.length / 2.7)) / 2, v: 1 });
  return out;
}
