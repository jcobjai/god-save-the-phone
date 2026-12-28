import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bear, giftCounter, keepsake } from '../src/slice/souvenirShelf';
import { made, room } from './lib/rooms';

// GFX-MAP, step 630: the bears in the souvenir shops' windows had no eyes, their mugs no picture, and the counter was a plain red block.
const q = room(6, 4);
const sees = (t: ReturnType<typeof made>): THREE.Box3 => t.parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
describe("a souvenir shop's", () => {
  it('bear has a face under its bearskin, and costs less than a hatstand', () => {
    const it = made((k) => bear(k, () => 1, 1, 0.5, -1, 1), q);
    expect(it.tris).toBeLessThan(400);
    const b = sees(it);
    expect(b.min.y).toBeGreaterThanOrEqual(0.5 - 1e-6);
    expect(b.max.y).toBeCloseTo(0.83, 1);
    // Two black eyes and a nose, in front of the muzzle's middle.
    const g = it.parts[0]!.g;
    const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
    let dark = 0;
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > -0.95 && p.getY(i) > 0.67 && p.getY(i) < 0.73 && c.getX(i) < 0.03) dark++;
    expect(dark).toBeGreaterThan(8);
  });
  it('mug and globe in the window are those on the shelves, larger', () => {
    for (const kind of ['mug', 'globe'] as const) {
      const it = made((k) => keepsake(k, () => 1, kind, 1, 0.5, -1, 2, 1.3), q);
      const b = sees(it);
      expect(b.min.y).toBeCloseTo(0.5, 3);
      expect(b.max.y - 0.5, kind).toBeGreaterThan(0.12);
      expect(it.tris).toBeLessThan(90);
    }
  });
  it('counter has bunting on it', () => {
    const it = made((k) => giftCounter(k, () => 1, 0, 1.4, 0, 0.95, -2), q);
    expect(it.tris).toBeGreaterThan(20);
    expect(it.tris).toBeLessThan(140);
    const b = sees(it);
    expect(b.min.x).toBeGreaterThanOrEqual(-0.7);
    expect(b.max.x).toBeLessThanOrEqual(0.7);
  });
});
