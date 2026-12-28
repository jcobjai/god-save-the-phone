import { pointed } from '../src/slice/facade';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { shopType } from '../src/map/shops';
import { Rng } from '../src/core/rng';
import { EMBLEMS, emblemOf, flowerBasket, hung } from '../src/slice/hung';
import { Kit } from '../src/slice/kit';
import type { ShopSpec } from '../src/slice/shops';
import { cafeSet } from '../src/slice/street';
import { posy } from '../src/slice/windowBox';

// GFX-MAP, step 110: only the hand-built street had anything hung on its fronts; no pub in the town had a sign.
const shop = (goods: ShopSpec['goods'], sign: string): ShopSpec => ({ id: 't_x', paint: 0x163a2c, accent: 0xe2c060, sign, goods, door: 0.5, lights: 4, riser: 0.35 });
const made = (w: number, s: ShopSpec): { m: string; b: THREE.Box3; n: number }[] => {
  const k = new Kit();
  k.lean = true;
  hung(k, w, s);
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute), n: g.getAttribute('position').count / 3 })));
};
const KINDS = ['pub', 'bar', 'barber', 'coffee', 'cakes', 'restaurant', 'books', 'guitars', 'records', 'tailor', 'shoes', 'jewels', 'glasses', 'florist', 'tattoo', 'bikes', 'bottles', 'fryer', 'theatre', 'lunch'] as const;

describe('what is hung on a shop front', () => {
  it('is out of the way of anybody under it, and on its own front', () => {
    for (const goods of KINDS) for (const w of [3.2, 5, 8, 13]) for (const n of 'ABCDEFGH')
      for (const { b, m } of made(w, shop(goods, `sg:${n}`))) {
        if (m === 'spill') continue; // Light: nobody walks into it.
        expect(b.min.x, `${goods} ${m} ${w}`).toBeGreaterThanOrEqual(-0.05);
        expect(b.max.x, `${goods} ${m} ${w}`).toBeLessThanOrEqual(w + 0.05);
        expect(b.max.z, `${goods} ${m}`).toBeLessThanOrEqual(1.35);
        if (b.max.z > 0.6) expect(b.min.y, `${goods} ${m}`).toBeGreaterThanOrEqual(2.4);
      }
  });
  it('gives every pub a sign of its own name, with flowers', () => {
    const names = shopType('pub').names;
    expect(new Set(names.map((n) => emblemOf(shop('pub', `sg:${n}`)))).size).toBe(names.length);
    for (const n of names) {
      expect(EMBLEMS[emblemOf(shop('pub', `sg:${n}`))!]).toBeDefined();
      const parts = made(8, shop('pub', `sg:${n}`));
      expect(parts.filter((p) => p.m === 'hungLeaf').length).toBeGreaterThan(20);
      // Over the name, not before it, and clear of an awning.
      for (const p of parts) if (p.m === 'hungLeaf') expect(p.b.min.y, n).toBeGreaterThan(3.68);
      // (2600 until step 678, whose two lanterns have bars, a floor and a roof: the dearest of the six is 2780.)
      expect(parts.reduce((t, p) => t + p.n, 0), n).toBeLessThan(2800);
    }
  });
  it('lights the front and the pavement under a pub\'s two lanterns by night (step 126)', () => {
    const k = new Kit();
    k.lean = true;
    hung(k, 7, { id: 'pub', sign: 'sg:THE CROOKED CROWN', goods: 'pub', door: 0.5, paint: 0, accent: 0, lights: 1, riser: 0.5 } as unknown as ShopSpec);
    const light = ((k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('spill') ?? []).map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
    expect(light.filter((b) => b.max.y - b.min.y > 1.5)).toHaveLength(2);
    expect(light.filter((b) => b.max.y - b.min.y < 0.01)).toHaveLength(2);
    // On its own front only.
    for (const b of light.filter((q) => q.max.y - q.min.y > 1.5)) expect(b.min.x > -0.01 && b.max.x < 7.01).toBe(true);
  });
  it('hangs a pub its flowers between the windows', () => {
    const k = new Kit();
    k.lean = true;
    hung(k, 9, shop('pub', 'sg:THE WET WHISTLE'), [2.5, 4.5, 6.5]);
    const leaves = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('hungLeaf')!.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute).getCenter(new THREE.Vector3()).x);
    for (const x of leaves) expect(Math.min(...[2.5, 4.5, 6.5].map((p) => Math.abs(p - x)))).toBeLessThan(0.5);
    for (const p of [2.5, 4.5, 6.5]) expect(leaves.some((x) => Math.abs(p - x) < 0.2)).toBe(true);
  });
  it('gives a barber a pole, some of the others a sign, and a shop that is shut nothing', () => {
    expect(made(6, shop('barber', 'sg:FADE AWAY')).some((p) => p.m === 'barberPole')).toBe(true);
    expect(made(6, shop('boarded', 'sg:TO LET'))).toHaveLength(0);
    const cafes = [...'ABCDEFGHIJKLMNOPQRSTUVWX'].map((n) => made(6, shop('coffee', `sg:${n}`)).length > 0);
    expect(cafes.filter(Boolean).length).toBeGreaterThan(6);
    expect(cafes.filter(Boolean).length).toBeLessThan(23);
  });
  it('draws every emblem inside its board', () => {
    for (const [name, draw] of Object.entries(EMBLEMS)) {
      let n = 0;
      draw((points) => {
        n++;
        for (const [x, y] of points) expect(Math.hypot(x, y), name).toBeLessThanOrEqual(1.001);
      }, 1, 2, 3);
      expect(n, name).toBeGreaterThanOrEqual(2);
    }
  });
});

