import { expect, it } from 'vitest';
import { Faces } from '../src/slice/faces';
import { WITH, cakeStand, layerCake } from '../src/slice/layerCake';
import { made, room } from './lib/rooms';

// GFX-MAP, step 711: the cakes in a cake shop's window were drums with eight sides.
const of = (put: (o: Faces) => void) => made((k) => { const o = new Faces(); put(o); o.put(k); }, room(5, 3));
it('has cakes that are round, with something about each, and not too dear', () => {
  WITH.forEach((name, n) => {
    const { parts, tris } = of((o) => layerCake(o, 0, 0, 0, 0.13, 0.11, 0xe98aa8, 0xfff6ea, 0xd8a860, n));
    const { b, g } = parts[0]!;
    expect(tris, name).toBeLessThan(330);
    expect(b.max.y, name).toBeLessThan(0.16);
    expect(Math.max(b.max.x, b.max.z, -b.min.x, -b.min.z), name).toBeLessThan(0.155);
    const at = g.getAttribute('position');
    const round = new Set<string>();
    for (let i = 0; i < at.count; i++) if (Math.abs(Math.hypot(at.getX(i), at.getZ(i)) - 0.13) < 0.0005) round.add(Math.atan2(at.getZ(i), at.getX(i)).toFixed(2));
    expect(round.size, name).toBeGreaterThanOrEqual(12);
  });
});
it('stands them on a plate that holds them', () => {
  const { b } = of((o) => cakeStand(o, 0, 0, 0, 0.3, 0.165)).parts[0]!;
  expect(b.max.x).toBeGreaterThan(0.16);
  expect(b.max.y).toBeCloseTo(0.314, 3);
});
