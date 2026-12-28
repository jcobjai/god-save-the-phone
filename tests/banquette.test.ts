import { expect, it } from 'vitest';
import * as THREE from 'three';
import { shopType } from '../src/map/shops';
import { banquette, BENCHES, benchOf } from '../src/slice/banquette';
import { lookOf } from '../src/slice/dining';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 665: a bench with black lines on it, in 866 restaurants.
const bench = (kind: number) => (k: Parameters<typeof banquette>[0], q: ReturnType<typeof room>): void => banquette(k, q.shade, kind, q.x0 + 0.02, q.x1 - 0.02, q.depth, 0x7a2f2a, 0x3a2416, 0xd6b060);
it('there are three, and the six houses have all of them between them', () => {
  expect(new Set(shopType('restaurant').names.map((n) => benchOf(lookOf(`sg:${n}`)))).size).toBe(BENCHES.length);
});
it('runs from wall to wall, stands clear of the tables, and is not flat', () => {
  for (const kind of BENCHES.keys()) {
    for (const q of sizes.filter((s) => s.depth > 2.2)) expect(misplaced(bench(kind), q).slice(0, 2), BENCHES[kind]).toEqual([]);
    const { parts, tris } = made(bench(kind), room(8, 4.2));
    expect(tris, BENCHES[kind]).toBeLessThan(1900);
    const all = parts.reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(all.max.x - all.min.x).toBeGreaterThan(7.4);
    // (The tables' cloths begin at 0.95 - 0.34 from the wall.)
    expect(all.max.z).toBeLessThanOrEqual(-4.2 + 0.611);
    const big = parts.reduce((a, p) => (p.g.getAttribute('position').count > a.g.getAttribute('position').count ? p : a)).g;
    const out = Array.from({ length: big.getAttribute('position').count }, (_, i) => i).filter((i) => Math.abs(big.getAttribute('position').getY(i) - 0.75) < 0.26).map((i) => big.getAttribute('position').getZ(i));
    expect(Math.max(...out) - Math.min(...out), BENCHES[kind]).toBeGreaterThan(0.03);
  }
});
