import { expect, it } from 'vitest';
import { emptyShop, sheetAt } from '../src/slice/vacancy';
import { made, misplaced, room, sizes } from './lib/rooms';

it('stays inside its room and out of its door, whatever its size and whoever left (GFX-MAP, step 417)', () => {
  for (const q of sizes) for (const look of [0, 1, 2]) expect(misplaced(emptyShop, { ...q, look }).slice(0, 2)).toEqual([]);
});
it('has a sheet that lies on what is under it and comes down to the floor all round', () => {
  const over = (): number => 0.9;
  expect(sheetAt(0, 0, 0.8, 0.4, over)[1]).toBeCloseTo(0.9, 1);
  for (let a = 0; a < 6.3; a += 0.3) {
    const [x, y, z] = sheetAt(Math.cos(a), Math.sin(a), 0.8, 0.4, over);
    expect(y).toBeLessThan(0.05);
    expect(Math.abs(x) / 1.1 + Math.abs(z) / 0.7).toBeLessThan(2);
  }
});
it('is left in more ways than one, for few triangles, with nobody in it', () => {
  const shapes = new Set<string>();
  for (const look of [0, 1, 2]) {
    const { k, parts, tris } = made(emptyShop, room(7.5, 4.2, 0.5, look));
    expect(k.people.length).toBe(0);
    expect(tris).toBeLessThan(9000);
    shapes.add([...new Set(parts.map((p) => p.m))].sort().join() + parts.length);
  }
  expect(shapes.size).toBeGreaterThan(1);
});

// Step 565: the rounds of whitening were rings of twelve straight pieces.
it('has its glass whitened in strokes that go round and round, thick and thin', () => {
  const { parts } = made(emptyShop, room(7.5, 4.2, 0.5, 1));
  const rounds = parts.filter((p) => p.m === 'glassware' && p.b.max.z > -0.12 && p.b.min.z > -0.2);
  expect(rounds.length).toBeGreaterThan(20);
  for (const { g } of rounds.slice(0, 12)) {
    const p = g.getAttribute('position');
    const [cx, cy] = [(g.boundingBox ?? (g.computeBoundingBox(), g.boundingBox!)).getCenter(g.boundingBox!.min.clone())].flatMap((c) => [c.x, c.y]) as [number, number];
    const far = Array.from({ length: p.count }, (_, i) => Math.hypot(p.getX(i) - cx, p.getY(i) - cy));
    // One stroke from near the middle to the rim, of forty pieces and more.
    expect(p.count / 3).toBeGreaterThan(75);
    expect(Math.min(...far)).toBeLessThan(Math.max(...far) * 0.35);
  }
});
