import * as THREE from 'three';
import { BROWSERS } from '../config';
import { chance } from '../map/backStreets';
import { tableProps } from '../map/tables';
import type { CollisionWall, NavData, NavProp } from '../map/types';
import type { Outfit } from '../render/Figures';
import { pedOutfit } from '../render/wardrobe';
import type { Standing } from './kit';
import { SHIRTS } from './trades';

/** GFX-MAP, step 392: who has stopped to look in at a window, alone or in twos, where a table would have had the room. `nav`: with everything put out in it; `taken`: the window cleaners' places. */
export function browsersAt(nav: NavData, walls: readonly CollisionWall[], taken: readonly NavProp[]): { spot: NavProp; people: Standing[] }[] {
  const B = BROWSERS;
  const types = Object.fromEntries(B.types.map((t) => [t, 'look']));
  return tableProps({ ...nav, props: [...nav.props, ...taken] }, walls, { types, share: B.share, kinds: { look: B.kind }, two: Infinity, salt: 101, spread: B.apart }).map((spot) => {
    const h = spot.h ?? 0;
    const two = chance(spot.x, spot.z, 103) < B.two;
    return {
      spot,
      people: (two ? [-1, 1] : [0]).map((s) => ({
        // In twos, turned a little to each other; alone, a little to one side.
        at: new THREE.Matrix4().makeRotationY(Math.PI - h - (two ? s * 0.26 : (chance(spot.x, spot.z, 104) - 0.5) * 0.7)).setPosition(spot.x + Math.cos(h) * s * 0.36, spot.y ?? nav.kerbHeight, spot.z + Math.sin(h) * s * 0.36).toArray(),
        shirt: SHIRTS[Math.floor(chance(spot.x, spot.z, 105 + s) * SHIRTS.length) % SHIRTS.length]!, apron: 0, sit: false, out: true,
      })),
    };
  });
}

/** Anybody, with their bags, but not at work; no two dressed from the same recipe while there are others (the same few are at every window). */
export function browserwear(i: number): Outfit {
  const had = new Set<string | undefined>();
  for (let look = 0; ; look++) {
    const o = pedOutfit((look * 7919 + 392) % 65536);
    if (had.has(o.recipe) || ['hardhat', 'cyclehelmet', 'helmet'].includes(o.hair) || o.torsoTile === 'fig_hivis') continue;
    had.add(o.recipe);
    if (had.size > i) return o;
  }
}
