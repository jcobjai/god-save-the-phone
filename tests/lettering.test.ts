import { describe, expect, it } from 'vitest';
import { coverage, flatten } from '../scripts/lib/outline';
import { GFX } from '../src/config';
import { laid, lettering, madeFrom } from '../src/map/lettering';
import { FACES, SIGNS, type Sign, signOf } from '../src/map/signs';
import { GRAND_FASCIAS } from '../src/map/tiles';

const names = [...new Set([...Object.keys(SIGNS), ...GRAND_FASCIAS])];
const signed = (n: string): Sign => signOf(n, 0, 0, true);

// GFX-MAP, step 266: the names were written in whatever typefaces a machine had, so signs differed from one to the next.
describe('names are drawn from outlines, not written in a typeface', () => {
  it('every name has its outline, made from the letters it has now (else: npm run letter-signs)', () => {
    for (const n of names) {
      const l = lettering(n);
      expect(l, n).not.toBeNull();
      expect(l!.from, n).toBe(madeFrom(n, signed(n).face));
      expect(l!.path.startsWith('M'), n).toBe(true);
    }
    expect(lettering('NOT A SHOP')).toBeNull();
  });
  it('no face reads as a system typeface', () => {
    for (const f of Object.values(FACES)) expect(f.font).toMatch(/\.ttf$/);
  });
  it('the letters fill their outline box, to the unit', () => {
    for (const n of names) {
      const l = lettering(n)!;
      const pts = flatten(l.path).flat();
      const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
      const [x0, y0, x1, y1] = l.box;
      for (const [a, b] of [[Math.min(...xs), x0], [Math.max(...xs), x1], [Math.min(...ys), y0], [Math.max(...ys), y1]] as const) expect(Math.abs(a - b), n).toBeLessThan(6);
    }
  });
  it('and stand in the middle of the board, inside it', () => {
    const { w, h } = GFX.merge.signs;
    for (const n of names) {
      const p = laid(n, signed(n), w, h)!;
      expect(p.long, n).toBeLessThanOrEqual(w * GFX.signs.most + 0.01);
      expect(p.tall, n).toBeLessThanOrEqual(h * GFX.signs.tall + 0.01);
      expect(p.tall, n).toBeGreaterThan(h * 0.24);
      const [x0, y0, x1, y1] = lettering(n)!.box;
      expect(p.x + ((x0 + x1) / 2) * p.k, n).toBeCloseTo(w / 2, 3);
      expect(p.y + ((y0 + y1) / 2) * p.k, n).toBeCloseTo(h / 2, 3);
    }
  });
});

describe('the far picture fills the same outlines', () => {
  const area = (d: string): number => coverage(flatten(d), 0, 0, 10, 10).reduce((n, v) => n + v, 0);
  it('covers what is inside, in parts of a pixel at the edge', () => {
    expect(area('M2 2L6 2L6 6L2 6Z')).toBeCloseTo(16, 1);
    expect(area('M2.5 2L6 2L6 6L2.5 6Z')).toBeCloseTo(14, 1);
  });
  it('leaves the hole in an O and none where two strokes cross', () => {
    expect(area('M1 1L9 1L9 9L1 9ZM3 3L3 7L7 7L7 3Z')).toBeCloseTo(48, 1);
    expect(area('M1 1L6 1L6 6L1 6ZM4 1L9 1L9 6L4 6Z')).toBeCloseTo(40, 1);
  });
  it('follows a curve', () => {
    expect(area('M0 5Q0 0 5 0L5 5Z')).toBeGreaterThan(14);
    expect(area('M0 5C0 2.24 2.24 0 5 0L5 5Z')).toBeCloseTo((Math.PI * 25) / 4, 0);
  });
});
