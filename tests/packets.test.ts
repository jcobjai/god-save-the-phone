import { shopfront } from '../src/slice/shops';
import { Rng } from '../src/core/rng';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { bargains, chemist } from '../src/slice/cabinets';
import { BARGAINS, LABELS, PACKETS, REMEDIES, TINS, packets, spirit, tin } from '../src/slice/packets';
import { PICTURES, SHEET } from '../src/slice/prints';
import { cornerShop } from '../src/slice/trades';
import { made, room } from './lib/rooms';

// GFX-MAP, step 544: the shelves of some two hundred corner shops were full of blocks of one colour with nothing on them.
const flat = (): number => 1;
const built = (f: (k: Kit) => void): { name: string; position: ArrayLike<number>; uv: ArrayLike<number> }[] => {
  const k = new Kit();
  k.lean = true;
  f(k);
  return k.pack(false);
};
/** Which of a kind's places each corner of what is printed lies in. */
const placesOf = (kind: 'packet' | 'tin' | 'remedy' | 'bargain', uv: ArrayLike<number>): Set<number> => new Set(Array.from({ length: uv.length / 2 }, (_, i) => PICTURES[kind].findIndex((p) => {
  const [x, y] = [uv[i * 2]! * SHEET.w, (1 - uv[i * 2 + 1]!) * SHEET.h];
  return x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h;
})));

describe('what is on the shelves of a shop (step 544)', () => {
  it('is a packet, a tin or a label each with its own place on the sheet, and no two alike', () => {
    expect([PICTURES.packet.length, PICTURES.tin.length, PICTURES.label.length]).toEqual([PACKETS.length, TINS.length, LABELS.length]);
    expect([PICTURES.remedy.length, PICTURES.bargain.length]).toEqual([REMEDIES.length, BARGAINS.length]);
    for (const l of [PACKETS, TINS, REMEDIES, BARGAINS]) expect(new Set(l.map((p) => `${p.name} ${p.sub}`)).size).toBe(l.length);
  });
  it('stands in a row, each packet with its own whole front, for fewer triangles than blocks', () => {
    const parts = built((k) => packets(k, flat, 5, 0, 1, 0, 0.1, 0.2, 0.07, 4, 0.115));
    expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(4 * 12);
    const front = parts.find((p) => p.name === 'prints')!;
    expect(front.position.length / 9).toBe(8);
    expect([...placesOf('packet', front.uv)]).toEqual([5]);
    const xs = Array.from(front.position).filter((_, i) => i % 3 === 0);
    expect(Math.min(...xs)).toBeCloseTo(0.0075);
    expect(Math.max(...xs)).toBeCloseTo(4 * 0.115 - 0.0075);
  });
  it('has its label round the front of a tin', () => {
    const parts = built((k) => tin(k, 3, 0, 0, 0, 0.038, 0.12));
    expect([...placesOf('tin', parts.find((p) => p.name === 'prints')!.uv)]).toEqual([3]);
    expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(24);
  });
  it('fills the wall of a corner shop', () => {
    const { parts } = made(cornerShop, room(5.8, 3));
    const seen = new Set<number>();
    for (const p of parts) if (p.m === 'prints') for (const i of placesOf('packet', p.g.getAttribute('uv').array)) seen.add(i);
    expect(seen.size).toBeGreaterThan(8);
  });
  // Step 545.
  it('goes for a chemist and a shop where all is cheap too, each with goods of its own', () => {
    for (const [shop, kind] of [[chemist, 'remedy'], [bargains, 'bargain']] as const) {
      const { parts } = made(shop, room(5.8, 3));
      const seen = new Set<number>();
      for (const p of parts) if (p.m === 'prints') for (const i of placesOf(kind, p.g.getAttribute('uv').array)) seen.add(i);
      seen.delete(-1);
      expect(seen.size, kind).toBeGreaterThan(4);
    }
  });
  // Step 551: behind the bar of five hundred pubs stood coloured outlines.
  it('is a bottle of one of four makes behind a bar, with a label', () => {
    const makes = [0, 1, 2, 3].map((which) => {
      const parts = built((k) => spirit(k, 0, 0, 0, 0x3a6a3a, 0.27, which));
      expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(64);
      const label = parts.find((p) => p.name === 'prints')!.position;
      const glass = parts.find((p) => p.name === 'shop')!.position;
      const reach = (a: ArrayLike<number>, c: number): number => Math.max(...Array.from(a).filter((_, j) => j % 3 === c));
      expect(reach(label, 2)).toBeGreaterThan(Math.max(...Array.from(glass).filter((_, j) => j % 3 === 2)) - 0.001);
      expect(reach(glass, 0)).toBeLessThan(0.06);
      expect(reach(glass, 1)).toBeLessThan(0.42);
      return `${reach(glass, 0).toFixed(3)} ${reach(glass, 1).toFixed(3)}`;
    });
    expect(new Set(makes).size).toBe(4);
  });
});

it('a gift shop\'s back wall has its presents by name too (step 561)', () => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, 7, { id: 't_gifts', paint: 1, accent: 2, sign: 'sg:MADE ELSEWHERE', goods: 'gifts', door: 0.5, lights: 4, riser: 0.35, depth: 4 }, new Rng(7));
  const back = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('prints')!.filter((g) => {
    const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    return b.max.z < -3.5 && b.max.z - b.min.z < 0.01 && b.max.x - b.min.x < 0.2;
  });
  expect(back.length).toBeGreaterThan(20);
});

// Step 563: the bins in a bargain shop's window were heaped with bare blocks, and the card over them had two red bars for writing.
it('a bargain bin is heaped with packets, and its card says what they were and what they are', () => {
  const { parts } = made(bargains, room(5.8, 3));
  const heap = parts.filter((p) => p.m === 'prints' && p.b.min.z > -0.75 && p.b.min.y > 0.5 && p.b.max.y < 1.05);
  expect(heap.length).toBeGreaterThan(10);
  const card = parts.filter((p) => p.m === 'shop' && p.b.min.y > 1.09 && p.b.max.y < 1.34 && p.b.min.z > -0.49 && p.b.max.x - p.b.min.x < 0.2);
  expect(card.length).toBeGreaterThan(10);
});
it('a mirror for making up in is round', () => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, 7, { id: 't_beauty', paint: 1, accent: 2, sign: 'sg:ROUGE TRADER', goods: 'beauty', door: 0.5, lights: 4, riser: 0.35, depth: 3 }, new Rng(7));
  const rings = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('bulb')!.filter((g) => {
    const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    return b.max.y - b.min.y > 0.8;
  });
  expect(rings.length).toBeGreaterThan(2);
  for (const g of rings) expect(new Set(Array.from({ length: g.getAttribute('position').count }, (_, i) => `${g.getAttribute('position').getX(i).toFixed(3)} ${g.getAttribute('position').getY(i).toFixed(3)}`)).size).toBeGreaterThan(24);
});

it('a coffee shop keeps its beans behind the counter in bags that say so (step 575)', () => {
  const k = new Kit();
  k.lean = true;
  shopfront(k, 7, { id: 't_coffee', paint: 1, accent: 2, sign: 'sg:GRIND & BEAR IT', goods: 'coffee', door: 0.5, lights: 4, riser: 0.35, depth: 4 }, new Rng(7));
  // (Those of the side shelves face along the wall; the menu boards are wider.)
  const back = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('prints')!.filter((g) => {
    const b = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    return b.max.z < -3.5 && b.max.z - b.min.z < 0.01 && b.max.x - b.min.x < 0.2;
  });
  expect(back.length).toBeGreaterThan(20);
});
