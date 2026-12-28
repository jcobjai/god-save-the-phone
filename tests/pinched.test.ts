import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import type { Building } from '../src/slice/front';
import { house } from '../src/slice/house';
import { Kit } from '../src/slice/kit';
import { pinched } from '../src/slice/party';

// GFX-MAP, step 495: in Dansey Place a house on a slit between two blocks had its railings through the wall across it, in the restaurant there.
describe('a house with another close before it', () => {
  // A wall 8 m long that looks north (-z); across from it one that comes nearer and nearer, or stands `off` m away.
  const wall = { a: [8, 0], b: [0, 0] } as const;
  const across = (off: (x: number) => number) => (x: number, z: number): boolean => z < -off(x) && z > -6 - off(x);
  it('is told by any part of it, but not by what meets it at its very end', () => {
    expect(pinched(wall, across(() => 0.4), 0.7)).toBe(true);
    expect(pinched(wall, across((x) => 0.2 + x * 0.4), 0.7)).toBe(true);
    expect(pinched(wall, across(() => 1.2), 0.7)).toBe(false);
    expect(pinched(wall, across((x) => (x < 0.3 ? 0 : 3)), 0.7)).toBe(false);
    expect(pinched(wall, () => false, 0.7)).toBe(false);
  });
  it('has no railings nor trees in tubs', () => {
    const spec = (n: number, close: boolean): Building => ({ ...({ a: [n * 7, 3], b: [n * 7 + 7, 3], h: 16, wall: 'brickStock', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, bays: 3, storeys: 3, winW: 1.1, win: { dress: 'plain', panes: [2, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xf2ebdb }, shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } }) as unknown as Building, close });
    const out = (close: boolean): number => Array.from({ length: 30 }, (_, n) => {
      const k = new Kit();
      k.lean = true;
      house(k, 8, spec(n, close), new Rng(n + 1));
      return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) }))).filter(({ m, b }) => m !== 'spill' && b.max.z > 0.33 && b.min.y < 1.2).length;
    }).reduce((a, b) => a + b, 0);
    expect(out(false)).toBeGreaterThan(100);
    expect(out(true)).toBe(0);
  });
});
