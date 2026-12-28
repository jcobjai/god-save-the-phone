import { expect, it } from 'vitest';
import { bankHall } from '../src/slice/bankHall';
import { made, misplaced, room, sizes } from './lib/rooms';

it('stays inside its room and out of its door (GFX-MAP, step 420)', () => {
  for (const q of sizes) for (const look of [0, 1, 2, 3]) expect(misplaced(bankHall, { ...q, look }).slice(0, 2)).toEqual([]);
});
it('has a strongroom door where there is wall enough, tellers and somebody waiting, and is not dear', () => {
  const big = made(bankHall, room(7.5, 4.2, 0.5, 1));
  expect(big.tris).toBeLessThan(11000);
  expect(big.k.people.length).toBeGreaterThan(2);
  const round = (w: number): number => made(bankHall, room(w, 4.2, 0.5, 1)).parts.filter(({ b }) => b.max.x - b.min.x > 1.5 && Math.abs(b.max.x - b.min.x - (b.max.y - b.min.y)) < 0.05).length;
  expect(round(7.5)).toBeGreaterThan(0);
  expect(round(4.5)).toBe(0);
});
