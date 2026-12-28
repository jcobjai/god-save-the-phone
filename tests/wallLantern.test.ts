import { expect, it } from 'vitest';
import * as THREE from 'three';
import { METALS, metalOf, wallLantern } from '../src/slice/wallLantern';
import { made, room } from './lib/rooms';

// GFX-MAP, step 678: a cone floated over a piece of glass.
it('hangs clear of the wall, its roof on its glass, and is no dear thing', () => {
  for (const [r, out] of [[0.13, 0.38], [0.1, 0.24]] as const) {
    const { parts, tris } = made((k) => wallLantern(k, 2, 2.5, { r, out, roof: 0x9a7434, iron: 0x17181a, mat: 'brass' }), room(6, 4));
    const b = parts.reduce((u, p) => u.union(p.b), new THREE.Box3());
    expect(b.min.z).toBeGreaterThan(-0.02);
    expect(b.max.z).toBeLessThan(out + r * 1.3);
    expect(b.min.y).toBeGreaterThan(2.4);
    expect(b.max.y).toBeLessThan(2.501 + r * 5);
    expect(tris).toBeLessThan(330);
    // Something between the foot of the glass and the roof that is not glass: its bars.
    expect(parts.some((p) => p.b.min.y < 2.51 && p.b.max.y > 2.5 + r * 2.5 && p.b.max.x - p.b.min.x < r * 2.2 && p.g.getAttribute('position').count / 3 > 60)).toBe(true);
  }
});
it('a house keeps its metal, and streets have more than one', () => {
  expect(metalOf(12.3)).toBe(metalOf(12.3));
  expect(new Set(Array.from({ length: 60 }, (_, i) => metalOf(i * 7.3))).size).toBe(new Set(METALS).size);
});
