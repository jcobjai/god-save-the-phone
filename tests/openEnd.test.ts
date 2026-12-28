import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { SHOP_ROWS, shopType } from '../src/map/shops';
import { goodsFor, shopfront, type ShopSpec } from '../src/slice/shops';

// GFX-MAP, step 352: at a corner that is all one shop there is no side wall, but the bills on it hung there still: one saw their backs, three yellow boards.
const base: ShopSpec = { id: 't', paint: 0x223366, accent: 0xffffff, sign: 'sg:X', goods: 'theatre', door: 0.5, lights: 4, riser: 0.35, depth: 4 };
/** How many things as thin as a picture stand against (or where there would be) the side wall at `x`, clear of floor and ceiling. */
const hung = (s: ShopSpec, x: number): number => {
  const k = new Kit();
  shopfront(k, 7, s, new Rng(7));
  let n = 0;
  for (const g of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shop')!) {
    g.computeBoundingBox();
    const b = g.boundingBox!;
    if (Math.abs((b.min.x + b.max.x) / 2 - x) < 0.07 && b.max.x - b.min.x < 0.06 && b.min.y > 0.15 && b.max.y < 2.9 && b.max.z < -0.3 && b.max.y - b.min.y > 0.25 && b.max.z - b.min.z > 0.2) n++;
  }
  return n;
};

describe('an end with no wall', () => {
  for (const goods of ['theatre', 'tattoo', 'gallery', 'rails'] as const)
    it(`has nothing hung on it (${goods})`, () => {
      const s = { ...base, goods };
      expect(hung(s, 0.34)).toBeGreaterThan(0);
      expect(hung({ ...s, open: [true, false] }, 0.34)).toBe(0);
      if (goods !== 'rails') expect(hung({ ...s, open: [true, false] }, 6.66)).toBeGreaterThan(0);
    });
});

// Step 559: and in every shop of every name, whatever hangs there and of whatever it is made: pubs' dartboards, bars' posters and barbers' heads of hair hung on nothing.
describe('nothing hangs in the air at an open end', () => {
  const things = (s: ShopSpec, x: number): string[] => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 7, s, new Rng(7));
    const out: string[] = [];
    for (const [m, l] of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts) for (const g of l) {
      const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
      const c = b.getCenter(new THREE.Vector3());
      if (Math.abs(c.x - x) < 0.1 && b.max.x - b.min.x < 0.12 && b.min.y > 1.1 && b.max.y < 2.95 && b.max.z < -0.3 && b.max.y - b.min.y > 0.1 && b.max.z - b.min.z > 0.1) out.push(`${m} ${c.toArray().map((v) => v.toFixed(2)).join()}`);
    }
    return out;
  };
  const rows = SHOP_ROWS.map(({ type, name }) => ({ goods: goodsFor(shopType(type).display, type), sign: `sg:${name}`, id: `t_${type}` }));
  it('in any shop of any name', () => {
    const bad = new Map<string, string>();
    for (const r of rows) for (const e of [0, 1] as const) {
      const l = things({ ...base, ...r, open: e ? [false, true] : [true, false] }, e ? 6.66 : 0.34);
      if (l.length) bad.set(`${r.goods} ${r.sign} ${e}`, l.slice(0, 2).join(' | '));
    }
    expect([...bad]).toEqual([]);
  });

  // Step 583: a shop that keeps a corner is seen from behind by the one round it: what stood flush with its back wall flickered through.
  it('its back wall has a back of its own, clear of all that leans on it', () => {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 6, { id: 't', paint: 1, accent: 2, sign: 'sg:THE PROVING ROOM', goods: 'cakes', door: 0.5, lights: 4, riser: 0.35, depth: 3.4, open: [false, true] }, new Rng(7));
    const boxes = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([, l]) => l.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)));
    const sheets = boxes.filter((b) => b.max.z < -3.41 && b.max.z - b.min.z < 1e-4 && b.max.y - b.min.y > 3);
    expect(sheets.length).toBe(1);
    // Nothing of the shop's own reaches it, and it is not left bare.
    expect(boxes.filter((b) => b.max.z > -3.4 && b.min.z < -3.41)).toEqual([]);
    const behind = boxes.filter((b) => b.max.z < sheets[0]!.min.z && b.max.y - b.min.y > 0.4);
    expect(behind.length).toBeGreaterThanOrEqual(2);
  });
});
