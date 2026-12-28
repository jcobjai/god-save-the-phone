import { expect, it } from 'vitest';
import { bowl, ham, hangings, salami } from '../src/slice/charcuterie';
import { made, room } from './lib/rooms';

// GFX-MAP, step 717: the hand-built delicatessen sold drums, sticks and balls, half of them standing on nothing.
it('hangs hams and salamis by a string from the rail, tied round, their ends round', () => {
  for (const [name, put] of [['ham', (k: never) => ham(k, 0, 2.55, 0, 0.13, 0x9a3a2a)], ['salami', (k: never) => salami(k, 0, 2.55, 0, 0.34, 0x7a2a22)]] as const) {
    const { parts, tris } = made((k) => put(k as never), room(6, 4));
    const top = Math.max(...parts.map((p) => p.b.max.y));
    expect(top, name).toBeCloseTo(2.55, 2);
    expect(Math.min(...parts.map((p) => p.b.min.y)), name).toBeGreaterThan(1.95);
    expect(Math.max(...parts.map((p) => p.b.max.x)), name).toBeLessThan(0.15);
    expect(tris, name).toBeLessThan(260);
  }
});
it('fills a rail from end to end, keeping off its ends', () => {
  const { parts } = made((k) => hangings(k, 0, 5, -0.35, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), room(6, 4));
  expect(Math.min(...parts.map((p) => p.b.min.x))).toBeGreaterThanOrEqual(0);
  expect(Math.max(...parts.map((p) => p.b.max.x))).toBeLessThanOrEqual(5);
});
it('has bowls that stand on what they are put on, with something in them', () => {
  const b = made((k) => bowl(k, 0, 1, 0, 0.11, 2), room(6, 4));
  expect(Math.min(...b.parts.map((p) => p.b.min.y))).toBeCloseTo(1, 3);
  expect(b.tris).toBeLessThan(330);
});
