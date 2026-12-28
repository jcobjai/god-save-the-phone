import type { XZ } from './types';
import data from './cutData.json';


/** Somewhere to stand a sign, and the bearing it points along. */
export interface CutSign {
  x: number;
  z: number;
  h: number;
}

/** A signposted way that patrol vehicles do not have (planned by scripts/plan-cuts.ts). */
export interface Cut {
  name: string;
  /** Through and out of the other end, a dead end to hide in, or a shop arcade. */
  kind: 'through' | 'mews' | 'arcade';
  /** The line to ride. A mews starts at its mouth. */
  path: XZ[];
  /** Arcades: the venue ids of the two doors. */
  doors?: number[];
  /** `out`: no room to point in over the pavement, so the board hangs out over the street with its tip at the post. */
  signs: (CutSign & { out?: boolean })[];
  paint: (CutSign & { y: number })[];
}

export const CUT_LIST = data as unknown as readonly Cut[];
