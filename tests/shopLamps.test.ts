import * as THREE from 'three';
import { expect, it } from 'vitest';
import { LAMPS, shopLamp } from '../src/slice/shopLamps';
import { made, room } from './lib/rooms';

// GFX-MAP, step 647: one black seven-sided cone hung in every shop there is.
const q = room(8, 4.2);
const one = (goods: string, i = 0) => made((k) => void shopLamp(k, goods, 3, 3.1, -1, i, 9), q);
it('each trade has its own, lit, above heads and under the ceiling', () => {
  const seen = new Set<string>();
  for (const goods of Object.keys(LAMPS)) {
    const { parts, tris } = one(goods);
    const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(b.max.y, goods).toBeLessThan(3.12);
    expect(b.min.y, goods).toBeGreaterThan(2.25);
    expect(parts.some((p) => p.m === 'bulb'), goods).toBe(true);
    expect(tris, goods).toBeLessThan(270);
    seen.add(b.getSize(new THREE.Vector3()).toArray().map((v) => v.toFixed(2)).join());
  }
  expect(seen.size).toBe(new Set(Object.values(LAMPS)).size);
});
it('those behind are made lighter, and a trade without one says so', () => {
  expect(one('counters', 4).tris).toBeLessThan(one('counters', 0).tris * 0.8);
  let had = true;
  made((k) => { had = shopLamp(k, 'pub', 3, 3.1, -1, 0, 9); }, q);
  expect(had).toBe(false);
});
