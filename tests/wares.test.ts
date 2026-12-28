import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { type ShopSpec, cornerWindow } from '../src/slice/shops';
import { WARES, type Ware, ware, waresOf } from '../src/slice/wares';

// Step 258: what stood in a corner window and along an arcade was a plain box.
const made = (build: (k: Kit) => void) => {
  const k = new Kit();
  k.lean = true;
  build(k);
  return k.pack(false).flatMap((p) => Array.from({ length: p.position.length / 3 }, (_, i) => [p.position[i * 3]!, p.position[i * 3 + 1]!, p.position[i * 3 + 2]!] as const));
};

describe('goods in a window', () => {
  it('each stands on its shelf, keeps to its place and is cheap', () => {
    for (const w of WARES) {
      const at = made((k) => ware(k, 'roomLit', w, 0, 1, 0, 1, 0x884422, new Rng(3)));
      const y = at.map((p) => p[1]);
      expect(Math.min(...y), w).toBeGreaterThan(0.995);
      expect(Math.min(...y), w).toBeLessThan(1.02);
      expect(Math.max(...y), w).toBeGreaterThan(1.07);
      expect(Math.max(...y), w).toBeLessThan(1.42);
      expect(Math.max(...at.map((p) => Math.abs(p[0]))), w).toBeLessThan(0.16);
      expect(Math.max(...at.map((p) => Math.abs(p[2]))), w).toBeLessThan(0.16);
      expect(at.length / 3, w).toBeLessThan(175);
    }
  });
  it('half the size, half as high', () => {
    const top = (s: number) => Math.max(...made((k) => ware(k, 'roomLit', 'hat', 0, 0, 0, s, 0x884422, new Rng(3))).map((p) => p[1]));
    expect(top(0.5)).toBeCloseTo(top(1) / 2, 3);
  });
  it('are what the shop sells', () => {
    const has = (g: ShopSpec['goods'], w: Ware) => expect(waresOf(g), g).toContain(w);
    has('books', 'books');
    has('shoes', 'shoes');
    has('cakes', 'cake');
    has('florist', 'vase');
    expect(waresOf('none').length).toBeGreaterThan(1);
  });
  it('a corner window has them, for little', () => {
    const spec = (goods: ShopSpec['goods']): ShopSpec => ({ id: 'x', paint: 0x3a2416, accent: 0xe6c172, sign: 'sg:X', goods, door: 0.5, lights: 2, riser: 0.5 });
    const n = (g: ShopSpec['goods']) => made((k) => cornerWindow(k, 2.4, spec(g), new Rng(1))).length / 3;
    expect(n('books')).not.toBe(n('cakes'));
    expect(n('cakes')).toBeLessThan(3400);
  });
  it('a record shop shows records (step 262), and no screens', () => {
    expect(waresOf('records')).toContain('record');
    expect(waresOf('records')).not.toContain('slab');
  });
});
