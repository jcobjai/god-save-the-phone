import { OUTFITS, SHOPS, VEHICLES, type VehicleId } from '../config';
import { CUT_LIST } from '../map/cuts';

/** First-ride lessons (FB-1211-7); taught by `src/ui/lessons.ts`. */
export type LessonId = 'snatch' | 'double' | 'bank' | 'escape' | 'throw' | 'stunt' | 'item';
export const LESSON_IDS: readonly LessonId[] = ['snatch', 'double', 'bank', 'escape', 'throw', 'stunt', 'item'];

/** What carries over between runs. Plain data; the UI layer stores it. */
export interface Profile {
  /** Banked cash. Only a hospital visit touches it (a small fine). */
  cash: number;
  vehicle: VehicleId;
  owned: VehicleId[];
  battery: boolean;
  tyres: boolean;
  vapes: number;
  /** Names of the cut-throughs found so far. */
  cuts: string[];
  /** Ids of the outfits bought at the clothes shop, and the one being worn (null: just the hood). */
  outfits: string[];
  outfit: string | null;
  /** First-ride lessons already done (FB-1211-7, `src/ui/lessons.ts`). */
  lessons: string[];
}

export function newProfile(): Profile {
  return { cash: 0, vehicle: 'bicycle', owned: ['bicycle'], battery: false, tyres: false, vapes: 0, cuts: [], outfits: [], outfit: null, lessons: [] };
}

/** Saved data, with anything missing or nonsensical put right. */
export function repairProfile(p: Partial<Profile>): Profile {
  const n = newProfile();
  const known = (v: unknown): v is VehicleId => typeof v === 'string' && v in VEHICLES;
  const count = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const owned = [...new Set<VehicleId>(['bicycle', ...(Array.isArray(p.owned) ? p.owned.filter(known) : [])])];
  const outfits = Array.isArray(p.outfits) ? [...new Set(p.outfits.filter((o): o is string => typeof o === 'string' && OUTFITS.list.some((q) => q.id === o)))] : [];
  return {
    cash: count(p.cash),
    vehicle: known(p.vehicle) && owned.includes(p.vehicle) ? p.vehicle : n.vehicle,
    owned,
    battery: p.battery === true,
    tyres: p.tyres === true,
    vapes: Math.min(SHOPS.vape.slots, count(p.vapes)),
    cuts: Array.isArray(p.cuts) ? [...new Set(p.cuts.filter((c): c is string => typeof c === 'string' && CUT_LIST.some((q) => q.name === c)))] : [],
    outfits,
    outfit: typeof p.outfit === 'string' && outfits.includes(p.outfit) ? p.outfit : null,
    lessons: Array.isArray(p.lessons) ? [...new Set(p.lessons.filter((l): l is string => typeof l === 'string' && (LESSON_IDS as readonly string[]).includes(l)))] : [],
  };
}
