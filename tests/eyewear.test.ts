import { expect, it } from 'vitest';
import { EYEWEAR, spectacles } from '../src/slice/eyewear';
import { made, room } from './lib/rooms';

// GFX-MAP, step 652: all the spectacles in all the opticians' were round.
const q = room(6, 4);
const one = (form: number, arms = false) => made((k) => spectacles(k, 3, 1.5, -1, 0.16, 0x18181a, arms, form), q);
it('come in seven shapes, as wide as they are asked to be, for less than sixty faces', () => {
  const shapes = new Set<string>();
  for (let i = 0; i < EYEWEAR; i++) {
    const { parts, tris } = one(i);
    const s = parts[0]!.b;
    expect(s.max.x - s.min.x, `${i}`).toBeGreaterThan(0.14);
    expect(s.max.x - s.min.x, `${i}`).toBeLessThan(0.19);
    expect(tris).toBeLessThan(60);
    shapes.add([s.min.y, s.max.y, s.max.x].map((v) => v.toFixed(4)).join());
  }
  expect(shapes.size).toBe(EYEWEAR);
});
it('and face the street on both sides of the nose', () => {
  const g = one(2).parts[0]!.g.getAttribute('position');
  for (let i = 0; i < g.count; i += 3) {
    const [ax, ay, bx, by, cx, cy] = [g.getX(i), g.getY(i), g.getX(i + 1), g.getY(i + 1), g.getX(i + 2), g.getY(i + 2)];
    expect((bx - ax) * (cy - ay) - (by - ay) * (cx - ax)).toBeGreaterThan(-1e-9);
  }
});
