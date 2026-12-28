import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { GFX } from '../src/config';
import * as T from '../src/slice/textures';

// GFX-MAP, step 549: red brick close to was three times as red as real brick is, and under a street lamp it was a cartoon's.
const lin = (v: number): number => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
describe('red brick', () => {
  const raw = T.rawOf({ kind: 'brick', args: [...GFX.redBrick.wall] });
  const mean = [0, 1, 2].map((c) => { let s = 0; for (let i = c; i < raw.map.length; i += 4) s += lin(raw.map[i]!); return s / (raw.w * raw.h); });
  it('has some brown and grey in it, bricks as well as the wall', () => {
    for (const [r, g, b] of GFX.redBrick.wall[0]) {
      expect(lin(r) / lin(g)).toBeLessThan(3.7);
      expect(lin(r) / lin(b)).toBeLessThan(6.5);
      expect(lin(r) / lin(g)).toBeGreaterThan(2.4);
    }
  });
  it('is the same from far off', () => {
    for (const f of ['red', 'warehouse']) mean.forEach((v, c) => expect(Math.abs(v / GFX.farWall.near[f]![c]! - 1), `${f} ${c} ${mean}`).toBeLessThan(0.03));
  });
  it('is what the streets are built with, over windows too', () => {
    expect(readFileSync('src/slice/slice.ts', 'utf8')).toContain('T.brick(...GFX.redBrick.wall)');
    const c = GFX.redBrick.arch;
    expect(lin((c >> 16) & 255) / lin((c >> 8) & 255)).toBeLessThan(3.7);
    expect(readFileSync('src/slice/town.ts', 'utf8')).not.toMatch(/0x9a3f2a|0x8a4530/);
  });
  it('is not dyed red again on the two churches', () => {
    for (const c of [GFX.redBrick.church, GFX.redBrick.chapel]) expect(lin((c >> 16) & 255) / lin(c & 255)).toBeLessThan(1.5);
    expect(readFileSync('src/slice/landmarks.ts', 'utf8')).toContain('GFX.redBrick.church');
  });
});
