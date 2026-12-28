import * as THREE from 'three';
import { expect, it } from 'vitest';
import { drape, fittedCounter, settee } from '../src/slice/fittings';
import { made, room } from './lib/rooms';

// GFX-MAP, step 651: a counter was a box, a bench a slab, and cloth hung like a board.
const q = room(8, 4.2);
const lit = () => 1;
const bounds = (parts: ReturnType<typeof made>['parts']) => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
it('a counter has a worked front, of three kinds, within its own size', () => {
  const n = [0, 1, 2].map((look) => {
    const { parts, tris } = made((k) => fittedCounter(k, lit, 3, -2, 1.2, 0.95, 0.5, 0xb08a5a, 0xf2efe6, look), q);
    const b = bounds(parts);
    expect(b.max.y).toBeCloseTo(0.99, 2);
    expect(b.min.x).toBeGreaterThan(2.35);
    expect(b.max.z).toBeLessThan(-1.7);
    expect(tris).toBeLessThan(260);
    return tris;
  });
  expect(new Set(n).size).toBe(3);
});
it('one sits as high as before, on something with buttons', () => {
  const { parts, tris } = made((k) => settee(k, lit, 3, -1.9, 1.8, 0x7a2f2a, 2), q);
  expect(bounds(parts).max.y).toBeGreaterThan(0.46);
  expect(bounds(parts).max.y).toBeLessThan(0.52);
  expect(tris).toBeLessThan(300);
});
it('cloth hangs in folds from the shelf', () => {
  const { parts, tris } = made((k) => drape(k, 3, 1.84, -4, 0.36, 0.42, 0x8a5aa0, undefined, 3), q);
  const pos = parts[0]!.g.getAttribute('position');
  const deep = new Set<string>();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 1.5) deep.add(pos.getZ(i).toFixed(3));
  expect(deep.size).toBeGreaterThan(5);
  expect(tris).toBeLessThan(80);
});
