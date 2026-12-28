import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { numerals } from '../src/slice/entrance';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { officeOf } from '../src/slice/office';

/** GFX-MAP, step 749: the outside of an office's ground floor was glass between bare piers, and no number to find it by. */
type Part = { m: string; b: THREE.Box3 };
const read = (k: Kit): Part[] => [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
const made = (n: number, w: number, over: Partial<Building> = {}): Part[] => {
  const k = new Kit();
  k.lean = true;
  const shop = { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 };
  building(k, w, { a: [n * 13, 0], b: [n * 13 + w, 0], h: 20, wall: 'concrete', wallColor: 0xffffff, bays: 5, storeys: 4, winW: 1.1, win: { dress: 'plain', panes: [2, 1], frame: 0, stone: 'concrete', stoneColor: 0xd8d6d0 }, trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', caps: [true, true], shop, office: officeOf(n % 2 ? 'glass' : 'concrete', 20, w, n), ...over } as unknown as Building, new Rng(n + 1));
  return read(k).filter((p) => p.b.max.y < 4.1);
};
const all = Array.from({ length: 24 }, (_, n) => ({ w: [4, 7, 11, 14][n % 4]!, parts: made(n, [4, 7, 11, 14][n % 4]!) }));
const digits = (p: Part[]): Part[] => p.filter((q) => q.m === 'paint' && q.b.min.y > 3.05 && q.b.max.y < 3.6 && q.b.min.z > 0.3);
const troughs = (p: Part[]): Part[] => p.filter((q) => q.m === 'paint' && q.b.min.y < 0.01 && Math.abs(q.b.max.y - 0.42) < 0.01 && q.b.min.z > 0);

describe('the way into an office', () => {
  it('has its number over the canopy, within its front', () => {
    for (const { parts, w } of all) {
      const d = digits(parts);
      expect(d.length).toBeGreaterThan(1);
      for (const { b } of d) expect(b.min.x > 0 && b.max.x < w).toBe(true);
    }
  });
  it('has a lamp each side of the door, which lights the pavement at night', () => {
    for (const { parts } of all) {
      expect(parts.filter((q) => q.m === 'lamp' && q.b.min.z > 0).length).toBeGreaterThanOrEqual(2);
      expect(parts.some((q) => q.m === 'spill')).toBe(true);
    }
  });
  it('has flowers before some of its windows, never before the door, and none where rubbish is put out', () => {
    let some = 0;
    for (const { parts } of all) {
      const t = troughs(parts);
      if (t.length) some++;
      const pulls = parts.filter((q) => q.m === 'chrome' && q.b.min.y > 0.8 && q.b.max.y < 1.7);
      for (const { b } of t) for (const p of pulls) expect(p.b.max.x < b.min.x - 0.3 || p.b.min.x > b.max.x + 0.3).toBe(true);
    }
    expect(some).toBeGreaterThan(4);
    expect(some).toBeLessThan(20);
    for (let n = 0; n < 24; n++) expect(troughs(made(n, 14, { heaped: [3] })).length).toBe(0);
  });
  it('keeps off the pavement people walk on', () => {
    for (const { parts } of all) for (const { m, b } of parts) if (m !== 'spill' && b.min.y < 2.1) expect(b.max.z, m).toBeLessThanOrEqual(0.5);
  });
  it('can write every figure, each its own', () => {
    const shapes = Array.from({ length: 10 }, (_, n) => {
      const k = new Kit();
      k.lean = true;
      numerals(k, String(n), 0, 0, 0, 1, 0xffffff);
      const p = read(k);
      expect(p.length).toBeGreaterThan(0);
      return JSON.stringify(p.map((q) => [q.b.min.toArray(), q.b.max.toArray()].flat().map((v) => v.toFixed(2))));
    });
    expect(new Set(shapes).size).toBe(10);
  });
});
