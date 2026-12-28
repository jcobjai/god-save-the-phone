import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';
import { officeOf } from '../src/slice/office';
import { plateOf } from '../src/slice/plateGlass';
import type { ShopSpec } from '../src/slice/shops';

// GFX-MAP, step 245: under every block of glass and concrete the shops had panelled pilasters, scrolls and swan-necked lamps.
const old: ShopSpec = { id: 't_books', paint: 0x23402f, accent: 0xe2c878, sign: 'sg:X', goods: 'books', door: 0.5, lights: 4, riser: 0.55 };
const block = (shop: ShopSpec): Building => ({
  a: [0, 0], b: [12, 0], h: 24, wall: 'concrete', wallColor: 0xffffff, bays: 6, storeys: 4, winW: 1.1,
  win: { dress: 'plain', panes: [2, 1], frame: 0x22262a, stone: 'concrete', stoneColor: 0xd8d6d0 },
  trim: 'concrete', trimColor: 0xd8d6d0, top: 'none', caps: [true, true], shop, office: officeOf('concrete', 24, 12, 5),
});
const O = officeOf('concrete', 24, 12, 5);
const make = (shop: ShopSpec): Map<string, THREE.BufferGeometry[]> => {
  const k = new Kit();
  k.lean = true;
  building(k, 12, block(shop), new Rng(3));
  return (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
};
const box = (g: THREE.BufferGeometry): THREE.Box3 => (g.computeBoundingBox(), g.boundingBox!);
/** What is out on the street side of the glass, of the ground floor. */
const low = (m: Map<string, THREE.BufferGeometry[]>, mat: string): THREE.Box3[] => (m.get(mat) ?? []).map(box).filter((b) => b.max.y < 4.3 && b.max.z > -0.1);
const count = (m: Map<string, THREE.BufferGeometry[]>): number => [...m.values()].flat().reduce((n, g) => n + (g.index ? g.index.count : g.getAttribute('position').count) / 3, 0);

describe('a shop under a modern block', () => {
  const was = make(old);
  const now = make({ ...old, modern: plateOf('books', O, 5)! });
  it('is glass nearly down to the ground', () => {
    const foot = (m: Map<string, THREE.BufferGeometry[]>): number => Math.min(...low(m, 'glass').filter((b) => b.max.x - b.min.x > 0.6).map((b) => b.min.y));
    expect(foot(was)).toBeGreaterThan(0.5);
    expect(foot(now)).toBeLessThan(0.25);
  });
  it('has no brass lamps over a board, and stays behind the street line', () => {
    expect(low(was, 'lamp').length).toBeGreaterThan(0);
    expect(low(now, 'lamp').length).toBe(0);
    for (const m of ['paint', 'glass', 'granite', 'strip', 'sg:X', 'chrome']) for (const b of low(now, m)) expect(b.max.z).toBeLessThan(0.7);
  });
  it('keeps its name, its door and what it sells', () => {
    expect(now.get('sg:X')?.length).toBe(1);
    expect(now.get('open')?.length).toBe(was.get('open')?.length);
    expect(now.get('shop')!.length).toBe(was.get('shop')!.length);
  });
  it('costs less than the timber did', () => expect(count(now)).toBeLessThan(count(was)));
});

describe('which shops have one', () => {
  it('a pub and a theatre keep the front they are known by', () => {
    for (const t of ['pub', 'theatre', 'none', 'boarded'] as const) expect(plateOf(t, O, 5)).toBeUndefined();
  });
  it('they are not all alike, and one house is always the same', () => {
    const all = Array.from({ length: 40 }, (_, i) => JSON.stringify(plateOf('books', officeOf('glass', 24, 12, i), i)));
    expect(new Set(all).size).toBeGreaterThan(5);
    expect(JSON.stringify(plateOf('books', officeOf('glass', 24, 12, 9), 9))).toBe(all[9]);
  });
});
