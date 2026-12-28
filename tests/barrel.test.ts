import { expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { MODELS } from '../src/slice/props';

// GFX-MAP, step 616: seen through two sides of its glass the beer left on a barrel was the colour of cocoa.
it('beer on a barrel is not seen through its glass: no glass stands as low as the beer does', () => {
  const k = new Kit();
  MODELS.barrel!(k, {});
  const parts = k.pack(false);
  const of = (name: string): number[][] => {
    const p = parts.find((q) => q.name === name)!.position;
    return Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!]);
  };
  const near = (l: number[][], x: number, z: number): number[][] => l.filter((v) => Math.hypot(v[0]! - x, v[2]! - z) < 0.06);
  for (const [x, z] of [[0.12, 0.1], [-0.15, -0.04]] as const) {
    const beer = near(of('gloss'), x, z);
    const glass = near(of('glassware'), x, z);
    const top = Math.max(...beer.map((v) => v[1]!));
    expect(Math.min(...beer.map((v) => v[1]!))).toBeLessThan(0.955);
    expect(Math.min(...glass.map((v) => v[1]!))).toBeGreaterThan(top - 0.003);
    expect(Math.max(...glass.map((v) => v[1]!))).toBeGreaterThan(top + 0.02);
  }
});
