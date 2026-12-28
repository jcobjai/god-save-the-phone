import { expect, it } from 'vitest';
import * as THREE from 'three';
import { barTowel, eggs, tallStool } from '../src/slice/barTop';
import { pub } from '../src/slice/taproom';
import { made, room } from './lib/rooms';

// GFX-MAP, step 668: on a pub's counter lay a blue slab, and nothing to ring a round up on.
const all = (l: { b: THREE.Box3 }[]): THREE.Box3 => l.reduce((u, p) => u.union(p.b), new THREE.Box3());
it('a towel lies on the counter and hangs over its edge', () => {
  for (let n = 0; n < 4; n++) {
    const { parts, tris } = made((k, q) => barTowel(k, q.shade, 2, 1.12, -2.9, -2.6, 0.62, n), room(6, 4));
    const b = all(parts);
    expect(b.max.y).toBeLessThan(1.15);
    expect(b.min.y).toBeLessThan(1.02);
    expect(b.max.z).toBeGreaterThan(-2.6);
    expect(b.max.z).toBeLessThan(-2.56);
    expect(tris).toBeLessThan(120);
  }
});
it('eggs stand on the counter; a stool on its feet', () => {
  expect(all(made((k, q) => eggs(k, q.shade, 2, 1.12, -2, 3), room(6, 4)).parts).min.y).toBeCloseTo(1.12, 2);
  const { parts, tris } = made((k, q) => tallStool(k, q.shade, 2, -2, 0x7a1c1c), room(6, 4));
  expect(all(parts).min.y).toBeLessThan(0.02);
  expect(tris).toBeLessThan(280);
});
it('a pub has a till on its counter where there is room for one, away from the pumps', () => {
  const at = (w: number): number => made(pub, room(w, 4.2)).parts.filter(({ b }) => b.min.y > 1.1 && b.max.y < 1.22 && Math.abs(b.max.x - b.min.x - 0.32) < 0.01).length;
  expect(at(5.5)).toBe(1);
  expect(at(3)).toBe(0);
});
