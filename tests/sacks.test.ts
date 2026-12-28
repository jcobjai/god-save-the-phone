import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { CAFE_WALLS, cafeWall } from '../src/slice/cafeWall';
import { Faces } from '../src/slice/faces';
import { coolingPan, sack, sackPlaces } from '../src/slice/sacks';
import { made, room } from './lib/rooms';

// GFX-MAP, step 712: a coffee roaster's sacks were two balls one on the other, and its tins had nothing on them.
it('has sacks that stand on the floor, wider at the middle than the mouth, full to the brim', () => {
  for (const n of [0, 1, 2]) {
    const { parts, tris } = made((k) => { const o = new Faces(); sack(o, 0, 0, 0, 0.2, 0.6, n); o.put(k); }, room(5, 3));
    const { b } = parts[0]!;
    expect(b.min.y).toBeCloseTo(0, 5);
    expect(b.max.y).toBeGreaterThan(0.6);
    expect(b.max.y).toBeLessThan(0.7);
    expect(Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z)).toBeLessThan(0.225);
    expect(tris).toBeLessThan(230);
  }
});
it('has a pan before the drum with what has just come out of it', () => {
  const { parts, tris } = made((k) => { const o = new Faces(); coolingPan(o, 0, 1, 0, 0.28); o.put(k); }, room(5, 3));
  expect(parts[0]!.b.min.y).toBeGreaterThanOrEqual(1);
  expect(parts[0]!.b.max.y).toBeLessThan(1.12);
  expect(tris).toBeLessThan(170);
});
it('sells it in packets with something on them', () => {
  expect(shopType('cafe').names.length).toBeGreaterThan(0);
  const { parts, tris } = made((k, q) => void cafeWall(k, q, CAFE_WALLS.indexOf('roaster')), room(8, 4.2));
  // Three shelves on either side, three on each.
  expect(parts.filter((p) => p.m === 'prints').length).toBeGreaterThanOrEqual(18);
  expect(tris).toBeLessThan(4500);
});
it('stands them before the counter, clear of whoever is buying and of the tables, or not at all', () => {
  expect(sackPlaces(0, 2.2, -2)).toEqual([]);
  expect(sackPlaces(0, 6, -1.4)).toEqual([]);
  for (const cw of [2.7, 3.5, 6.8]) for (const [x, z, R] of sackPlaces(0, cw, -1.94)) {
    expect(x + R).toBeLessThanOrEqual(cw / 2 + 0.001);
    expect(x - R).toBeGreaterThan(0.5 + 0.2);
    expect(z - R).toBeGreaterThan(-1.94);
    expect(z + R).toBeLessThan(-1.2);
  }
});
