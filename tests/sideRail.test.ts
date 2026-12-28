import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';
import { clothesShop } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 623: the side walls of a clothes shop, the first thing one sees riding past, had nothing on them but one long glass.
const STOCK = [0x3a4658, 0x8a3f3a, 0xc0aa7a];
const against = (depth: number, side: 0 | 1, open?: readonly [boolean, boolean]): number => {
  const q = { ...room(8, depth), ...(open ? { open } : {}) };
  // (In front of what hangs along the back.)
  return made((k, r) => clothesShop(k, r, STOCK), q).parts.filter(({ b }) => b.min.z > -depth + 0.62 && b.max.y > 1 && b.max.y - b.min.y > 0.3 && (side ? b.min.x > q.x1 - 0.55 : b.max.x < q.x0 + 0.55)).length;
};
describe('the side walls of a clothes shop', () => {
  it('have clothes on a rail, both of them', () => {
    for (const side of [0, 1] as const) expect(against(4.2, side)).toBeGreaterThan(14);
  });
  it('but none where there is no wall', () => {
    expect(against(4.2, 0, [true, false])).toBeLessThan(3);
  });
  it('and nothing goes through a wall or stands in the door', () => {
    for (const q of sizes) expect(misplaced((k, r) => clothesShop(k, r, STOCK), q)).toEqual([]);
  });
});
// Step 625: a tailor's, a shoe shop's and a sports shop's side walls had two pictures of flowers.
describe('the side walls of a tailor, a shoe shop and a sports shop', () => {
  const on = (type: 'tailor' | 'shoes', name: string, side: 0 | 1): THREE.Box3[] => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: `sg:${name}`, goods: type, door: 0.5, lights: 4, riser: 0.35, depth: 4 }, new Rng(7));
    return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => (m === 'shop' ? l : []).map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)))
      .filter((b) => b.min.z > -3.4 && b.max.z < -0.9 && (side ? b.min.x > 8 - 0.34 - 0.6 : b.max.x < 0.34 + 0.6));
  };
  it('have suits on a rail, boxes of shoes, or shirts', () => {
    for (const side of [0, 1] as const) {
      expect(on('tailor', 'INSEAM & SON', side).filter((b) => b.max.y - b.min.y > 0.6).length, 'suits').toBeGreaterThan(8);
      expect(on('shoes', 'HEEL & TOE', side).filter((b) => b.max.y < 1 && Math.abs(b.max.y - b.min.y - 0.152) < 0.01).length, 'boxes').toBeGreaterThan(14);
      expect(on('shoes', 'FLEET SPORT', side).filter((b) => b.min.y > 1 && b.max.y - b.min.y > 0.55).length, 'shirts').toBeGreaterThan(3);
    }
  });
});
