import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { cakeCase, counterEnd, counterPlaces } from '../src/slice/cafeCounter';
import { made, room } from './lib/rooms';

// GFX-MAP, step 703: a café's counter had a machine at one end and nothing to pay at, nor to take away in, at the other.
const all = (parts: { b: THREE.Box3 }[]): THREE.Box3 => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
describe('the end of a café counter', () => {
  it('has a till and cups to take away, on it and within it, whatever its length', () => {
    for (let cw = 1.8; cw < 9; cw += 0.2) {
      const at = counterPlaces(0, cw);
      const { parts, tris } = made((k) => counterEnd(k, () => 1, 0, cw, 1.065, -2, 5), room(10, 4));
      const b = all(parts);
      expect(at.till, `${cw}`).toBeDefined();
      expect(b.max.x, `${cw}`).toBeLessThan(cw / 2 + 0.02);
      expect(b.min.y).toBeGreaterThan(1.06);
      expect(b.max.y).toBeLessThan(1.6);
      expect(tris).toBeLessThan(820);
    }
  });
  it('leaves nothing standing in anything else', () => {
    for (let cw = 1.8; cw < 9; cw += 0.1) {
      const p = counterPlaces(0, cw);
      const l = [p.machine, p.grinders, p.cups, p.bakes[0], p.bakes[1], p.till].filter((q): q is readonly [number, number] => !!q).sort((a, b) => a[0] - b[0]);
      l.forEach((q, i) => i && expect(q[0], `${cw.toFixed(1)} ${JSON.stringify(l)}`).toBeGreaterThan(l[i - 1]![1] - 0.001));
    }
  });
});
// Step 704.
describe('the case of cakes in front of it', () => {
  it('stands on the floor before the counter, lit, behind glass, and no two alike', () => {
    const of = (n: number) => made((k) => cakeCase(k, () => 1, 0, 0, 1.3, 0x3a4a3c, 0xb98a54, n), room(10, 4));
    const { parts, tris } = of(3);
    const b = all(parts);
    expect(b.min.y).toBeGreaterThan(-0.001);
    expect(b.max.y).toBeLessThan(1.02);
    expect(b.min.z).toBeGreaterThan(-0.001);
    expect(b.max.z).toBeLessThan(0.36);
    expect(parts.some((p) => p.m === 'glassware')).toBe(true);
    expect(parts.some((p) => p.m === 'bulb')).toBe(true);
    expect(tris).toBeLessThan(1900);
    expect(new Set([0, 1, 2, 3, 4].map((n) => of(n).tris)).size).toBeGreaterThan(2);
  });
});
