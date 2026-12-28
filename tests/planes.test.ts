import { describe, expect, it } from 'vitest';
import { SKY } from '../src/config';
import { flightAt, type Flight } from '../src/render/planes';

// GFX-MAP, step 479: aeroplanes over London. Places are on a flat sheet over the rider: 1 = as far out as up (45 degrees).
const P = SKY.planes;
const all = (kind: 'high' | 'low', from = 0, to = 4000, step = 1): Flight[] => Array.from({ length: (to - from) / step }, (_, i) => flightAt(kind, 0, from + i * step));
describe('aeroplanes', () => {
  it('go straight, at one speed, and are far down the sky when one gives way to the next, its trail with it', () => {
    for (const kind of ['high', 'low'] as const) {
      const f = all(kind);
      let turns = 0;
      for (let i = 1; i < f.length; i++) {
        const [a, b] = [f[i - 1]!, f[i]!];
        const d = Math.hypot(b.x - a.x, b.z - a.z);
        if (d < P[kind].speed * 1.01) {
          expect(d).toBeCloseTo(P[kind].speed, 5);
          expect([b.dx, b.dz]).toEqual([a.dx, a.dz]);
          continue;
        }
        turns++;
        const tail = kind === 'high' ? P.high.trail : 0;
        expect(Math.hypot(a.x - a.dx * tail, a.z - a.dz * tail)).toBeGreaterThan(P.gone);
        expect(Math.hypot(b.x, b.z)).toBeGreaterThan(P.gone);
      }
      expect(turns).toBeGreaterThan(5);
    }
  });
  it('the high ones come from anywhere, the low ones all go down to the airport in the west', () => {
    const ways = new Set(all('high', 0, 20000, 100).map((f) => Math.round(Math.atan2(f.dx, f.dz))));
    expect(ways.size).toBeGreaterThan(3);
    for (const f of all('low', 0, 4000, 50)) expect(f.dx).toBeLessThan(-0.95);
  });
  it('pass near enough overhead to be seen', () => {
    for (const kind of ['high', 'low'] as const) expect(Math.min(...all(kind).map((f) => Math.hypot(f.x, f.z)))).toBeLessThan(0.8);
  });
  it('two of a kind are not one behind the other', () => {
    const [a, b] = [flightAt('high', 0, 500), flightAt('high', 1, 500)];
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.5);
  });
});
