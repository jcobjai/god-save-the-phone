import * as THREE from 'three';
import { expect, it } from 'vitest';
import { GFX } from '../src/config';
import type { Building } from '../src/slice/front';
import { marquee, marqueeAt, underMarquee } from '../src/slice/marquee';
import { clockAt } from '../src/slice/storeClock';
import { made, room } from './lib/rooms';

// GFX-MAP, step 653: one went into a department store by the same door as into a chemist's.
const store = (i: number, more: Partial<Building> = {}): Building => ({
  a: [i * 6, 0], b: [i * 6 + 5.6, 0], h: 19, wall: 'portland', wallColor: 0xffffff, bays: 3, storeys: 4, winW: 1.1,
  win: { dress: 'key', panes: [2, 2], frame: 0, stone: 'portland', stoneColor: 0 }, trim: 'portland', trimColor: 0, top: 'bracket',
  shop: { id: 't_department', paint: 0, accent: 0, sign: 'sgX', goods: 'counters', door: 0.5, lights: 3, riser: 0.4 }, ...more,
});
it('one store in some has one, over its door, and never with a clock or an awning', () => {
  let some = 0;
  for (let i = 0; i < 200; i++) {
    const m = marqueeAt(5.6, store(i));
    expect(marqueeAt(5.6, store(i, { shop: { ...store(i).shop, goods: 'rails' } }))).toBeUndefined();
    // It hangs instead of an awning, not over one.
    const shaded = store(i, { shop: { ...store(i).shop, awning: { a: 0, b: 0, drop: 1 } } });
    expect(underMarquee(5.6, shaded).shop.awning === undefined).toBe(!!m);
    if (!m) continue;
    some++;
    expect(clockAt(5.6, store(i))).toBeUndefined();
    expect(m.x - m.wide / 2).toBeGreaterThan(0.4);
    expect(m.x + m.wide / 2).toBeLessThan(5.2);
  }
  expect(some).toBeGreaterThan(15);
  expect(some).toBeLessThan(60);
});
it('hangs over heads, off the wall and short of the kerb, lit from beneath', () => {
  const { parts, tris } = made((k) => marquee(k, 3, 4.5, 4.2), room(8, 4));
  const b = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
  expect(b.min.y).toBeGreaterThan(4.2);
  expect(b.min.z).toBeGreaterThanOrEqual(-0.001);
  expect(b.max.z).toBeLessThan(GFX.marquee.out + 0.12);
  expect(parts.filter((p) => p.m === 'lamp').length).toBeGreaterThan(8);
  expect(tris).toBeLessThan(1500);
});
