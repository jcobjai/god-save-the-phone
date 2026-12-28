import { describe, expect, it } from 'vitest';
import { sideLamp, sideFoot } from '../src/slice/blind';
import { GFX } from '../src/config';

/** GFX-MAP, step 750: a side wall was a sheet of stone with a window or two high up: a lamp on some, a creeper on others. */
const things = [{ x: 1, y: 1.9, w: 0.9, h: 1.1 }, { x: 5, y: 0.95, w: 0.95, h: 1.75 }];
const walls = Array.from({ length: 200 }, (_, n) => ({ w: 3 + (n % 9), n }));

describe('what else is on a side wall', () => {
  it('is a lamp on its share of them, clear of the windows and the ends', () => {
    const at = walls.map(({ w, n }) => ({ w, x: sideLamp(w, n, things) }));
    const lit = at.filter((q) => q.x !== null);
    expect(lit.length / at.length).toBeGreaterThan(GFX.side.lamp.share * 0.6);
    expect(lit.length / at.length).toBeLessThan(GFX.side.lamp.share * 1.4);
    for (const { w, x } of lit) {
      expect(x! > 0.5 && x! < w - 0.5).toBe(true);
      for (const t of things) if (t.y + t.h > GFX.side.lamp.y - 0.3) expect(x! < t.x - 0.2 || x! > t.x + t.w + 0.2).toBe(true);
    }
  });
  it('is a creeper on a few, its foot clear of everything', () => {
    const feet = walls.map(({ w, n }) => ({ w, x: sideFoot(w, n, things) })).filter((q) => q.x !== null);
    expect(feet.length).toBeGreaterThan(8);
    expect(feet.length).toBeLessThan(70);
    for (const { x } of feet) for (const t of things) expect(x! < t.x - 0.2 || x! > t.x + t.w + 0.2).toBe(true);
  });
});
