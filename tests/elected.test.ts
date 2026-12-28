import { describe, expect, it } from 'vitest';
import { elected } from '../src/slice/elected';

/** GFX-MAP, step 751: a long wall is built in pieces, and the old picture has two triangles to the whole of it: a piece that held neither was put down as yellow brick, beside its red neighbours. */
describe('what a wall is made of', () => {
  const votes = (o: Record<string, number>): Map<string, number> => new Map(Object.entries(o));
  it('is what most of the old picture there is', () => {
    expect(elected([votes({ red: 2, stock: 5 })])).toBe('stock');
  });
  it('is what the whole wall is, for a piece of it', () => {
    expect(elected([votes({ red: 6, sooty: 1 }), votes({ sooty: 1 })])).toBe('red');
  });
  it('is what its house is where the old picture says nothing, and only then yellow brick', () => {
    expect(elected([votes({}), votes({}), votes({ stucco: 3 })])).toBe('stucco');
    expect(elected([votes({})])).toBe('stock');
  });
});
