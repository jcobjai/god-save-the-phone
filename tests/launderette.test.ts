import { expect, it } from 'vitest';
import { launderette } from '../src/slice/launderette';
import { made, misplaced, room, sizes } from './lib/rooms';

it('stays inside its room and out of its door (GFX-MAP, step 421)', () => {
  for (const q of sizes) for (const look of [0, 1, 2]) expect(misplaced(launderette, { ...q, look }).slice(0, 2)).toEqual([]);
});
it('has washing going round in some of its machines, not in all, and is not dear', () => {
  const { k, parts, tris } = made(launderette, room(7.5, 4.2, 0.5, 1));
  expect(tris).toBeLessThan(13000);
  expect(k.people.length).toBeGreaterThan(0);
  const loads = new Set(parts.filter((p) => p.m === 'turn').map((p) => `${Math.round(((p.b.min.x + p.b.max.x) / 2) / 0.72)},${p.b.min.y > 0.95}`));
  expect(loads.size).toBeGreaterThan(3);
  expect(parts.filter((p) => p.m === 'glassware').length).toBeGreaterThan(loads.size);
});
// Step 590: the shirts on the rail in the window were cut from a plank, each with a white stripe down it, and hung from nothing.
it('hangs its shirts on hangers from the rail, folds in them', () => {
  const { parts } = made(launderette, room(7.5, 4.2, 0.5, 1));
  const near = parts.filter((p) => p.m === 'shop' && p.b.max.z > -0.75 && p.b.min.y > 0.7);
  expect(near.filter((p) => p.b.max.y > 1.6 && p.b.max.y < 1.66 && p.b.min.y > 1.45 && p.b.max.x - p.b.min.x < 0.05).length).toBeGreaterThan(5);
  const cloth = near.filter((p) => p.b.max.y - p.b.min.y > 0.6 && p.b.max.y < 1.6);
  expect(cloth.length).toBeGreaterThan(5);
  for (const { g } of cloth) {
    const c = g.getAttribute('color');
    expect(new Set(Array.from({ length: c.count }, (_, i) => Math.max(c.getX(i), c.getY(i), c.getZ(i)).toFixed(3))).size).toBeGreaterThan(12);
  }
});
