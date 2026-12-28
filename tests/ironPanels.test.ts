import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GFX } from '../src/config';
import type { Building } from '../src/slice/front';
import { ironPanel, metalOf } from '../src/slice/ironPanels';
import { made, room } from './lib/rooms';

// GFX-MAP, step 656: between the windows round Oxford Circus were some hundreds of bare metal boxes.
const at = (h: number): Building => ({ h }) as Building;
const HOUSES = Array.from({ length: 24 }, (_, i) => at(20 + i * 0.37));
const one = (b: Building, w = 1.6, h = 1.2) => made((k) => ironPanel(k, b, 3, 5, w, h), room(8, 4));
it('a building has one metal, and not all buildings the same', () => {
  expect(metalOf(at(23.4))).toBe(metalOf(at(23.4)));
  expect(new Set(HOUSES.map(metalOf)).size).toBe(GFX.grand.metals.length);
});
it('stays inside its panel and close to it, whatever its size, for few triangles', () => {
  for (const b of HOUSES) for (const [w, h] of [[1.6, 1.2], [0.9, 0.7], [1.75, 0.5], [1.4, 1.7]] as const) {
    const { parts, tris } = one(b, w, h);
    const box = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(box.min.x).toBeGreaterThanOrEqual(3 - w / 2);
    expect(box.max.x).toBeLessThanOrEqual(3 + w / 2);
    expect(box.min.y).toBeGreaterThanOrEqual(5);
    expect(box.max.y).toBeLessThanOrEqual(5 + h);
    expect(box.max.z).toBeLessThan(0.15);
    expect(tris).toBeLessThan(170);
  }
});
it('is left out where there is no room for it', () => {
  expect(one(HOUSES[0]!, 0.4, 1).tris).toBe(0);
});
