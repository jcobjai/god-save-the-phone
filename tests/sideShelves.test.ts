import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { type ShopSpec, shopfront } from '../src/slice/shops';
import { PICTURES, SHEET } from '../src/slice/prints';
import { DRAWN, LENS, SCREENS, STOCKED, sideShelves } from '../src/slice/sideShelves';

// GFX-MAP, step 362: from along the pavement one sees the side wall of a shop first, and in two trades of three it was one flat sheet of colour.
const W = 6;
const spec = (goods: ShopSpec['goods'], depth: number, more: Partial<ShopSpec> = {}): ShopSpec => ({ id: 'x', paint: 0x224433, accent: 0xe0c070, sign: 'sgX', goods, door: 0.5, lights: 3, riser: 0.5, depth, ...more });
const boxes = (s: ShopSpec): { b: THREE.Box3; n: number }[] => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, W, s, new Rng(3));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([, l]) => l.map((g) => ({ b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute), n: (g.index?.count ?? g.getAttribute('position').count) / 3 })));
};
/** How much of a side wall, from the knee to over the head, has something against it. */
const covered = (s: ShopSpec, side: 0 | 1): number => {
  const near = boxes(s).map((q) => q.b).filter((b) => {
    const gap = side ? W - 0.34 - b.max.x : b.min.x - 0.34;
    return gap < 0.35 && gap > -0.05 && b.max.x - b.min.x > 0.004 && b.max.x - b.min.x < 0.8 && b.max.z < 0;
  });
  let [hit, all] = [0, 0];
  for (let z = -s.depth! + 0.2; z < -0.3; z += 0.1) for (let y = 0.9; y < 2.3; y += 0.1) { all++; if (near.some((b) => b.min.z <= z && b.max.z >= z && b.min.y <= y && b.max.y >= y)) hit++; }
  return hit / all;
};

