import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { quoins } from '../src/slice/quoins';

// GFX-MAP, step 344: the corner stones of the church on the piazza hung in the air half a metre off its walls.
describe('stones at a corner', () => {
  const boxes: { x: number; y: number; z: number; w: number; h: number; d: number }[] = [];
  const k = new Kit();
  k.box = ((_: string, x: number, y: number, z: number, w: number, h: number, d: number) => void boxes.push({ x, y, z, w, h, d })) as Kit['box'];
  quoins(k, { x: [-10, 6], z: [-5, 5], y: [0.7, 10.6] }, [0xffffff, 0xeeeeee]);
  it('lie in the wall, only just proud of both its faces', () => {
    expect(boxes.length).toBeGreaterThan(40);
    for (const b of boxes) {
      const [ox, oz] = [Math.max(b.x + b.w / 2 - 6, -10 - (b.x - b.w / 2)), Math.max(b.z + b.d / 2 - 5, -5 - (b.z - b.d / 2))];
      for (const o of [ox, oz]) expect(o).toBeGreaterThan(0.01), expect(o).toBeLessThan(0.08);
    }
  });
  it('stand one on the other, long and short by turns, from foot to top', () => {
    const one = boxes.filter((b) => b.x > 0 && b.z > 0).sort((a, b) => a.y - b.y);
    expect(one[0]!.y).toBeCloseTo(0.7, 5);
    expect(one.at(-1)!.y + one.at(-1)!.h).toBeCloseTo(10.6, 1);
    for (let i = 1; i < one.length; i++) {
      expect(one[i]!.y - one[i - 1]!.y - one[i - 1]!.h).toBeLessThan(0.05);
      expect(one[i]!.w > one[i]!.d).toBe(one[i - 1]!.w < one[i - 1]!.d);
    }
  });
});
