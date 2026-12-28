import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import type { Kit } from '../src/slice/kit';
import type { Room } from '../src/slice/taproom';
import { flowerShop, guitarShop, optician } from '../src/slice/stockists';
import { outlineOf } from '../src/slice/guitars';
import { bargains, chemist, gadgetShop, jeweller, menders } from '../src/slice/cabinets';
import { barberShop, clothesShop, cornerShop, galleryRoom } from '../src/slice/trades';
import { made, misplaced, room, sizes } from './lib/rooms';

// GFX-MAP, step 105: the four thinnest shops left: two chairs, flat colours for pictures, nobody at all among the clothes or the groceries.
const STOCK = [0x3a4658, 0x8a3f3a, 0xc0aa7a];
const trades: [string, (k: Kit, q: Room) => void][] = [
  ['barber', barberShop],
  ['gallery', galleryRoom],
  ['clothes shop', (k, q) => clothesShop(k, q, STOCK)],
  ['corner shop', cornerShop],
  // Step 108: green balls in pails, guitars like building blocks, an all but empty optician's.
  ['flower shop', flowerShop],
  ['guitar shop', guitarShop],
  ["optician's", optician],
  // Step 315: a jeweller's of blank lit squares with nobody in it, a chemist's of nothing but bottles, a gadget shop with one white sheet for a wall.
  ["jeweller's", jeweller],
  ["chemist's", chemist],
  ['gadget shop', gadgetShop],
  // Step 316: four bare tables where telephones are mended; two heaps of boxes for a shop of everything.
  ['telephone shop', (k, q) => menders(k, q, STOCK)],
  ['shop of bargains', bargains],
];

for (const [name, build] of trades)
  describe(`a ${name}`, () => {
    it('stays inside its room and out of its door, whatever its size', () => {
      for (const q of sizes) expect(misplaced(build, q).slice(0, 2)).toEqual([]);
    });
    it('has somebody who works there and somebody who came in, and no crowd', () => {
      for (const w of [4.5, 7.5, 12]) {
        const { k } = made(build, room(w, 4.2));
        expect(k.people.filter((p) => p.apron !== 0).length, `${w}`).toBeGreaterThanOrEqual(1);
        expect(k.people.filter((p) => p.apron === 0).length).toBeGreaterThanOrEqual(1);
        expect(k.people.length).toBeLessThanOrEqual(6);
        for (const [i, a] of k.people.entries()) for (const b of k.people.slice(i + 1)) expect(Math.hypot(a.at.elements[12]! - b.at.elements[12]!, a.at.elements[14]! - b.at.elements[14]!)).toBeGreaterThan(0.4);
      }
    });
    it('is furnished all across, for a fair number of triangles', () => {
      for (const w of [4.5, 7.5, 12]) {
        const { parts, tris } = made(build, room(w, 4.2));
        const cells = new Set<number>();
        for (const { b } of parts) if (b.max.y > 0.7 && b.min.y < 2.4 && b.max.y - b.min.y > 0.1 && b.max.x - b.min.x < 2) for (let i = Math.floor((b.min.x / w) * 12); i <= (b.max.x / w) * 12; i++) cells.add(i);
        expect(cells.size, `${w}`).toBeGreaterThanOrEqual(10);
        expect(tris / w).toBeLessThan(3600);
      }
    });
    it('is the same every time, and not the same in every shop', () => {
      const of = (look: number) => made(build, room(7.5, 4.2, 0.5, look)).parts.map((p) => [...(p.g.getAttribute('color').array as Float32Array).slice(0, 3)].map((v) => v.toFixed(2)).join()).join('|');
      expect(of(9)).toBe(of(9));
      expect(of(9)).not.toBe(of(123456));
    });
  });

describe('a guitar', () => {
  it('has a waist, and an electric one has horns', () => {
    for (const kind of [0, 2, 4]) {
      const at = (y: number): number => {
        const l = outlineOf(kind, true);
        const xs = l.flatMap(([ax, ay], i) => {
          const [bx, by] = l[(i + 1) % l.length]!;
          return (ay - y) * (by - y) < 0 ? [ax + ((bx - ax) * (y - ay)) / (by - ay)] : [];
        });
        return Math.max(...xs) - Math.min(...xs);
      };
      expect(at(0.27)).toBeLessThan(at(0.115) * 0.8);
      expect(at(0.38)).toBeGreaterThan(at(0.27));
    }
    expect(outlineOf(2, true).length).toBeGreaterThan(10);
  });
});

// Step 624: the lit card of letters hung behind the front of the shelves on that wall, and spectacles stood through it.
it("an optician's letters are in front of the shelves they hang on", () => {
  const q = room(7.5, 4.2);
  const wall = q.d0 + q.d1 < q.x0 + q.x1 ? q.x1 : q.x0;
  const lit = made(optician, q).parts.filter(({ m, b }) => m === 'bulb' && b.max.y - b.min.y > 0.8);
  expect(lit.length).toBe(1);
  expect(Math.min(Math.abs(lit[0]!.b.min.x - wall), Math.abs(lit[0]!.b.max.x - wall))).toBeGreaterThan(GFX.shelving.deep);
});
