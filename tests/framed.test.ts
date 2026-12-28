import { expect, it } from 'vitest';
import { shopType } from '../src/map/shops';
import { lookOf } from '../src/slice/dining';
import { framed, hang, roomOf, SUBJECTS, subjectsOf } from '../src/slice/framed';
import { shell } from '../src/slice/shell';
import { made, room } from './lib/rooms';

// GFX-MAP, step 664: every restaurant of a name had the same pictures in the same order, off a sheet of eight.
const names = shopType('restaurant').names;
const points = (what: (typeof SUBJECTS)[number], seed: number, w = 0.6, h = 0.7) => made((k) => framed(k, what, seed, w, h, 0x3a2416), room(4, 3));
it('each house has three subjects, and no two houses the same three', () => {
  const sets = names.map((n) => subjectsOf(lookOf(`sg:${n}`)));
  for (const l of [...sets, subjectsOf(12345)]) expect(new Set(l).size).toBe(3);
  expect(new Set(sets.map((l) => [...l].sort().join())).size).toBe(names.length);
  expect(new Set(sets.flat()).size).toBe(SUBJECTS.length);
});
it('draws every subject inside its frame, and no two numbers alike', () => {
  for (const what of SUBJECTS) for (const [w, h] of [[0.92, 0.66], [0.42, 0.56], [0.3, 0.3]] as const) {
    const seen = new Set<string>();
    for (let seed = 0; seed < 12; seed++) {
      const { parts, tris } = points(what, seed * 77, w, h);
      for (const { b } of parts) {
        expect(b.min.x, what).toBeGreaterThanOrEqual(-w / 2 - 1e-6);
        expect(b.max.x, what).toBeLessThanOrEqual(w / 2 + 1e-6);
        expect(b.min.y, what).toBeGreaterThanOrEqual(-h / 2 - 1e-6);
        expect(b.max.y, what).toBeLessThanOrEqual(h / 2 + 1e-6);
        expect(b.min.z, what).toBeGreaterThanOrEqual(-1e-6);
        expect(b.max.z, what).toBeLessThan(0.055);
      }
      expect(tris, what).toBeLessThan(330);
      seen.add(parts.map((p) => [...(p.g.getAttribute('color').array as Float32Array)].slice(0, 900).map((v) => v.toFixed(2)).join() + [...(p.g.getAttribute('position').array as Float32Array)].map((v) => v.toFixed(3)).join()).join());
    }
    expect(seen.size, what).toBeGreaterThanOrEqual(what === 'cutlery' ? 5 : 8);
  }
});
it('hangs them clear of each other, of the lamps and of the heads below', () => {
  for (const wide of [0.4, 0.6, 0.95, 1.2, 1.5]) for (let lot = 0; lot < 1; lot += 0.09) {
    const l = hang(wide, 0, lot);
    if (wide >= 0.6) expect(l.length).toBeGreaterThan(0);
    l.forEach(([x, y, w, h], i) => {
      expect(Math.abs(x) + w / 2).toBeLessThanOrEqual(wide / 2 + 1e-6);
      expect(y - h / 2).toBeGreaterThan(1.42);
      for (const [a, b, c, d] of l.slice(i + 1)) expect(Math.abs(a - x) > (w + c) / 2 || Math.abs(b - y) > (h + d) / 2).toBe(true);
    });
  }
});
it('two rooms of one name that differ in size or door are hung from different numbers', () => {
  const of = [[5.5, 1, 4.2], [5.6, 1, 4.2], [5.5, 2, 4.2], [5.5, 1, 3]].map(([w, d, depth]) => roomOf(9, 0, w!, d!, depth!));
  expect(new Set(of).size).toBe(4);
});
it('hangs on both side walls of a restaurant', () => {
  const bare = (goods: 'restaurant' | 'coffee'): number => made((k, q) => shell(k, { ...q, f0: q.x0, f1: q.x1, open: [false, false] }, goods, 0xd8d0c0, 0x8a7a64, 3), room(6, 4)).parts.filter(({ b }) => b.min.y > 1.3 && b.max.y < 2.25 && b.max.z < -0.7 && b.max.z - b.min.z > 0.3).length;
  expect(bare('restaurant')).toBeGreaterThanOrEqual(8);
  expect(bare('coffee')).toBe(0);
});
