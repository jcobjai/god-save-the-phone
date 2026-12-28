import { describe, expect, it } from 'vitest';
import { CityContext, type Prism, emitBuildings } from '../scripts/lib/buildings';
import { MeshBuilder } from '../scripts/lib/glb';

// GFX-MAP, step 280: where next door narrows to a point against a house, bits of the wall between were still drawn, though nobody can see there.
describe('the wall between two houses', () => {
  /** Triangles of the low house that stand in its east wall, against a tall one that narrows to `end` m at the south; `gap` m off. */
  const between = (end: number, gap = 0, passage = false): number => {
    const low: Prism = { id: 5, outer: [[0, 0], [8, 0], [8, 10], [0, 10]], holes: [], y0: 0, y1: 12, tags: { building: 'yes' } };
    const tall: Prism = { ...low, id: 6, outer: [[8 + gap, 0], [8 + gap + end, 0], [16, 10], [8 + gap, 10]], y1: 15 };
    const ctx = new CityContext([low, tall], []);
    if (passage) ctx.archways = new Map([[6, { inside: (q: readonly number[]) => q[1]! < 0.3 }]]) as unknown as typeof ctx.archways;
    let n = 0;
    const b = new MeshBuilder('t');
    const tri = b.addTri.bind(b);
    b.addTri = (...a: Parameters<typeof tri>): void => {
      if (a.slice(0, 3).every((v) => (v as unknown as number[])[0]! > 7.7 && (v as unknown as number[])[0]! < 8.01)) n++;
      tri(...a);
    };
    emitBuildings([low], ctx, () => b);
    return n;
  };
  it('is left out where they touch', () => expect(between(0.15)).toBe(0));
  it('and is there where one can look in between, or into a passage', () => {
    expect(between(0.15, 0.1)).toBeGreaterThan(0);
    expect(between(0.15, 0, true)).toBeGreaterThan(0);
  });
});
