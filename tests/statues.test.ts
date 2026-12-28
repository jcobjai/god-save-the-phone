import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { building, type Building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { officeOf } from '../src/slice/office';
import { STATUES, statue } from '../src/slice/statues';

// GFX-MAP, step 468: the hall of a great firm, in glass from floor to ceiling, had nothing in it to be seen.
const parts = (build: (k: Kit) => void): Map<string, THREE.BufferGeometry[]> => {
  const k = new Kit();
  k.lean = true;
  build(k);
  return (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
};
const bounds = (m: Map<string, THREE.BufferGeometry[]>): THREE.Box3 => {
  const b = new THREE.Box3();
  for (const g of [...m.values()].flat()) b.union((g.computeBoundingBox(), g.boundingBox!));
  return b;
};
const triangles = (m: Map<string, THREE.BufferGeometry[]>): number => [...m.values()].flat().reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0);

describe('what stands in an office hall', () => {
  it('fits between floor and ceiling and within its own space, for few triangles', () => {
    expect(STATUES).toBe(4);
    for (let i = 0; i < STATUES; i++) {
      const m = parts((k) => statue(k, i, 3.1));
      const b = bounds(m);
      expect(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z), `${i}`).toBeLessThan(0.72);
      expect(b.min.y, `${i}`).toBeGreaterThan(-1e-6);
      expect(b.max.y, `${i}`).toBeLessThan(3.1001);
      expect(b.max.y, `${i}`).toBeGreaterThan(0.9);
      expect(triangles(m), `${i}`).toBeLessThan(1500);
    }
  });
  it('is in a hall that is wide and deep enough, clear of the glass and the gates, and in no other', () => {
    const shop = { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } as const;
    const made = (w: number, hall: number): Map<string, THREE.BufferGeometry[]> => parts((k) => building(k, w, {
      a: [0, 0], b: [w, 0], h: 24, wall: 'concrete', wallColor: 0xffffff, bays: Math.round(w / 1.9), storeys: 4, winW: 1.1,
      win: { dress: 'plain', panes: [2, 1], frame: 0x22262a, stone: 'concrete', stoneColor: 0xd8d6d0 },
      trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', caps: [true, true], shop, office: { ...officeOf('concrete', 24, w, 5), hall },
    } as unknown as Building, new Rng(3)));
    // (The firm's crest is higher, on the wall behind the desk.)
    const low = (m: Map<string, THREE.BufferGeometry[]>): THREE.BufferGeometry[] => (m.get('shop') ?? []).filter((g) => (g.computeBoundingBox(), g.boundingBox!.min.y < 2.1));
    const wide = low(made(16, 4.6));
    expect(wide.length).toBeGreaterThan(3);
    const b = bounds(new Map([['shop', wide]]));
    expect(b.max.z).toBeLessThan(-0.3);
    expect(b.min.z).toBeGreaterThan(-4.6);
    expect(low(made(6, 4.6)).length).toBe(0);
    expect(low(made(16, 2.4)).length).toBe(0);
  });
});
