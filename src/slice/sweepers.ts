import * as THREE from 'three';
import { SWEEPERS } from '../config';
import { Clear, chance, wallsOf } from '../map/backStreets';
import { Spots } from '../map/cells';
import { edgeDepth } from '../map/edge';
import type { CollisionWall, NavData, NavProp } from '../map/types';
import type { Outfit } from '../render/Figures';
import { workwear } from './crew';
import type { Standing } from './kit';

export { sweeping } from './sweeping';

/** GFX-MAP, step 390: where the street is being swept: on the pavement just in from the kerb, the barrow behind, where nobody walks and nothing stands. `nav`: with everything put out in it. */
export function sweeperSpots(nav: NavData, wallList: readonly CollisionWall[]): NavProp[] {
  const S = SWEEPERS;
  const walls = wallsOf(wallList);
  const out: NavProp[] = [];
  const lines = new Clear();
  for (const e of nav.roads.edges) lines.add(e.points, e.width / 2 + 0.32);
  for (const e of nav.pavements.edges) lines.add(e.points, S.walk);
  const props = new Spots(S.clear + 0.01, nav.props);
  const free = (x: number, z: number): boolean =>
    walls.gap(x, z, S.wall + 1) > S.wall + 0.01 &&
    !props.near(x, z) &&
    !lines.hit(x, z);
  for (const e of nav.roads.edges) {
    if (e.alley || e.kerbs) continue;
    for (let i = 0; i + 1 < e.points.length; i++) {
      const [a, b] = [e.points[i]!, e.points[i + 1]!];
      const len = Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!);
      if (len < S.least || chance(a[0]!, a[1]!, 81) > S.share) continue;
      const [ux, uz] = [(b[0]! - a[0]!) / len, (b[1]! - a[1]!) / len];
      // On the side the gutter is on their left.
      const s = chance(a[0]!, a[1]!, 82) < 0.5 ? 1 : -1;
      const [fx, fz] = [ux * s, uz * s];
      const off = e.width / 2 + S.off;
      for (const k of [0.5, 0.35, 0.65, 0.25, 0.75]) {
        const x = Math.round((a[0]! + ux * len * k - fz * off) * 100) / 100;
        const z = Math.round((a[1]! + uz * len * k + fx * off) * 100) / 100;
        if (edgeDepth(nav.bounds, x, z) <= S.edge || out.some((q) => Math.hypot(q.x - x, q.z - z) < S.apart)) continue;
        if (!free(x, z) || !free(x - fx * S.barrow, z - fz * S.barrow)) continue;
        out.push({ type: 'sweeper', x, z, h: Math.atan2(fx, -fz) });
        break;
      }
    }
  }
  return out;
}

export const sweepersAt = (spots: readonly NavProp[], kerb: number): Standing[] =>
  spots.map((p) => ({ at: new THREE.Matrix4().makeRotationY(-p.h!).setPosition(p.x, p.y ?? kerb, p.z).toArray(), shirt: 0xe8641c, apron: 1, sit: false, out: true, has: 'broom' }));

/** As the builders, without the hard hat. */
export const sweeperwear = (i: number): Outfit => ({ ...workwear(i + 3), hair: i % 2 ? 'beanie' : 'cap' });
