import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import type { Building } from '../src/slice/front';
import { house } from '../src/slice/house';
import { Kit } from '../src/slice/kit';

/** GFX-MAP, step 748: a London house has a floor below the street: its window shows at the foot of the wall, and an area behind the railings. */
const spec = (n: number, more: Partial<Building> = {}): Building => ({ a: [n * 7, 3], b: [n * 7 + 7, 3], h: 16, wall: n % 2 ? 'brickStock' : 'portland', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, bays: 3, storeys: 3, winW: 1.1, win: { dress: 'plain', panes: [2, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff }, shop: { goods: 'none', id: 'house' }, ...more }) as unknown as Building;
const made = (n: number, w = 8, more: Partial<Building> = {}): { m: string; b: THREE.Box3; tris: number }[] => {
  const k = new Kit();
  k.lean = true;
  house(k, w, spec(n, more), new Rng(n + 1));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute), tris: g.getAttribute('position').count / 3 })));
};
const all = Array.from({ length: 40 }, (_, n) => made(n));
const cellars = (p: ReturnType<typeof made>): THREE.Box3[] => p.filter((q) => q.m === 'glass' && q.b.max.y < 0.55 && q.b.min.y < 0.2).map((q) => q.b);

describe('the floor below the street', () => {
  it('shows at the foot of many houses and not of all', () => {
    const some = all.filter((p) => cellars(p).length > 0).length;
    expect(some).toBeGreaterThan(18);
    expect(some).toBeLessThan(38);
  });
  it('has nothing of the wall before its glass', () => {
    for (const p of all)
      for (const c of cellars(p)) {
        const [x, y] = [(c.min.x + c.max.x) / 2, (c.min.y + c.max.y) / 2];
        for (const q of p) if (['portland', 'stuccoWhite', 'brickStock'].includes(q.m)) expect(q.b.max.z > c.max.z && q.b.min.x < x && q.b.max.x > x && q.b.min.y < y && q.b.max.y > y, q.m).toBe(false);
      }
  });
  it('leaves every stone and pane above as it was, and stands no further out than the railings', () => {
    for (const p of all) for (const q of p) if (q.m !== 'spill' && q.b.min.y < 1.3) expect(q.b.max.z, q.m).toBeLessThanOrEqual(0.46);
  });
  it('has flowers hung on some of the railings', () => {
    const hung = all.filter((p) => p.some((q) => q.m === 'paint' && q.b.min.y > 0.6 && q.b.max.y < 1.1 && q.b.min.z > 0.05 && q.b.max.x - q.b.min.x > 0.5)).length;
    expect(hung).toBeGreaterThan(3);
    expect(hung).toBeLessThan(25);
  });
});
