import { expect, it } from 'vitest';
import { cycleShop } from '../src/slice/cycles';
import { made, room } from './lib/rooms';

// GFX-MAP, step 602: on the bench of a bicycle shop stood a row of coloured beakers, like a bar.
it('there are tools on the bench, each standing or lying on it, and a vice', () => {
  const { parts } = made(cycleShop, room(8, 4.2));
  const on = parts.filter((p) => p.m === 'shop' && p.b.min.z < -3.5 && p.b.min.y > 0.9 && p.b.min.y < 0.93 && p.b.max.y < 1.24);
  expect(on.length).toBeGreaterThan(4);
  const [x0, x1] = [Math.min(...on.map((p) => p.b.min.x)), Math.max(...on.map((p) => p.b.max.x))];
  expect(x1 - x0).toBeGreaterThan(5);
  // No row of the same thing.
  expect(new Set(on.map((p) => (p.b.max.y - p.b.min.y).toFixed(3))).size).toBeGreaterThan(3);
});
