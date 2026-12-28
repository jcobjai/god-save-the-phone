import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { finery, saddle } from '../src/slice/newBike';
import { made, room } from './lib/rooms';

// GFX-MAP, step 720: a bicycle shop's bicycles had a block for a saddle, and nothing to stop them with.
it('has a saddle broad behind and narrow before, on two rails', () => {
  const { parts, tris } = made((k) => saddle(k, 0, 1, 0x6a4326), room(6, 4));
  const wide = (from: number, to: number): number => {
    let w = 0;
    for (const { g } of parts) { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) if (p.getX(i) >= from && p.getX(i) <= to) w = Math.max(w, Math.abs(p.getZ(i))); }
    return w;
  };
  expect(wide(-0.14, -0.04)).toBeGreaterThan(0.065);
  expect(wide(0.1, 0.16)).toBeLessThan(0.03);
  expect(tris).toBeLessThan(170);
});
it('has a lever and a cable to either hand, whatever its bars, and a bottle in the frame', () => {
  for (const kind of [0, 1, 2, 3]) {
    const { parts, tris } = made((k) => finery(k, kind, 0x2f7f86), room(6, 4));
    expect(Math.min(...parts.map((p) => p.b.min.z)), `${kind}`).toBeLessThan(-0.12);
    expect(Math.max(...parts.map((p) => p.b.max.z)), `${kind}`).toBeGreaterThan(0.12);
    expect(Math.max(...parts.map((p) => p.b.max.y)), `${kind}`).toBeLessThan(1.16);
    expect(tris, `${kind}`).toBeLessThan(230);
  }
});
it('is what the shop sells', () => expect(readFileSync('src/slice/cycles.ts', 'utf8')).toMatch(/finery\(k, kind, paint, far\)/));
