import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { Opening } from '../src/slice/facade';
import { carving } from '../src/slice/carving';
import type { Building } from '../src/slice/front';
import type { Grand } from '../src/slice/grand';
import { made, room } from './lib/rooms';

// GFX-MAP, step 662: the stone terraces without iron were bare wall from one window to the next.
const [bays, storeys, each] = [4, 6, 3.4];
const holes: Opening[] = Array.from({ length: bays * storeys }, (_, i) => ({ x: 0.75 + 1.72 * (i % bays) + 0.36, y: 4.6 + each * Math.floor(i / bays), w: 1, h: 2 }));
const cut = (grand: Grand, l = holes) => made((k) => carving(k, { grand, bays, storeys } as Building, l), room(8.4, 4));
it('is on two kinds of terrace, and not on those with iron or on plain walls', () => {
  for (const g of ['order', 'arcade'] as const) expect(cut(g).tris, g).toBeGreaterThan(200);
  for (const g of ['metal', 'plain'] as const) expect(cut(g).tris, g).toBe(0);
  expect(cut('arcade').tris).toBeGreaterThan(cut('order').tris);
});
it('lies on the wall between the windows and over none of them, and is not dear', () => {
  const { parts, tris } = cut('order');
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.z).toBeGreaterThanOrEqual(0);
  expect(b.max.z).toBeLessThan(0.2);
  expect(b.min.y).toBeGreaterThan(holes[bays]!.y + 2);
  expect(b.max.y).toBeLessThan(holes[bays * 2]!.y);
  expect(tris).toBeLessThan(700);
});
it('is left out where there is no room for it', () => {
  expect(cut('order', holes.map((h) => ({ ...h, h: 3.1 }))).tris).toBe(0);
});
