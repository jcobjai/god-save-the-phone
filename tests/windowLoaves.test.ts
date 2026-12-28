import { expect, it } from 'vitest';
import { bakery } from '../src/slice/bakery';
import { Faces } from '../src/slice/faces';
import { basket, boule, tinLoaf } from '../src/slice/windowLoaves';
import { made, room } from './lib/rooms';

// GFX-MAP, step 721: the bread in a baker's window was boxes and balls with corners, plainer than what stood on the shelves behind it.
const one = (put: (o: Faces) => void) => made((k) => { const o = new Faces(); put(o); o.put(k); }, room(6, 4));
it('stands on its shelf, inside its place, and is cheap', () => {
  for (const [name, put, wide, tall] of [
    ['tin', (o: Faces) => tinLoaf(o, 0, 1, 0, 0xb5742f, 1), 0.08, 0.17],
    ['boule', (o: Faces) => boule(o, 0, 1, 0, 0.105, 0xb5742f, 1), 0.12, 0.14],
    ['basket', (o: Faces) => basket(o, 0, 1, 0, [0xb5742f, 0xc98a42, 0x9a5c24], 1), 0.145, 0.15],
  ] as const) {
    const { parts, tris } = one(put);
    expect(Math.min(...parts.map((p) => p.b.min.y)), name).toBeCloseTo(1, 3);
    expect(Math.max(...parts.map((p) => p.b.max.y)), name).toBeLessThan(1 + tall);
    expect(Math.max(...parts.map((p) => Math.max(p.b.max.x, -p.b.min.x))), name).toBeLessThan(wide);
    expect(tris, name).toBeLessThan(230);
  }
});
it('is round: a boule has fourteen sides at least', () => {
  const { parts } = one((o) => boule(o, 0, 1, 0, 0.105, 0xb5742f, 1));
  const p = parts[0]!.g.getAttribute('position');
  const at = new Set<number>();
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 1.0001) at.add(Math.round((Math.atan2(p.getZ(i), p.getX(i)) * 180) / Math.PI));
  expect(at.size).toBeGreaterThanOrEqual(14);
});
it('leaves the shop inside its old limit', () => {
  expect(made(bakery, { ...room(8, 4.2), look: 0 }).tris).toBeLessThan(15000);
  expect(made(bakery, { ...room(8, 4.2), look: 0 }).tris).toBeGreaterThan(11000);
});
