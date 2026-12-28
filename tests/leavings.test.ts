import { describe, expect, it } from 'vitest';
import { lookOf } from '../src/slice/dining';
import { type Left, leftOf } from '../src/slice/leavings';
import { emptyShop } from '../src/slice/vacancy';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 725: three names had one brown room between them, with two lumps under sheets in it.
const NAMES: Record<string, Left> = { 'TO LET': 'gone', 'STILL CLOSING DOWN': 'going', 'MORE CANDY SOON': 'coming' };
const at = (name: string, w = 7.5, depth = 4.2, door = 0.5): ReturnType<typeof room> => room(w, depth, door, lookOf(`sg:${name}`));

describe('a shop between two shops', () => {
  it('is told by its name', () => {
    for (const [n, left] of Object.entries(NAMES)) expect(leftOf(lookOf(`sg:${n}`))).toBe(left);
    expect(leftOf(1)).toBeUndefined();
  });
  it('stays inside its room and out of its door', () => {
    for (const n of Object.keys(NAMES)) for (const q of sizes) expect(misplaced(emptyShop, { ...q, look: lookOf(`sg:${n}`) }).slice(0, 2), n).toEqual([]);
  });
  it('has nothing on a wall that is not there', () => {
    for (const n of Object.keys(NAMES)) expect(misplaced(emptyShop, { ...at(n), open: [true, true] }).slice(0, 2)).toEqual([]);
  });
  it('has a light on where somebody is at work or still selling, and none where nobody is', () => {
    const lit = (n: string): number => made(emptyShop, at(n)).parts.filter((p) => p.m === 'bulb').length;
    expect(lit('TO LET')).toBe(0);
    expect(lit('STILL CLOSING DOWN')).toBeGreaterThan(0);
    expect(lit('MORE CANDY SOON')).toBeGreaterThan(0);
  });
  it('has something in its window even in the narrowest, for few triangles, and nobody in it', () => {
    for (const n of Object.keys(NAMES)) {
      const { k, tris } = made(emptyShop, at(n, 14));
      expect(k.people.length).toBe(0);
      expect(tris, n).toBeLessThan(14 * 1200);
      const near = made(emptyShop, at(n, 4.5, 3, 0.2)).parts.filter((p) => p.b.max.y > 0.7 && p.b.max.y - p.b.min.y > 0.2);
      expect(near.length, n).toBeGreaterThan(3);
    }
  });
});
