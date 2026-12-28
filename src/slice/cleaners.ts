import * as THREE from 'three';
import { CLEANERS } from '../config';
import { tableProps } from '../map/tables';
import type { CollisionWall, NavData, NavProp } from '../map/types';
import type { Outfit } from '../render/Figures';
import { pedOutfit } from '../render/wardrobe';
import type { Standing } from './kit';

export { wiping } from './wiping';

/** GFX-MAP, step 387: where the window cleaners are: before shops that put nothing out, where a table would have had the room. `nav`: with the tables in it. */
export function cleanerSpots(nav: NavData, walls: readonly CollisionWall[]): NavProp[] {
  const C = CLEANERS;
  const types = Object.fromEntries(C.types.map((t) => [t, 'cleaner']));
  const out: NavProp[] = [];
  for (const p of tableProps(nav, walls, { types, share: C.share, kinds: { cleaner: C.kind }, two: Infinity, salt: 61 }))
    if (out.every((q) => Math.hypot(q.x - p.x, q.z - p.z) >= C.apart)) out.push(p);
  return out;
}

const SHIRTS = [0x2c4a6e, 0x3d4a3a, 0x5a3a34] as const;
/** For `Keepers`: they face -z of their own place, and the spot looks at the street. */
export const cleanersAt = (spots: readonly NavProp[], kerb: number): Standing[] =>
  spots.map((p, i) => ({ at: new THREE.Matrix4().makeRotationY(Math.PI - (p.h ?? 0)).setPosition(p.x, p.y ?? kerb, p.z).toArray(), shirt: SHIRTS[i % SHIRTS.length]!, apron: 1, sit: false, out: true, has: 'blade' }));

/** Dressed for it, from the same wardrobe as everybody. */
export function cleanerwear(i: number): Outfit {
  let left = i;
  for (let look = 0; ; look++) {
    const o = pedOutfit((look * 7919 + 387) % 65536);
    if (['cap', 'beanie', 'flatcap'].includes(o.hair) && o.torso === 'jacket' && left-- === 0) return { ...o, pack: null, extra: 'none' };
  }
}
