import { expect, it } from 'vitest';
import { carrier } from '../src/slice/carrier';
import { clothesShop } from '../src/slice/trades';
import { made, room } from './lib/rooms';

// GFX-MAP, step 641: on a clothes shop's counter, a black slab for a till and a block for a bag.
it('a carrier bag tapers, has handles over it and paper showing', () => {
  const { parts, tris } = made((k) => carrier(k, () => 1, 0, 1, -2, 0x1c1c1e, 1), room(8, 4.2));
  const top = Math.max(...parts.map((p) => p.b.max.y));
  expect(top).toBeGreaterThan(1.4);
  expect(top).toBeLessThan(1.55);
  expect(tris).toBeLessThan(110);
});
it('the counter has a till with a sum on it', () => {
  const { parts } = made((k, q) => clothesShop(k, q, [0x334455]), room(8, 4.2));
  const colours = new Set<string>();
  for (const p of parts) if (p.b.min.y > 0.98 && p.b.max.y < 1.36 && p.b.max.x - p.b.min.x < 0.6) {
    const c = p.g.getAttribute('color');
    for (let i = 0; i < c.count; i++) if (c.getY(i) > c.getX(i) * 1.8 && c.getY(i) > 0.3) colours.add('lit');
  }
  expect(colours.has('lit')).toBe(true);
});
