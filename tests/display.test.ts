import { describe, expect, it } from 'vitest';
import { DISPLAYS, display } from '../src/slice/display';
import { made, room } from './lib/rooms';

// GFX-MAP, step 620: every telephone in a telephone shop was lit and had nothing on.
const q = room(4, 4);
describe('what is on a telephone in a shop', () => {
  for (const [name, w, h] of [['a telephone', 0.072, 0.147], ['a laptop', 0.26, 0.165]] as const)
    it(`${name}: a different picture for each kind, in its frame, a hand's breadth of triangles`, () => {
      const seen = new Set<string>();
      for (let n = 0; n < DISPLAYS; n++) {
        const m = made((k) => display(k, 0, 1, 0, w, h, n), q);
        expect(m.parts.every((p) => p.m === 'bulb')).toBe(true);
        expect(m.tris).toBeLessThan(56);
        for (const p of m.parts) {
          expect(p.b.min.x).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
          expect(p.b.max.x).toBeLessThanOrEqual(w / 2 + 1e-6);
          expect(p.b.min.y).toBeGreaterThanOrEqual(1 - 1e-6);
          expect(p.b.max.y).toBeLessThanOrEqual(1 + h + 1e-6);
          expect(p.b.max.z - p.b.min.z).toBeLessThan(0.004);
        }
        const c = m.parts[0]!.g.getAttribute('color');
        const cols = new Set(Array.from({ length: c.count }, (_, i) => `${c.getX(i).toFixed(2)},${c.getY(i).toFixed(2)},${c.getZ(i).toFixed(2)}`));
        expect(cols.size, `${n}`).toBeGreaterThan(3);
        seen.add([...cols].sort().join('|'));
      }
      expect(seen.size).toBe(DISPLAYS);
    });
});
