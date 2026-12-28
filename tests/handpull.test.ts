import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { barGlass, CLIPS, handpull } from '../src/slice/handpull';
import { pub } from '../src/slice/taproom';
import { made, room } from './lib/rooms';

// GFX-MAP, step 626: the pumps on every public house's bar were black cones with a plain red or green card.
const q = room(6, 4);
describe('a pump on the bar', () => {
  it('has a turned handle and a badge with something on it, each beer its own', () => {
    const seen = new Set<string>();
    for (let n = 0; n < CLIPS; n++) {
      const { parts, tris } = made((k) => handpull(k, () => 1, 0, 1, -2, n), q);
      const all = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
      expect(all.min.y).toBeGreaterThanOrEqual(1 - 1e-6);
      expect(all.max.y - 1).toBeGreaterThan(0.42);
      expect(all.max.y - 1).toBeLessThan(0.56);
      expect(all.max.x - all.min.x).toBeLessThan(0.17);
      expect(tris).toBeLessThan(190);
      const c = parts.find((p) => p.m === 'shop')!.g.getAttribute('color');
      seen.add(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(2)}${c.getY(i).toFixed(2)}${c.getZ(i).toFixed(2)}`).join());
    }
    expect(seen.size).toBe(CLIPS);
  });
  it('stands in threes along the counter', () => {
    const rings = made(pub, q).parts.filter((p) => p.b.max.y > 1.55 && p.b.max.y < 1.7 && p.b.min.y > 1.05 && p.b.max.x - p.b.min.x < 0.17 && p.b.max.x - p.b.min.x > 0.1);
    expect(rings.length).toBeGreaterThanOrEqual(6);
  });
});
it('the glass behind the bar has a crown and scrolls on it, not a blank plate', () => {
  const { parts, tris } = made((k) => barGlass(k, () => 1, 0, 1.25, -2, 1.1, 1.2), q);
  expect(tris).toBeLessThan(90);
  const all = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(all.max.x - all.min.x).toBeLessThanOrEqual(1.1 + 1e-6);
  expect(parts.reduce((n, p) => n + p.g.getAttribute('position').count / 3, 0)).toBeGreaterThan(40);
});
