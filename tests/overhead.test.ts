import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GFX } from '../src/config';
import { overhead, PAIRS } from '../src/slice/overhead';
import { overCarnaby, type SigFront } from '../src/slice/signature';
import { made, room } from './lib/rooms';

// GFX-MAP, step 654: Carnaby Street had an arch at one end of it and then nothing but sky.
const walls = (h: number): SigFront[] => [-1, 1].map((s, id) => {
  // Two long walls, 5 m to either side of the middle of the street.
  const [ux, uz] = [-0.55, -0.835];
  const at = (t: number): [number, number] => [-214 + ux * t - uz * 5 * s, 143 + uz * t + ux * 5 * s];
  return { id, a: at(-200), b: at(300), length: 500, h };
});
it('hangs from wall to wall down the street, and from no wall too low for it', () => {
  const l = overCarnaby(walls(14));
  expect(l.length).toBeGreaterThan(5);
  for (const { a, b } of l) expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThanOrEqual(GFX.overhead.span[1]);
  expect(overCarnaby(walls(9))).toEqual([]);
});
it('stays over every head and every shop, between its walls, and is not dear', () => {
  for (let n = 0; n < PAIRS.length; n++) {
    const { parts, tris } = made((k) => overhead(k, 10, n), room(8, 4));
    const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(GFX.overhead.up + b.min.y).toBeGreaterThan(5.6);
    expect(b.min.x).toBeGreaterThanOrEqual(-0.01);
    expect(b.max.x).toBeLessThanOrEqual(10.01);
    expect(tris).toBeLessThan(4500);
  }
});
