import * as THREE from 'three';
import { SHOP_ROWS } from '../src/map/shops';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { ART, NOTICES, SHOWS, bladeOf, oldCanopy, playhouse, runOf } from '../src/slice/playhouse';

// GFX-MAP, step 115: a theatre was six shops in a row with the same name and a striped awning.
type XZ = [number, number];
const front = (id: number, a: XZ, b: XZ, name: string | null) => ({ id, a, b, name });
const near = <F extends { id: number }>(all: F[]) => (f: F): F[] => all.filter((o) => o.id !== f.id);
const made = (w: number, h: number, i: number, n: number, out = 1.8) => {
  const k = new Kit();
  k.lean = true;
  playhouse(k, w, h, { i, n, show: 2, out }, 'sg:THE LAST ACT', 0x5a1420);
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, g, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
};

describe('the fronts of one theatre', () => {
  const row = [front(5, [8, 0], [16, 0], 'ACT'), front(9, [0, 0], [8, 0], 'ACT'), front(2, [16, 0.2], [24, 0.2], 'ACT'), front(3, [24, 0], [32, 0], 'SEATS'), front(4, [32, 0], [40, 0], 'ACT'), front(6, [24, 0], [24, -9], 'ACT')];
  it('know their place in the row, whichever is asked first', () => {
    const ask = (id: number) => runOf(row.find((f) => f.id === id)!, near(row), (f) => f.name);
    expect(ask(9)).toEqual({ i: 0, n: 3, first: 9 });
    expect(ask(5)).toEqual({ i: 1, n: 3, first: 9 });
    expect(ask(2)).toEqual({ i: 2, n: 3, first: 9 });
    // Another name between, or round the corner, is another row.
    expect(ask(4)).toEqual({ i: 0, n: 1, first: 4 });
    expect(ask(6)).toEqual({ i: 0, n: 1, first: 6 });
  });
  it('make one canopy from end to end, over the heads of all, as far out as the pavement lets it', () => {
    for (const w of [4, 8, 12]) for (const out of [1.2, 1.8]) {
      const parts = made(w, 17, 1, 4, out);
      const all = parts.reduce((b, p) => b.union(p.b), new THREE.Box3());
      expect(all.min.x).toBeGreaterThanOrEqual(-0.03);
      expect(all.max.x).toBeLessThanOrEqual(w + 0.03);
      for (const p of parts) if (p.b.max.z > 0.6) expect(p.b.min.y, p.m).toBeGreaterThan(3.8);
      expect(all.max.z).toBeLessThanOrEqual(out + 0.1);
      const box = parts.find((p) => p.m === 'gloss')!.b;
      expect(box.max.x - box.min.x).toBeCloseTo(w, 1);
      expect(parts.filter((p) => p.m === 'bulb').length).toBeGreaterThan(1);
    }
  });
  it('have one name up the wall at each end, and bills on some between, never over the roof', () => {
    const tall = (w: number, h: number, i: number, n: number) => made(w, h, i, n).filter((p) => p.m === 'playbills' && p.b.max.y - p.b.min.y > 2);
    const across = (l: ReturnType<typeof made>) => l.filter((p) => p.b.max.x - p.b.min.x < 0.05).length;
    expect([0, 1, 2, 3, 4].map((i) => across(tall(8, 17, i, 5)))).toEqual([2, 0, 0, 0, 2]);
    expect(across(tall(8, 17, 0, 1))).toBe(2);
    expect([0, 1, 2, 3, 4].map((i) => tall(8, 17, i, 5).length - across(tall(8, 17, i, 5)))).toEqual([0, 1, 0, 1, 0]);
    for (const h of [8, 10, 13, 18, 30]) for (let i = 0; i < 4; i++) for (const p of made(8, h, i, 4)) expect(p.b.max.y).toBeLessThan(h - 1);
  });
  it('stay few in triangles', () => {
    for (const i of [0, 1]) expect(made(8, 17, i, 4).reduce((t, p) => t + p.g.getAttribute('position').count / 3, 0)).toBeLessThan(2500);
  });
});

describe("the bake's own canopy, one flat board along the whole house", () => {
  it('is known however long it is, by the front its middle is before, and nothing else is taken for it', () => {
    const t = (...p: number[][]) => p.map(([x, y, z]) => ({ x: x!, y: y!, z: z! }));
    expect(oldCanopy(t([-20, 3.4, 2], [28, 3.4, 2], [10, 4.35, 2]), 8)).toBe(true);
    expect(oldCanopy(t([-20, 3.4, 0], [28, 3.4, 0], [10, 3.4, 2]), 8)).toBe(true);
    expect(oldCanopy(t([-40, 3.4, 2], [8, 3.4, 2], [-40, 4.35, 2]), 8)).toBe(false);
    // The wall over it, the ledge of a cornice, the pavement, the house opposite.
    expect(oldCanopy(t([0, 3.9, 0], [8, 3.9, 0], [8, 13, 0]), 8)).toBe(false);
    expect(oldCanopy(t([0, 3.6, 0.2], [8, 3.6, 0.2], [8, 3.9, 0.2]), 8)).toBe(false);
    expect(oldCanopy(t([0, 0.14, 0], [8, 0.14, 2], [8, 0.14, 0]), 8)).toBe(false);
    expect(oldCanopy(t([0, 3.4, 11], [8, 3.4, 11], [8, 4.3, 11]), 8)).toBe(false);
  });
});

describe('the sheet all of it is printed on', () => {
  it('has a place for every title, bill and name, none over another', () => {
    const all = [...SHOWS.flatMap((_, s) => [ART.title(s), ART.bill(s)]), ...[0, 1, 2].map(ART.blade), ...NOTICES.map((_, i) => ART.notice(i))];
    for (const [i, p] of all.entries()) {
      expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= ART.size && p.y + p.h <= ART.size).toBe(true);
      for (const q of all.slice(i + 1)) expect(p.x + p.w <= q.x || q.x + q.w <= p.x || p.y + p.h <= q.y || q.y + q.h <= p.y).toBe(true);
    }
  });
});

// Step 453: the name was on the canopy at every other front, over the same name on the board beneath.
it('what was said of it runs along the canopy between the shows, another at each', () => {
  const said = (i: number): number[] => {
    const uv = made(8, 17, i, 6).filter((p) => p.m === 'playbills' && p.b.max.y < 4.5).map((p) => p.g.getAttribute('uv'));
    return uv.map((u) => (1 - Math.max(...Array.from({ length: u.count }, (_, q) => u.getY(q)))) * ART.size);
  };
  const row = [0, 2, 4].map((i) => said(i)[0]!);
  expect(new Set(row.map(Math.round)).size).toBe(3);
  for (const y of row) expect(y).toBeGreaterThan(ART.notice(0).y);
  expect(said(1)[0]).toBeLessThan(ART.bill(0).y);
});

it('each theatre has its own name up the wall', () => {
  const own = SHOP_ROWS.filter((r) => r.type === 'theatre').map((r) => bladeOf(`sg:${r.name}`));
  expect(own).toEqual([0, 1]);
  expect(bladeOf('sg:SOMEWHERE ELSE')).toBe(2);
});
