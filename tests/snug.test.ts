import { expect, it } from 'vitest';
import * as THREE from 'three';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { dartboard, snug } from '../src/slice/snug';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 667: 351 pubs whose walls were one brown from floor to ceiling.
const looks = shopType('pub').names.map((n) => lookOf(`sg:${n}`));
it('covers both side walls, from the floor to the ceiling, in the room', () => {
  for (const look of [...looks, 9]) {
    for (const q of sizes) expect(misplaced(snug, { ...q, look }).filter((s) => s.startsWith('through')).slice(0, 2)).toEqual([]);
    const { parts, tris } = made(snug, room(8, 4.2, 0.5, look));
    for (const side of [0, 1]) {
      const b = parts.filter((p) => (side ? p.b.min.x > 7 : p.b.max.x < 1)).reduce((u, p) => u.union(p.b), new THREE.Box3());
      expect(b.min.y).toBeLessThan(0.05);
      expect(b.max.y).toBeGreaterThan(3);
      expect(b.max.z - b.min.z).toBeGreaterThan(4);
    }
    expect(tris).toBeLessThan(2600);
  }
});
it('no two pubs have the same walls', () => {
  const seen = looks.map((look) => made(snug, room(8, 4.2, 0.5, look)).parts.map((p) => [...(p.g.getAttribute('color').array as Float32Array)].slice(0, 90).map((v) => v.toFixed(3)).join()).join('|'));
  expect(new Set(seen).size).toBe(looks.length);
});
it('a wall that is not there is not panelled', () => {
  expect(made(snug, { ...room(8, 4.2), open: [true, false] }).parts.some((p) => p.b.max.x < 1)).toBe(false);
});
it('a dartboard is round, faces the room, and is cheaper than the five drums it was', () => {
  const { parts, tris } = made((k) => dartboard(k, 1, 3), room(4, 3));
  expect(tris).toBeLessThan(400);
  const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
  expect(b.max.x - b.min.x).toBeGreaterThan(0.45);
  expect(b.max.y - b.min.y).toBeGreaterThan(0.45);
  expect(b.min.z).toBeGreaterThanOrEqual(0);
  const g = parts[0]!.g;
  const [at, n] = [g.getAttribute('position'), g.getAttribute('normal')];
  let front = 0;
  for (let i = 0; i < 360; i++) if (Math.hypot(at.getX(i), at.getY(i)) < 0.17 && n.getZ(i) > 0.5) front++;
  expect(front).toBeGreaterThan(0);
});
