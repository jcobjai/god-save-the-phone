import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { shopType } from '../src/map/shops';
import { Kit } from '../src/slice/kit';
import { shopfront, type ShopSpec } from '../src/slice/shops';

// GFX-MAP, steps 426 on: what is in a window goes by the shop's name, so the limit of tests/rooms.test.ts is held for every
// name of the kinds that have windows of their own, glass, door, ropes and shelves included.
const KINDS: readonly [string, ShopSpec['goods']][] = [['coffee', 'coffee'], ['optician', 'glasses'], ['florist', 'florist'], ['shoes', 'shoes'], ['records', 'records'], ['beauty', 'beauty'], ['jeweller', 'jewels'], ['phones', 'screens'], ['toys', 'toys'], ['sport', 'shoes'], ['tech', 'demo'], ['tattoo', 'tattoo'], ['boutique', 'shoes'], ['chemist', 'bottles'], ['gifts', 'gifts'], ['pub', 'pub'], ['corner', 'shelves'], ['bank', 'bank'], ['value', 'piles'], ['basics', 'rails'], ['foodhall', 'foodhall'], ['guitars', 'guitars'], ['moon', 'steamers'], ['gallery', 'gallery'], ['barber', 'barber'], ['lunch', 'lunch'], ['bar', 'bar'], ['books', 'books'], ['tailor', 'tailor'], ['hotel', 'hotel'], ['chicken', 'fryer'], ['department', 'counters'], ['restaurant', 'restaurant']];
const mats = new Proxy(new Map<string, THREE.Material>(), { get: (t, p) => (p === 'get' ? () => new THREE.MeshBasicMaterial() : p === 'has' ? () => true : Reflect.get(t, p)) });
export function whole(name: string, goods: ShopSpec['goods']): number {
  const k = new Kit();
  k.lean = true;
  shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: `sg:${name}`, goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
  return k.build(mats).children.reduce((n, o) => {
    const g = (o as THREE.Mesh).geometry;
    return n + (g.index ? g.index.count : g.getAttribute('position').count) / 3;
  }, 0);
}
it('no 8 m shop of any name is over 22,000 triangles', () => {
  for (const [type, goods] of KINDS) for (const n of shopType(type as Parameters<typeof shopType>[0]).names) expect(whole(n, goods), n).toBeLessThan(22000);
  // Step 460: the smallest kinds, whose names are given by street.
  for (const [goods, names] of [['fryer', ['BATTER & BANTER', 'MANGAL & MATE']], ['bikes', ['TWO WHEELS GOOD', 'NO RECEIPT CYCLES']], ['sweets', ['SUGAR SPLINTERS', 'SWEETS, ALLEGEDLY', 'NO PRICES SHOWN', 'MOSTLY VAPES']], ['screens', ['CRACKED GLASS & CO.']]] as const)
    for (const n of names) expect(whole(n, goods), n).toBeLessThan(22000);
});
// Step 606: in ten kinds of shop whoever served was down as a customer, who comes and goes by the hour and may be a builder.
it('somebody serves in every shop that has anybody in it', () => {
  const alone: string[] = [];
  for (const [type, goods] of KINDS) for (const name of shopType(type as Parameters<typeof shopType>[0]).names) {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 8, { id: 't', paint: 1, accent: 2, sign: `sg:${name}`, goods, door: 0.5, lights: 4, riser: 0.35 }, new Rng(7));
    if (k.people.length && !k.people.some((p) => p.apron)) alone.push(`${type} ${goods}`);
  }
  expect([...new Set(alone)]).toEqual([]);
});
