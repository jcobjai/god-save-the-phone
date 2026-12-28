import * as THREE from 'three';
import { expect, it } from 'vitest';
import { inkOn, litCloth, printedShirt } from '../src/slice/shirtPrint';
import { made, room } from './lib/rooms';

// GFX-MAP, step 661: the shirts on the walls were blanks, and a black one was a hole in the wall.
const q = room(8, 4.2);
const light = (c: number): number => { const k = new THREE.Color(c); return 0.3 * k.r + 0.59 * k.g + 0.11 * k.b; };
it('dark cloth has light in it, and other cloth is let be', () => {
  expect(light(litCloth(0x1c1c1e))).toBeGreaterThan(light(0x1c1c1e) * 2);
  expect(litCloth(0xd8c4a0)).toBe(0xd8c4a0);
});
it('what is printed is to be seen on what it is printed on', () => {
  for (const c of [0x1c1c1e, 0x8a2f2a, 0xe8e0d0, 0x2f8a7a, 0xd8c4a0]) for (let n = 0; n < 6; n++) expect(Math.abs(light(inkOn(litCloth(c), n)) - light(litCloth(c)))).toBeGreaterThan(0.12);
});
it('most have something on the chest, not all the same, for a few triangles', () => {
  const tris = Array.from({ length: 12 }, (_, n) => made((k) => printedShirt(k, () => 1, 3, 2, -4, 0xe8e0d0, n), q).tris);
  const blank = Math.min(...tris);
  expect(new Set(tris).size).toBeGreaterThan(3);
  expect(Math.max(...tris) - blank).toBeLessThan(16);
});
