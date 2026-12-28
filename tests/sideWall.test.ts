import { describe, expect, it } from 'vitest';
import { goesOff, midDepth } from '../src/slice/rooms';

// GFX-MAP, step 326: of a side wall some 3 m deep, one of its two triangles went with the old front and one stayed.
describe('an old wall that runs back from a new front', () => {
  it('goes or stays as one: both its triangles are as deep as the wall', () => {
    for (const deep of [1.2, 2.9, 5]) {
      const [a, b, c, d] = [{ z: 0.1 }, { z: 0.1 - deep }, { z: 0.1 }, { z: 0.1 - deep }];
      expect(midDepth([a, b, d])).toBeCloseTo(midDepth([a, d, c]), 9);
      expect(midDepth([a, b, d])).toBeCloseTo(0.1 - deep / 2, 9);
    }
  });
  it('stays where it goes forward from the face, a house that stands out, and is no awning or sign', () => {
    const wall = (from: number, to: number, y: number): { y: number; z: number }[] => [{ y: 0, z: from }, { y, z: from }, { y, z: to }];
    expect(goesOff(wall(0, 3.2, 12), 0)).toBe(true);
    expect(goesOff(wall(0, 1.4, 12), 0)).toBe(false);
    expect(goesOff(wall(0, 3.2, 1), 0)).toBe(false);
    // Its parapet with it.
    expect(goesOff([{ y: 12, z: 0 }, { y: 12.7, z: 0 }, { y: 12.7, z: 3.2 }], 0)).toBe(true);
    // At a slant, looking back.
    expect(goesOff(wall(0, 3.2, 12), -0.7)).toBe(true);
    expect(goesOff(wall(0, 3.2, 12), 0.9)).toBe(false);
  });
});
