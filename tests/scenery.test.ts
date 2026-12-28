import * as THREE from 'three';
import { expect, it } from 'vitest';
import { roundCloth, umbrella } from '../src/slice/scenery';
import { made, room } from './lib/rooms';

// GFX-MAP, step 648: the tea table in a store's window had a drum for a cloth.
const q = room(6, 4);
it('a cloth hangs in folds from the table to the floor, a hem on the upper one', () => {
  const { parts, tris } = made((k) => roundCloth(k, 2, -1, 0.37, 0.72, 0x7a1626, 0xf4ede0), q);
  expect(tris).toBeLessThan(360);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.y).toBeLessThan(0.03);
  expect(b.max.y).toBeCloseTo(0.72, 2);
  // At the hem it is near and far by turns.
  const pos = parts[0]!.g.getAttribute('position');
  const far = new Set<string>();
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.02) far.add(Math.hypot(pos.getX(i) - 2, pos.getZ(i) + 1).toFixed(2));
  expect(far.size).toBeGreaterThanOrEqual(3);
});
it('an umbrella is a dome of eight gores with a handle', () => {
  const { parts, tris } = made((k) => k.move(2, 2, -1, () => umbrella(k, 0.34, 0x7a1626, 0xc23a48, 0x8a5a2a)), q);
  expect(tris).toBeLessThan(215);
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.max.x - b.min.x).toBeGreaterThan(0.55);
  expect(b.max.y - b.min.y).toBeGreaterThan(0.5);
});
