import { OUTFITS } from '../config';
import type { Profile } from './profile';
import type { Purchase } from './shop';

type Outfit = (typeof OUTFITS.list)[number];

export function outfitById(id: string): Outfit | undefined {
  return OUTFITS.list.find((o) => o.id === id);
}

/** The colour of what is being worn over the balaclava, or null for the plain hood. */
export function outfitColour(p: Pick<Profile, 'outfit'>): number | null {
  return p.outfit === null ? null : (outfitById(p.outfit)?.colour ?? null);
}

/** Buy an outfit and put it on. Banked cash only. */
export function buyOutfit(p: Profile, id: string): Purchase {
  const o = outfitById(id);
  if (!o || p.outfits.includes(id)) return 'owned';
  if (p.cash < o.price) return 'poor';
  p.cash -= o.price;
  p.outfits.push(id);
  p.outfit = id;
  return 'ok';
}

/** Put on one you own. Free. False if it is not yours. */
export function wearOutfit(p: Profile, id: string): boolean {
  if (!p.outfits.includes(id)) return false;
  p.outfit = id;
  return true;
}
