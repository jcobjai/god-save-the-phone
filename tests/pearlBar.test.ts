import * as THREE from 'three';
import { expect, it } from 'vitest';
import { jars, sealer, teaCup, urn } from '../src/slice/pearlBar';
import { Faces } from '../src/slice/faces';
import { made, room } from './lib/rooms';

// GFX-MAP, step 693: the jars of a pearl tea shop were drums of one colour, its machines boxes, its cups two drums and a stick.
const tones = (g: THREE.BufferGeometry): number => {
  const c = g.getAttribute('color');
  return new Set(Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(2)).join())).size;
};
it('one sees pearls in the cups and in the jars, for few triangles each', () => {
  const cup = made((k) => { const o = new Faces(); teaCup(o, 1, 1, 0.5, -0.3, 0xc98a5a, 2); o.put(k); }, room(6, 4));
  expect(cup.tris).toBeLessThan(150);
  const b = cup.parts[0]!.b;
  expect(b.max.x - b.min.x).toBeLessThan(0.2);
  expect(b.min.y).toBeGreaterThan(0.495);
  const shelf = made((k, q) => jars(k, q.shade, [1, 1.3, 1.6], 1.3, -3.8, 0), room(6, 4));
  expect(shelf.tris / 3).toBeLessThan(240);
  expect(tones(shelf.parts[0]!.g)).toBeGreaterThan(40);
});
it('an urn shines and a sealer has a cup in its mouth; both stand on the counter', () => {
  for (const build of [(k: Parameters<typeof urn>[0], q: ReturnType<typeof room>) => urn(k, q.shade, 2, 1.05, -2.3, 0xc98a5a), (k: Parameters<typeof urn>[0], q: ReturnType<typeof room>) => sealer(k, q.shade, 2, 1.05, -2.3, 0xc98a5a, 1)]) {
    const { parts, tris } = made(build, room(6, 4));
    expect(tris).toBeLessThan(420);
    const all = parts.reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(all.min.y).toBeCloseTo(1.05, 2);
    expect(all.max.y).toBeLessThan(1.62);
    expect(all.max.z).toBeLessThan(-2.3 + 0.29);
  }
});
