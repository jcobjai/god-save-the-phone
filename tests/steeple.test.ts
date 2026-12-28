import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { type Building, building } from '../src/slice/front';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { steeple, steepleAt } from '../src/slice/steeple';
import collision from '../public/assets/map/collision.json';
import dials from '../public/assets/map/collision.json';

// GFX-MAP, step 343: the church in the Wardour Street gardens was a house with chimneys and a board buying handsets.
const boxes = (k: Kit): THREE.Box3[] => [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat().map((g) => (g.computeBoundingBox(), g.boundingBox!));

describe('the church tower in the gardens', () => {
  const at = steepleAt(collision.walls);
  it('is where the map has the church (which Seven Dials has too, out past its edge), and only there', () => {
    expect(at).not.toBeNull();
    expect(Math.hypot(at!.x - 205, at!.z - 182)).toBeLessThan(3);
    expect(steepleAt(dials.walls)?.x).toBeCloseTo(at!.x, 5);
    expect(steepleAt(collision.walls.filter((w) => w.ring[0]! < 100))).toBeNull();
  });
  it('covers what the bake has there, stands over the houses, and keeps to its own ground', () => {
    const k = new Kit();
    k.lean = true;
    steeple(k, at!.L, at!.W, { clock: 'c', dim: 'd', lit: 'l' });
    const all = boxes(k).reduce((a, b) => a.union(b), new THREE.Box3());
    expect(all.max.y).toBeGreaterThan(24);
    expect(all.max.y).toBeLessThan(32);
    // Low down nothing reaches further out than a step does.
    for (const b of boxes(k)) if (b.min.y < 2.5) for (const v of [b.max.x - at!.L / 2, -b.min.x - at!.L / 2, b.max.z - at!.W / 2, -b.min.z - at!.W / 2]) expect(v).toBeLessThan(GFX.steeple.proud + 0.95);
  });
  it('has no chimneys on the hall behind it', () => {
    const shop = { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } as const;
    const spec: Building = { a: [0, 0], b: [9, 0], h: 12, wall: 'portland', wallColor: 0xffffff, bays: 4, storeys: 2, winW: 1.1, win: { dress: 'plain', panes: [2, 1], frame: 0x22262a, stone: 'portland', stoneColor: 0xd8d6d0 }, trim: 'portland', trimColor: 0xd8d6d0, top: 'none', caps: [true, true], shop };
    const pots = (b: Building): boolean => {
      const k = new Kit();
      k.lean = true;
      building(k, 9, b, new Rng(3));
      return (k as unknown as { parts: Map<string, unknown> }).parts.has('terracottaPot');
    };
    expect([pots(spec), pots({ ...spec, stacks: false })]).toEqual([true, false]);
  });
});
