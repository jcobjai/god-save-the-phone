import { describe, expect, it } from 'vitest';
import { AERIALS } from '../src/config';
import { aerialOf, pointing, rooftop } from '../src/slice/aerials';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 477: every chimney on the skyline, and not one television under it.
describe('what is strapped to the chimneys', () => {
  const at = Array.from({ length: 400 }, (_, i) => [i * 7.3 - 900, i * 3.1] as const);
  it('is on some and not on others, and the same every time', () => {
    const all = at.map(([x, z]) => aerialOf(x, z));
    const share = all.filter(Boolean).length / all.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.85);
    expect(at.map(([x, z]) => aerialOf(x, z))).toEqual(all);
    // Of more than one height.
    expect(new Set(all.flatMap((a) => (a ? [a.mast.toFixed(1)] : []))).size).toBeGreaterThan(4);
  });
  it('looks one way all over town, whichever way the house does', () => {
    for (const [a, b] of [[[0, 0], [6, 0]], [[0, 0], [0, -6]], [[4, 4], [0, 1]]] as const) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      const [dx, dz] = pointing(a, b);
      // In the house's frame: x along it, z out of it, which is (-uz, ux).
      expect(ux * dx - uz * dz).toBeCloseTo(Math.sin(AERIALS.towards), 6);
      expect(uz * dx + ux * dz).toBeCloseTo(-Math.cos(AERIALS.towards), 6);
    }
  });
  it('stands on the stack, over the roof, light enough to have on every house', () => {
    const k = new Kit();
    for (let i = 0; i < 40; i++) rooftop(k, 0, 10, -2.2, [i * 11, 5], [i * 11 + 6, 5]);
    let [n, lo] = [0, 99];
    for (const { position: p } of k.pack(false)) {
      n += p.length / 9;
      for (let i = 1; i < p.length; i += 3) lo = Math.min(lo, p[i]!);
    }
    expect(n / 40).toBeLessThan(180);
    expect(lo).toBeGreaterThan(9.9);
  });
});
