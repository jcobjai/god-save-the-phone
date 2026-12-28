import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { shopType } from '../src/map/shops';
import { FARE, fareOf } from '../src/slice/fare';
import { Kit } from '../src/slice/kit';
import { PICTURES, SHEET } from '../src/slice/prints';
import { shopfront, type ShopSpec } from '../src/slice/shops';
import { lookOf } from '../src/slice/dining';

// GFX-MAP, step 450: what a restaurant asks, in a case by its door.
const names = shopType('restaurant').names;
it('every restaurant has a bill of fare of its own, and nobody else has one', () => {
  expect(new Set(names.map((n) => fareOf(lookOf(`sg:${n}`)))).size).toBe(names.length);
  expect(FARE.length).toBe(PICTURES.fare.length);
  expect(fareOf(lookOf('sg:FURNITURE'))).toBeUndefined();
});
it('hangs by the door at the height of the eyes, before the glass and clear of the way in', () => {
  for (const [w, door] of [[8, 0.5], [6, 0.05], [6, 0.95], [4, 0.5]] as const) {
    const k = new Kit();
    const s: ShopSpec = { id: 't', paint: 1, accent: 2, sign: `sg:${names[0]}`, goods: 'restaurant', door, lights: 4, riser: 0.35 };
    shopfront(k, w, s, new Rng(7));
    const at = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('prints')!.filter((g) => {
      const v = 1 - g.getAttribute('uv').getY(0);
      return v * SHEET.h > PICTURES.fare[0]!.y;
    }).map((g) => (g.computeBoundingBox(), g.boundingBox!));
    expect(at.length, `${w} ${door}`).toBe(1);
    expect(at[0]!.min.z).toBeGreaterThan(0.02);
    expect(at[0]!.max.z).toBeLessThan(0.14);
    expect(at[0]!.min.y).toBeGreaterThan(1.1);
    expect(at[0]!.max.y).toBeLessThan(1.8);
    expect(at[0]!.min.x).toBeGreaterThan(0);
    expect(at[0]!.max.x).toBeLessThan(w);
  }
});