describe('a leaf in a basket or a window box is pointed (GFX-MAP, step 254)', () => {
  it('two triangles as a card is, as long and as wide, but coming to a point at both ends', () => {
    const g = pointed(0.07, 0.1);
    const p = g.getAttribute('position');
    g.computeBoundingBox();
    expect(g.index!.count).toBe(6);
    expect(g.boundingBox!.max.y - g.boundingBox!.min.y).toBeCloseTo(0.1, 6);
    expect(g.boundingBox!.max.x - g.boundingBox!.min.x).toBeCloseTo(0.07, 6);
    let ends = 0;
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 1e-6) ends++;
    expect(ends).toBe(2);
  });
});

// GFX-MAP, step 271: a basket's flowers were square cards, and so was the bunch on a cafe table.
describe('flowers have petals', () => {
  const parts = (make: (k: Kit) => void, mat: string): Set<string> => {
    const k = new Kit();
    k.lean = true;
    make(k);
    const p = k.pack(false).find((q) => q.name === mat)!;
    const greens = new Set<string>();
    for (let i = 0; i < p.color.length; i += 9) greens.add(p.color[i]! > p.color[i + 1]! ? 'bloom' : 'leaf');
    let square = 0;
    // A square card: two triangles, each with a right angle between two sides as long as each other.
    // (Of a flower's colour: the basket itself is made of what it is made of.)
    for (let i = 0; i < p.position.length; i += 9) {
      if (p.color[i]! < 0.35) continue;
      const v = [0, 1, 2].map((q) => new THREE.Vector3().fromArray(p.position, i + q * 3));
      const e = [v[0]!.distanceTo(v[1]!), v[1]!.distanceTo(v[2]!), v[2]!.distanceTo(v[0]!)].sort((a, b) => a - b);
      if (Math.abs(e[0]! - e[1]!) < 1e-4 && Math.abs(e[2]! - e[0]! * Math.SQRT2) < 1e-4) square++;
    }
    if (square) greens.add('square');
    return greens;
  };
  it('in a basket', () => {
    expect([...parts((k) => flowerBasket(k, 0, 4, [0xd8324f, 0xf06a9a], new Rng(2)), 'hungLeaf')].sort()).toEqual(['bloom', 'leaf']);
    // Step 276: from across the street too, where it was a brown ball.
    const k = new Kit();
    k.lite = { ...GFX.fronts };
    flowerBasket(k, 0, 4, [0xd8324f, 0xf06a9a], new Rng(2));
    const seen = new Set<string>();
    let tris = 0;
    for (const p of k.pack(true)) {
      tris += p.position.length / 9;
      for (let i = 0; i < p.color.length; i += 9) seen.add(p.color[i]! > p.color[i + 1]! * 2.5 && p.color[i]! > 0.4 ? 'flower' : p.color[i + 1]! > p.color[i]! * 1.2 ? 'leaf' : 'rest');
    }
    expect([...seen].sort()).toEqual(['flower', 'leaf', 'rest']);
    expect(tris).toBeLessThan(260);
  });
  it('and what is on a table does not turn its chairs, where people sit', () => {
    const chairs = (seed: number): Float32Array => {
      const k = new Kit();
      cafeSet(k, 0, 0, 0, 0, new Rng(seed));
      return k.pack(false).find((p) => p.name === 'timber')!.position as Float32Array;
    };
    expect(chairs(7)).toEqual(chairs(5));
  });
  it('on a table', () => {
    expect([...parts((k) => posy(k, 0, 0.8, 0, [0xd8324f], new Rng(2)), 'leaf')].sort()).toEqual(['bloom', 'leaf']);
  });
});
