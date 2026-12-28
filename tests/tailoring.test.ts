import { expect, it } from 'vitest';
import { cutOf } from '../src/slice/tailoring';
import { mannequin, type Dress } from '../src/slice/mannequin';
import { made, room } from './lib/rooms';

// GFX-MAP, step 649: the coats in the windows of Oxford Street were smooth shells.
const q = room(4, 3);
const top = (cut: number): number => { for (let c = 0x203040; ; c += 0x010203) if (cutOf(c, 0) === cut) return c; };
const one = (d: Partial<Dress>) => made((k) => mannequin(k, { top: 0x7a1f2a, legs: 0x23262e, coat: 0, pose: 0, ...d }), q);
it('coats are cut in three ways, each over a shirt and with its buttons in front of the cloth', () => {
  const shapes = [0, 1, 2].map((c) => one({ top: top(c), coat: 0.58 }));
  expect(new Set(shapes.map((s) => s.tris)).size).toBe(3);
  for (const { parts, tris } of shapes) {
    expect(tris).toBeLessThan(970);
    // Something stands before the chest, and nothing far from it.
    const deep = Math.max(...parts.map((p) => p.b.max.z));
    expect(deep).toBeGreaterThan(0.13);
    expect(deep).toBeLessThan(0.3);
  }
});
it('the same dress is always cut the same', () => {
  expect(cutOf(0x7a1f2a, 1)).toBe(cutOf(0x7a1f2a, 1));
  expect(one({ gown: 0.5 }).tris).toBe(one({ gown: 0.5 }).tris);
});
