import * as THREE from 'three';
import { expect, it } from 'vitest';
import { breast, jewelBust, ringTray } from '../src/slice/jewelBust';
import { made, room } from './lib/rooms';

// GFX-MAP, step 660: a necklace was shown on a cone with a hoop round it, like a flask in a laboratory.
const q = room(8, 4.2);
const bounds = (parts: ReturnType<typeof made>['parts']) => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
it('has shoulders wider than its neck and its foot, and is as high as asked', () => {
  expect(breast(0.2)).toBeGreaterThan(breast(0.01));
  expect(breast(0.2)).toBeGreaterThan(breast(0.7) * 2.5);
  const { parts, tris } = made((k) => jewelBust(k, 3, 1, -0.4, 0.3, 0xefe6d6, 0xd9a93e, 0xd8322a), q);
  const b = bounds(parts);
  expect(b.min.y).toBeCloseTo(1, 3);
  expect(b.max.y).toBeCloseTo(1.291, 2);
  expect(b.max.x - b.min.x).toBeLessThan(0.27);
  // The stones lie on it, and do not float before it.
  expect(b.max.z).toBeLessThan(-0.4 + 0.3 * 0.36);
  expect(tris).toBeLessThan(150);
});
it('rings lie in rows on a tray tipped to the street', () => {
  const { parts, tris } = made((k) => ringTray(k, 3, 1, -0.3, 0.38, 0xefe6d6, 0xd9a93e, [0xd8322a, 0x2f6fd0], 1), q);
  const b = bounds(parts);
  expect(b.max.x - b.min.x).toBeCloseTo(0.38, 2);
  expect(b.max.y - b.min.y).toBeLessThan(0.09);
  expect(tris).toBeLessThan(40);
});
