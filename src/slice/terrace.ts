import * as THREE from 'three';
import { TABLES } from '../config';
import { chance } from '../map/backStreets';
import { CHAIRS } from '../map/tables';
import type { NavProp } from '../map/types';
import type { Standing } from './kit';
import { SHIRTS } from './trades';

/** GFX-MAP, step 112: who is at the tables outside (`src/map/tables.ts`): on the chairs, or either side of a barrel. For `Keepers`, like those in the shops. */
export function terrace(props: readonly NavProp[], kerb: number): Standing[] {
  const out: Standing[] = [];
  for (const p of props) {
    if (p.type !== 'table' && p.type !== 'barrel') continue;
    const roll = chance(p.x, p.z, 21);
    const n = roll < TABLES.taken[0]! ? 0 : roll < TABLES.taken[0]! + TABLES.taken[1]! ? 1 : 2;
    const first = chance(p.x, p.z, 22) < 0.5 ? 0 : 1;
    const h = p.h ?? 0;
    for (let i = 0; i < n; i++) {
      const [side, turn] = CHAIRS[(first + i) % 2]!;
      const along = side * (p.type === 'table' ? 0.56 : TABLES.stand);
      const m = new THREE.Matrix4().makeRotationY(turn - h).setPosition(p.x + Math.cos(h) * along, p.y ?? kerb, p.z + Math.sin(h) * along);
      out.push({ at: m.toArray(), shirt: SHIRTS[Math.floor(chance(p.x, p.z, 23 + i) * SHIRTS.length) % SHIRTS.length]!, apron: 0, sit: p.type === 'table', out: true, ...(p.day ? { day: true } : {}), ...(p.type === 'table' ? { has: 'cup' as const } : { has: 'pint' as const, wary: true }) });
    }
  }
  return out;
}

/** GFX-MAP, step 207: who is on the benches of the map, looking the way the bench does. */
export function benches(props: readonly NavProp[], kerb: number): Standing[] {
  const B = TABLES.bench;
  const out: Standing[] = [];
  const all = props.filter((p) => p.type === 'bench');
  for (const p of all) {
    // Nobody where the map does not say which way it looks, or has another half on top of it.
    if (p.h === undefined || all.some((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < B.clear)) continue;
    const roll = chance(p.x, p.z, 31);
    const n = roll < B.taken[0]! ? 0 : roll < B.taken[0]! + B.taken[1]! ? 1 : 2;
    const first = chance(p.x, p.z, 32) < 0.5 ? 1 : -1;
    const h = p.h;
    for (let i = 0; i < n; i++) {
      const along = (i ? -first : first) * B.along;
      // Two of them are turned a little to each other.
      const m = new THREE.Matrix4().makeRotationY((n === 2 ? Math.sign(along) * 0.2 : 0) - h);
      m.setPosition(p.x + Math.cos(h) * along - Math.sin(h) * B.back, p.y ?? kerb, p.z + Math.sin(h) * along + Math.cos(h) * B.back);
      const cup = chance(p.x, p.z, 35 + i) < B.cup;
      out.push({ at: m.toArray(), shirt: SHIRTS[Math.floor(chance(p.x, p.z, 33 + i) * SHIRTS.length) % SHIRTS.length]!, apron: 0, sit: true, out: true, ...(cup ? { has: 'cup' as const } : { lap: true }) });
    }
  }
  return out;
}
