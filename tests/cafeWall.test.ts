import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { CAFE_PAINT, CAFE_WALLS, COUNTERS, cafeWall, cafeWallOf } from '../src/slice/cafeWall';
import { lookOf } from '../src/slice/dining';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 426: cafes and coffee shops, near a thousand fronts, all had the same jars on the same two shelves.
it('are not all the same behind the counter', () => {
  const names = [...shopType('cafe').names, ...shopType('coffee').names];
  // (Step 440: jars and nothing else is for rooms too small for more.)
  const has = new Set(names.map((n) => CAFE_WALLS[cafeWallOf(lookOf(`sg:${n}`))]!));
  expect(CAFE_WALLS.filter((k) => !has.has(k))).toEqual(['jars']);
});
// Step 440: the commonest coffee shop there is, 177 of them, was the one with nothing but jars.
it('Hall & Filter keeps its hall, of filters, and nobody else does', () => {
  const kept = [...shopType('cafe').names, ...shopType('coffee').names].filter((n) => CAFE_WALLS[cafeWallOf(lookOf(`sg:${n}`))] === 'portraits');
  expect(kept).toEqual(['HALL & FILTER']);
  expect(COUNTERS).toHaveLength(CAFE_WALLS.length);
  expect(CAFE_PAINT).toHaveLength(CAFE_WALLS.length);
});
it('keep to the back wall, and leave a stretch of it for the menu', () => {
  for (const [i, name] of CAFE_WALLS.entries()) {
    for (const q of sizes) {
      expect(misplaced((k, r) => void cafeWall(k, r, i), q).slice(0, 2), name).toEqual([]);
      for (const p of made((k, r) => void cafeWall(k, r, i), q).parts) expect(p.b.max.z).toBeLessThan(-q.depth + 0.75);
    }
    const wide = room(8, 4.2);
    let left = [0, 0];
    const { tris } = made((k, q) => void (left = [...cafeWall(k, q, i)]), wide);
    expect(tris, name).toBeLessThan(4500);
    expect(left[1]! - left[0]!).toBeGreaterThan(2);
  }
});
// Step 555: its books were bricks in eight colours, when those of the bookshops had become books.
it('the one with books has those of the bookshops', () => {
  const { parts } = made((k, q) => void cafeWall(k, q, CAFE_WALLS.indexOf('books')), room(8, 4.2));
  const tones = new Set<string>();
  for (const { g } of parts) for (let i = 0, c = g.getAttribute('color'); i < c.count; i++) tones.add([c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(3)).join());
  expect(tones.size).toBeGreaterThan(30);
});
