import { expect, it } from 'vitest';
import { FLACONS, flacon, lipstick, palette } from '../src/slice/cosmetics';
import { made, room } from './lib/rooms';

// GFX-MAP, step 573: scent was a coloured block with a gilt block on it, on every counter of every department store.
const q = room(8, 4.2);
it('scent comes in several bottles, each standing on its foot, stoppered, and cheap', () => {
  const seen = new Set<string>();
  for (let i = 0; i < FLACONS; i++) {
    const { parts, tris } = made((k) => flacon(k, i, 1, 0.8, -1, 0xe8a0a8, 0.16), q);
    expect(tris).toBeLessThan(44);
    const [low, high] = [Math.min(...parts.map((p) => p.b.min.y)), Math.max(...parts.map((p) => p.b.max.y))];
    expect(low).toBeCloseTo(0.8, 2);
    expect(high - low).toBeGreaterThan(0.12);
    expect(high - low).toBeLessThan(0.21);
    for (const { b } of parts) expect(b.max.x - b.min.x).toBeLessThan(0.13);
    seen.add(parts.map((p) => p.g.getAttribute('position').count).join());
  }
  expect(seen.size).toBeGreaterThan(2);
});
it('a lipstick is cut aslant, a palette has a mirror and its colours', () => {
  const stick = made((k) => lipstick(k, 0, 0, 0, 0xc8324a), q);
  const top = stick.parts.at(-1)!.g.getAttribute('position');
  const ys = Array.from({ length: top.count }, (_, i) => top.getY(i));
  expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(0.015);
  expect(stick.tris).toBeLessThan(50);
  expect(made((k) => palette(k, 0, 0, 0, [1, 2, 3, 4]), q).parts.length).toBeGreaterThanOrEqual(6);
});
