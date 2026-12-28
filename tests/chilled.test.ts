import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRINKS, drink, juice, salad, wedge } from '../src/slice/chilled';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';
import { Rng } from '../src/core/rng';
import { made, room } from './lib/rooms';

// GFX-MAP, step 581: a lunch shop's cabinet held cheese-coloured lumps and coloured pegs.
describe('what a lunch shop keeps cold', () => {
  const q = room(4, 3);
  const tones = (m: ReturnType<typeof made>): number => new Set(m.parts.flatMap(({ g }) => {
    const c = g.getAttribute('color');
    return Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(1)).join());
  })).size;
  it('a sandwich shows bread and what is between it, in a carton', () => {
    const m = made((k) => wedge(k, 1, 1, -2, 0xb5482f, 3), q);
    expect(m.tris).toBeLessThanOrEqual(30);
    expect(tones(m)).toBeGreaterThanOrEqual(5);
  });
  it('a bottle has a neck and a cap, and says what it is', () => {
    const m = made((k) => juice(k, 1, 1, -2, 0x6a9a3a, 3), q);
    expect(m.parts.some((p) => p.m === 'prints')).toBe(true);
    expect(m.tris).toBeLessThan(70);
  });
  it('a salad is of more than one thing', () => expect(tones(made((k) => salad(k, 1, 1, -2, 0x6a9a3a, 3), q))).toBeGreaterThanOrEqual(5));
  it('and that is what stands in the cabinet', () => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 6, { id: 't', paint: 1, accent: 2, sign: 'sg:DESK LUNCH', goods: 'lunch', door: 0.5, lights: 4, riser: 0.35, depth: 4 }, new Rng(7));
    expect((k as unknown as { parts: Map<string, unknown[]> }).parts.get('prints')?.length ?? 0).toBeGreaterThan(20);
  });
});

// Step 582: a corner shop's cold cabinet was one skittle in eight colours.
describe('a corner shop’s cold drinks', () => {
  it('are of several shapes and not all of a size, each on its shelf', () => {
    const q = room(4, 3);
    const seen = new Set<string>();
    for (let i = 0; i < DRINKS; i++) {
      const m = made((k) => drink(k, i, 1, 1, -2), q);
      const b = m.parts.reduce((all, p) => all.union(p.b), new THREE.Box3());
      expect(b.min.y).toBeCloseTo(1, 2);
      expect(b.max.y).toBeLessThan(1.34);
      expect(b.max.x - b.min.x).toBeLessThan(0.115);
      expect(m.tris).toBeLessThan(80);
      expect(m.parts.some((p) => p.m === 'prints')).toBe(true);
      seen.add(`${m.tris} ${(b.max.y - 1).toFixed(2)}`);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });
});
