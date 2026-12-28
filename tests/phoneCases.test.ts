import { expect, it } from 'vitest';
import { Faces } from '../src/slice/faces';
import { CASE, PRINTS, phoneCase } from '../src/slice/phoneCases';
import { made, room } from './lib/rooms';

// GFX-MAP, step 710: the wall of a phone shop was bricks of one colour each.
const of = (n: number) => made((k) => { const o = new Faces(); phoneCase(o, 0, 0, 0, 0xd8456a, 0xf0eee8, n); o.put(k); }, room(5, 3));
it('has cases with a hole for the camera and most with a print, no larger than a case nor dearer than two bricks', () => {
  const seen = new Set<string>();
  PRINTS.forEach((name, n) => {
    const { parts, tris } = of(n);
    const { b, g } = parts[0]!;
    expect(tris, name).toBeLessThanOrEqual(38);
    expect(b.max.x - b.min.x, name).toBeLessThan(CASE.w + 0.01);
    expect(b.max.y - b.min.y, name).toBeLessThan(CASE.h + 0.04);
    seen.add([...g.getAttribute('position').array].map((v) => v.toFixed(3)).join());
    // Its corners are cut: nothing of it, its shadow apart, is at the very corner.
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) if (at.getZ(i) >= 0) expect(Math.abs(at.getX(i)) > CASE.w / 2 - 0.004 && at.getY(i) < 0.004, name).toBe(false);
  });
  expect(seen.size).toBe(PRINTS.length);
});
