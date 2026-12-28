import { expect, it } from 'vitest';
import { PAINTED, SCROLL, hangingScroll } from '../src/slice/hangingScroll';
import { shell } from '../src/slice/shell';
import { made, room } from './lib/rooms';

// GFX-MAP, step 685: every Chinese restaurant hung the same two prints, by its name.
it('each painting is its own, flat on its scroll and inside it, and cheap', () => {
  const seen = new Set<string>();
  for (const [i, name] of PAINTED.entries()) {
    const { parts, tris } = made((k) => hangingScroll(k, (u, v, out) => [u, v, out], i, 1), room(8, 4));
    expect(tris, name).toBeLessThan(620);
    const painting = parts.at(-1)!;
    expect(painting.b.max.z - painting.b.min.z, name).toBeLessThan(0.012);
    expect(painting.b.min.z, name).toBeGreaterThan(0.0155);
    for (const [d, half, mid] of [['x', SCROLL.pw / 2, 0], ['y', SCROLL.ph / 2, SCROLL.up]] as const) {
      expect(painting.b.min[d], `${name} ${d}`).toBeGreaterThan(mid - half - 0.001);
      expect(painting.b.max[d], `${name} ${d}`).toBeLessThan(mid + half + 0.001);
    }
    seen.add([...painting.g.getAttribute('position').array].slice(0, 60).map((n) => n.toFixed(3)).join());
  }
  expect(seen.size).toBe(PAINTED.length);
});
it('hang in a Chinese restaurant and a bun shop, no prints with them; a lunch counter keeps its own', () => {
  const walls = (goods: 'roast' | 'steamers' | 'lunch'): string[] => made((k, q) => shell(k, { ...q, f0: q.x0, f1: q.x1, open: [false, false] }, goods, 0xccbb99, 0x554433, 5), room(6, 4.2)).parts.map((p) => p.m);
  for (const g of ['roast', 'steamers'] as const) expect(walls(g)).not.toContain('prints');
  expect(walls('lunch')).toContain('prints');
});
