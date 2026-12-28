import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Faces, col } from '../src/slice/faces';
import { FRUIT, boxful, fruitCrate } from '../src/slice/fruitCrates';
import { made, room } from './lib/rooms';

// GFX-MAP, step 695: the fruit in a corner shop's window was twelve balls of one colour, whatever it was.
const crate = (what: (typeof FRUIT)[number], n = 1) => made((k, q) => fruitCrate(k, q.shade, 2, what, n), room(6, 4));
it('every kind keeps to its place on the stand, behind the glass, for few triangles', () => {
  for (const what of FRUIT) for (const n of [0, 3, 8]) {
    const { parts, tris } = crate(what, n);
    expect(tris, what).toBeLessThan(1500);
    const all = parts.reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(all.min.x, what).toBeGreaterThan(2 - 0.31);
    expect(all.max.x, what).toBeLessThan(2 + 0.31);
    expect(all.max.z, what).toBeLessThan(-0.15);
    expect(all.max.y, what).toBeLessThan(0.95);
    expect(all.min.y, what).toBeGreaterThan(-0.01);
  }
});
it('no two of a crate are quite alike, and no two kinds', () => {
  const sizes = FRUIT.map((w) => crate(w).tris);
  expect(new Set(sizes).size).toBeGreaterThan(4);
  const c = crate('apple').parts.reduce((a, b) => (a.g.getAttribute('position').count > b.g.getAttribute('position').count ? a : b)).g.getAttribute('color');
  const tones = new Set(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)}`));
  expect(tones.size).toBeGreaterThan(100);
});
// Step 700: what stands before the shop on the pavement was balls too.
it('a small box of each fills its box, and stays in it', () => {
  for (const what of FRUIT) {
    const { parts, tris } = made((k) => {
      const o = new Faces();
      boxful(o, (h, t = 1) => col(h, t), what, 1, 0.5, -2, 0.292, 0.226, 4);
      o.put(k);
    }, room(6, 4));
    const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(tris, what).toBeLessThan(620);
    expect(b.min.x, what).toBeGreaterThan(1 - 0.165);
    expect(b.max.x, what).toBeLessThan(1 + 0.165);
    expect(b.max.x - b.min.x, what).toBeGreaterThan(0.18);
    expect(b.min.y, what).toBeGreaterThanOrEqual(0.499);
    expect(b.max.y, what).toBeLessThan(0.69);
    expect(Math.abs(b.min.z + 2), what).toBeLessThan(0.14);
  }
});
