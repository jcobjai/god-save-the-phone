import { expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { cycleShop } from '../src/slice/cycles';
import { skull } from '../src/slice/skull';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 427.
it('a bicycle shop keeps to its room, and has a wheel going round', () => {
  for (const q of sizes) for (const look of [1, 2]) expect(misplaced(cycleShop, { ...q, look }).slice(0, 2)).toEqual([]);
  const { parts, tris, k } = made(cycleShop, room(8, 4.2));
  expect(parts.some((p) => p.m === 'turn')).toBe(true);
  expect(k.people.length).toBeGreaterThan(0);
  expect(tris).toBeLessThan(16000);
});
it('a skull faces the street, with a crown on', () => {
  const k = new Kit();
  k.lean = true;
  skull(k, 0, 0, 0);
  const tris = [...(k as unknown as { parts: Map<string, { getAttribute(n: string): { count: number } }[]> }).parts.values()].flat().reduce((n, g) => n + g.getAttribute('position').count / 3, 0);
  expect(tris).toBeGreaterThan(200);
  expect(tris).toBeLessThan(900);
});
// Step 572: its wheels had sixteen corners, the tyres on the wall fourteen.
it('its tyres are round', () => {
  const { parts } = made(cycleShop, room(8, 4.2));
  let tyres = 0;
  for (const { b, g } of parts) {
    const [w, h] = [b.max.x - b.min.x, b.max.y - b.min.y];
    if (w < 0.5 || w > 1.5 || Math.abs(w - h) > 0.03 || b.max.z - b.min.z > 0.09 || b.max.z - b.min.z < 0.01) continue;
    const [x, y, p] = [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, g.getAttribute('position')];
    const corners = new Set(Array.from({ length: p.count }, (_, i) => [Math.hypot(p.getX(i) - x, p.getY(i) - y), Math.round((Math.atan2(p.getY(i) - y, p.getX(i) - x) * 180) / Math.PI + 360) % 360] as const).filter(([d]) => d > w / 2 - 0.008).map(([, a]) => a));
    expect(corners.size).toBeGreaterThanOrEqual(26);
    tyres++;
  }
  expect(tyres).toBeGreaterThan(10);
});