describe('what stands against the side walls of a shop', () => {
  it('is its stock, on shelves, in a deep room and in a shallow one', () => {
    for (const goods of STOCKED) for (const depth of [4.2, 1.5, 0.8]) for (const side of [0, 1] as const) expect(covered(spec(goods, depth), side), `${goods} ${depth} ${side}`).toBeGreaterThan(0.45);
  });
  it('but nothing where there is no wall, or in an empty shop', () => {
    expect(covered(spec('books', 4.2, { open: [true, false] }), 0)).toBeLessThan(0.2);
    expect(covered(spec('boarded', 4.2), 0)).toBe(0);
  });
  // Step 546: a café's, a baker's and a gift shop's were blank boxes with a pale patch.
  it('says on every box what it is, in each trade that sells by the box', () => {
    for (const [goods, kind] of [['shelves', 'packet'], ['bottles', 'remedy'], ['coffee', 'bean'], ['cakes', 'cakebox'], ['gifts', 'present'], ['toys', 'present']] as const) {
      const k = new Kit();
      k.lean = true;
      sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, spec(goods, 4), 77, () => 1);
      const prints = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('prints') ?? [];
      expect(prints.length, goods).toBeGreaterThan(20);
      const top = Math.max(...PICTURES[kind].map((p) => p.y + p.h));
      for (const g of prints) for (let i = 0, uv = g.getAttribute('uv'); i < uv.count; i++) {
        const y = (1 - uv.getY(i)) * SHEET.h;
        expect(uv.getX(i) * SHEET.w).toBeGreaterThan(1536);
        expect(y > PICTURES[kind][0]!.y && y < top, goods).toBe(true);
      }
    }
  });
  // Step 567: a telephone shop's were white boxes with nothing on them.
  it('has a telephone on every box in a shop that sells them', () => {
    for (const goods of ['screens', 'demo'] as const) {
      const k = new Kit();
      k.lean = true;
      const lit: number[] = [];
      const add = k.add.bind(k);
      k.add = (mat, g, color, shade) => { lit.push(color ?? 0); add(mat, g, color, shade); };
      sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, spec(goods, 4), 77, () => 1);
      // The glass of one, and at least four pictures lit on them.
      expect(lit.filter((c) => c === 0x15171c).length, goods).toBe(2);
      expect(SCREENS.filter((c) => lit.includes(c)).length, goods).toBeGreaterThan(3);
    }
  });
  // Step 570: a florist's were green and pink blocks.
  it('has flowers in pots at a florist\'s', () => {
    const k = new Kit();
    k.lean = true;
    sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, spec('florist', 4), 77, () => 1);
    const sheets = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('bunches') ?? [];
    // Three sheets a bunch.
    expect(sheets.length).toBeGreaterThan(3 * 30);
    for (const g of sheets) {
      const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
      expect(b.min.x > 0 && b.max.x < 6).toBe(true);
      expect(b.max.x < 0.42 || b.min.x > 5.58).toBe(true);
    }
  });
  // Step 574: a department store's and an optician's were a few plain blocks.
  it('has handbags, tied boxes and spectacles where those are sold', () => {
    const colors = (goods: ShopSpec['goods']): Map<number, number> => {
      const k = new Kit();
      k.lean = true;
      const seen = new Map<number, number>();
      const add = k.add.bind(k);
      k.add = (mat, g, color, shade) => { seen.set(color ?? 0, (seen.get(color ?? 0) ?? 0) + g.getAttribute('position').count / 6); add(mat, g, color, shade); };
      sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, spec(goods, 4), 77, () => 1);
      return seen;
    };
    // Ribbons and clasps, all of the one gilt; two lenses to a pair.
    expect(colors('counters').get(0xd9a93e)).toBeGreaterThan(25);
    const lenses = colors('glasses').get(LENS)!;
    expect(lenses).toBeGreaterThan(40);
    expect(lenses % 4).toBe(0);
  });
  it('keeps within the room', () => {
    for (const depth of [4.2, 0.8]) for (const { b } of boxes(spec('shelves', depth))) expect(b.min.z).toBeGreaterThan(-depth - 0.06);
  });
  // Step 363.
  const lined = (s: ShopSpec, side: 0 | 1, from: number, to: number): number => {
    const near = boxes(s).map((q) => q.b).filter((b) => (side ? W - 0.34 - b.max.x : b.min.x - 0.34) < 0.06 && b.max.x - b.min.x > 0.004 && b.max.x - b.min.x < 0.3 && b.max.z <= 0.01);
    let [hit, all] = [0, 0];
    for (let z = -to; z < -from; z += 0.05) for (let y = 0.9; y < 2.3; y += 0.1) { all++; if (near.some((b) => b.min.z <= z && b.max.z >= z && b.min.y <= y && b.max.y >= y)) hit++; }
    return hit / all;
  };
  it('begins at the window with panelling, in any trade', () => {
    for (const goods of ['books', 'restaurant', 'pub', 'barber', 'rails', 'bottles'] as const) for (const side of [0, 1] as const) expect(lined(spec(goods, 4.2), side, 0.1, 0.6), `${goods} ${side}`).toBeGreaterThan(0.9);
    expect(lined(spec('boarded', 4.2), 0, 0.1, 0.6)).toBeLessThan(0.1);
  });
  it('is pictures in a restaurant, a shallow one too', () => {
    for (const depth of [4.2, 1.5]) for (const side of [0, 1] as const) expect(lined(spec('restaurant', depth), side, 0.75, depth - 0.1), `${depth} ${side}`).toBeGreaterThan(0.12);
  });
  it("is velvet and gold at a jeweller's, not pale boxes", () => {
    // Step 458.
    const k = new Kit();
    shopfront(k, W, spec('jewels', 4.2), new Rng(3));
    const l = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shop')!;
    let [gold, n] = [0, 0];
    for (const g of l) {
      const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
      for (let i = 0; i < p.count; i += 3) {
        if (p.getX(i) > 0.34 + GFX.shelving.deep + 0.01 || p.getZ(i) > -0.8 || p.getZ(i) < -3.6 || p.getY(i) < 0.6 || p.getY(i) > 2.3) continue;
        n++;
        if (c.getX(i) > c.getZ(i) * 4 && c.getX(i) > 0.3) gold++;
      }
    }
    expect(gold).toBeGreaterThan(40);
    expect(n).toBeLessThan(1600);
  });
  it('is not all of one kind: books are not bottles', () => {
    const wide = (g: ShopSpec['goods']): string => [...new Set(boxes(spec(g, 4.2)).filter(({ b }) => b.max.x < 0.7 && b.max.z < -0.6 && b.min.y > 0.4).map(({ b }) => (b.max.z - b.min.z).toFixed(2)))].sort().join();
    expect(wide('books')).not.toBe(wide('bottles'));
  });
});
// Step 622: a bicycle shop's and a vape shop's were boxes with a blank pale patch.
it('has something drawn on the boxes of a bicycle shop and a vape shop, and helmets by the wheels', () => {
  for (const goods of ['bikes', 'vape'] as const) {
    const k = new Kit();
    k.lean = true;
    const seen = new Map<number, number>();
    const add = k.add.bind(k);
    k.add = (mat, g, color, shade) => {
      seen.set(color ?? 0, (seen.get(color ?? 0) ?? 0) + g.getAttribute('position').count);
      add(mat, g, color, shade);
    };
    sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, spec(goods, 4), 77, () => 1);
    expect(seen.has(0xdad4c6), `${goods}: a blank patch`).toBe(false);
    expect(seen.get(DRAWN[goods]) ?? 0, goods).toBeGreaterThan(200);
  }
});
// Step 629: a beauty shop's, a delicatessen's and a food hall's were one skittle over and over.
it('has gilt lids on the creams of a beauty shop, and the grocers\' own labels where one eats', () => {
  for (const goods of ['beauty', 'deli', 'foodhall'] as const) {
    const k = new Kit();
    k.lean = true;
    let caps = 0;
    const lid = new THREE.Color(0xd9a93e).multiplyScalar(1.08).getHex();
    const add = k.add.bind(k);
    k.add = (mat, g, color, shade) => {
      if (color === lid) caps += g.getAttribute('position').count / 6;
      add(mat, g, color, shade);
    };
    sideShelves(k, { x0: 0, x1: 6, depth: 4, open: [false, false] }, spec(goods, 4), 77, () => 1);
    const prints = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('prints') ?? [];
    if (goods === 'beauty') expect(caps).toBeGreaterThan(40);
    else expect(prints.length, goods).toBeGreaterThan(20);
  }
});
