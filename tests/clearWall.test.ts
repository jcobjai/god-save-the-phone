import { describe, expect, it } from 'vitest';
import { CityContext, type Prism, emitBuildings } from '../scripts/lib/buildings';
import { MeshBuilder } from '../scripts/lib/glb';

// GFX-MAP, step 299: the walls of a tall house over its neighbours' roofs had windows and nothing else: flat boards on the skyline.
describe('a tall house over a low one', () => {
  const low: Prism = { id: 5, outer: [[0, 0], [12, 0], [12, 12], [0, 12]], holes: [], y0: 0, y1: 10, tags: { building: 'yes' } };
  /** How far out from its west wall the tall house comes, at each height, over the low one. */
  const out = (id: number): { cornice: number; band: number } => {
    const tall: Prism = { ...low, id, outer: [[12, 0], [24, 0], [24, 12], [12, 12]], y1: 30 };
    const r = { cornice: 0, band: 0 };
    const b = new MeshBuilder('t');
    b.addTri = (...a: Parameters<typeof b.addTri>): void => {
      const v = a.slice(0, 3) as unknown as number[][];
      if (v.some((q) => q[0]! > 13)) return;
      for (const [x, y] of v as [number, number][]) {
        if (y > 28) r.cornice = Math.max(r.cornice, 12 - x);
        else if (y > 11) r.band = Math.max(r.band, 12 - x);
      }
    };
    emitBuildings([tall], new CityContext([low, tall], []), () => b);
    return r;
  };
  const all = Array.from({ length: 40 }, (_, i) => out(100 + i));
  it('has a cornice there, nearly always', () => expect(all.filter((r) => r.cornice > 0.25).length).toBeGreaterThan(28));
  it('and a stone course under its windows, more often than not', () => expect(all.filter((r) => r.band > 0.05).length).toBeGreaterThan(18));
});
