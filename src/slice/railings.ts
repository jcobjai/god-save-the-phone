import * as THREE from 'three';
import type { NavProp } from '../map/types';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 492: the railings round the squares, gardens and churchyards. The bake has them as flat panels with a picture of
 * slats; near by, each is ironwork: bars with points on two rails, a post with a finial to a panel, a stone kerb underneath.
 */
export const RAIL = { long: 2.4, bars: 17, foot: 0.09, top: 1.06, post: 1.16 } as const;
const IRON = 0x15181a;
const STONE = 0x9a968d;
/** Its own material, made in `props.ts`. */
export const LOW_STONE = 'pr:lowStone';

function post(k: Kit, x: number): void {
  k.box('iron', x, 0, 0, 0.05, RAIL.post, 0.05, IRON);
  k.box('iron', x, RAIL.post, 0, 0.074, 0.018, 0.074, IRON);
  // An urn, or as much of one as is seen from the saddle.
  k.add('iron', new THREE.LatheGeometry([[0.012, 0], [0.034, 0.045], [0.026, 0.085], [0.01, 0.1], [0, 0.15]].map(([r, y]) => new THREE.Vector2(r, y)), 8).translate(x, RAIL.post + 0.018, 0), IRON);
}

/** A panel, along x about its middle; the next one's post closes it. */
export function railPanel(k: Kit): void {
  const [L, R] = [RAIL.long, RAIL];
  k.box(LOW_STONE, 0, 0, 0, L, R.foot, 0.15, STONE);
  for (const y of [0.2, 0.93]) k.box('iron', 0, y, 0, L, 0.012, 0.036, IRON);
  for (let i = 1; i <= R.bars; i++) {
    const x = -L / 2 + (L * i) / (R.bars + 1);
    k.rod('iron', [x, R.foot, 0], [x, R.top, 0], 0.0095, IRON, 5);
    k.add('iron', new THREE.OctahedronGeometry(0.023).scale(1, 2.5, 0.6).translate(x, R.top + 0.045, 0), IRON);
  }
  post(k, -L / 2);
}

export const railEnd = (k: Kit): void => post(k, 0);

/** Where they stand, off the map's own (`cut_` meshes: nothing else is baked as those), with an end post where no panel follows. */
export function railProps(root: THREE.Object3D): NavProp[] {
  const out: NavProp[] = [];
  const begins = new Set<string>();
  const ends: NavProp[] = [];
  const key = (x: number, z: number): string => `${Math.round(x * 10)},${Math.round(z * 10)}`;
  const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] as const;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.name.startsWith('cut_')) return;
    const g = o.geometry as THREE.BufferGeometry;
    const at = g.getAttribute('position');
    const n = g.index?.count ?? at.count;
    for (let t = 0; t < n; t += 3) {
      p.forEach((v, i) => v.fromBufferAttribute(at, g.index ? g.index.getX(t + i) : t + i).applyMatrix4(o.matrixWorld));
      const y = Math.min(p[0].y, p[1].y, p[2].y);
      // The one of the two triangles that stands on its long side.
      const i = p.findIndex((v, q) => v.y - y < 0.1 && p[(q + 1) % 3]!.y - y < 0.1);
      if (i < 0) continue;
      const [a, b] = [p[i]!, p[(i + 1) % 3]!];
      const h = Math.atan2(b.z - a.z, b.x - a.x);
      const round = (v: number): number => Math.round(v * 1000) / 1000;
      out.push({ type: 'rail', x: round((a.x + b.x) / 2), z: round((a.z + b.z) / 2), y: round(y), h, wide: Math.hypot(b.x - a.x, b.z - a.z) / RAIL.long });
      begins.add(key(a.x, a.z));
      ends.push({ type: 'rail_end', x: round(b.x), z: round(b.z), y: round(y), h });
    }
  });
  return [...out, ...ends.filter((e) => !begins.has(key(e.x, e.z)))];
}
