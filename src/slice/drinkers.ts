import * as THREE from 'three';
import { DRINKERS } from '../config';
import { Clear, chance, wallsOf } from '../map/backStreets';
import { Spots } from '../map/cells';
import type { CollisionWall, NavData } from '../map/types';
import type { Outfit } from '../render/Figures';
import { pedOutfit } from '../render/wardrobe';
import { poured } from './keepers';
import type { Standing } from './kit';

const TOPS = [0x2f3b52, 0x6b2f38, 0x3f4a3c, 0xc9c2b2, 0x7a6a52, 0x31343a, 0x8a4a2c, 0x50607a] as const;

/**
 * GFX-MAP, step 391: who stands outside the pubs of an evening: rings of three or four with a glass each, along the front from
 * the barrels, where there is pavement to spare. `nav`: with the barrels in it. For `Keepers`, a ring at a time.
 */
export function drinkersAt(nav: NavData, wallList: readonly CollisionWall[]): Standing[][] {
  const D = DRINKERS;
  const walls = wallsOf(wallList);
  const lines = new Clear();
  for (const e of nav.roads.edges) lines.add(e.points, e.width / 2 + 0.32);
  for (const e of nav.pavements.edges) lines.add(e.points, D.walk);
  const props = new Spots(0.65, nav.props);
  const taken: [number, number][] = [];
  const free = ([x, z]: [number, number]): boolean =>
    walls.gap(x, z, 1) > 0.4 &&
    !props.near(x, z) &&
    !taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < 0.75) &&
    !lines.hit(x, z);
  const out: Standing[][] = [];
  for (const p of nav.props) {
    if (p.type !== 'barrel') continue;
    const h = p.h ?? 0;
    const [nx, nz] = [Math.sin(h), -Math.cos(h)];
    let left: number = D.rings;
    for (const along of D.along) {
      if (!left) break;
      for (const off of D.off) {
        const [cx, cz] = [p.x + nz * -along + nx * off, p.z + nx * along + nz * off];
        // (Not through a wall from the pub: round a corner is another street.)
        if (walls.cut([p.x, p.z], [cx, cz])) continue;
        const turn = chance(cx, cz, 91) * Math.PI * 2;
        const ring = [4, 3].map((n) =>
          Array.from({ length: n }, (_, i): [number, number, number] => {
            const a = turn + ((i + (chance(cx, cz, 92 + i) - 0.5) * 0.35) / n) * Math.PI * 2;
            const r = D.ring[n - 3]!;
            return [cx + Math.sin(a) * r, cz - Math.cos(a) * r, a + Math.PI];
          }),
        ).find((l) => l.every(([x, z]) => free([x, z])));
        if (!ring) continue;
        out.push(ring.map(([x, z, a], i) => ({ at: new THREE.Matrix4().makeRotationY(-a).setPosition(x, nav.kerbHeight, z).toArray(), shirt: TOPS[Math.floor(chance(x, z, 96) * TOPS.length + i) % TOPS.length]!, apron: 0, sit: false, out: true, has: 'pint' })));
        for (const [x, z] of ring) taken.push([x, z]);
        left--;
        break;
      }
    }
  }
  return out;
}

/** As they came from work. */
export function drinkerwear(i: number): Outfit {
  let left = i;
  for (let look = 0; ; look++) {
    const o = pedOutfit((look * 7919 + 391) % 65536);
    if (DRINKERS.wear.includes(o.recipe ?? '') && poured(o, 'pint') === 'pint' && !['hardhat', 'cyclehelmet', 'sunhat'].includes(o.hair) && left-- === 0) return { ...o, pack: null, extra: 'none' };
  }
}
