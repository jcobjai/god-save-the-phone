import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { wallThings } from '../src/slice/blind';
import { type Building, building, flyPosters } from '../src/slice/front';
import { lowDress } from '../src/slice/facade';
import { Kit } from '../src/slice/kit';
import { splayOf } from '../src/slice/splay';

// GFX-MAP, step 137: the ground floor of a side wall was one flat plane with, at best, a small high window.
const side = (n: number, over: Partial<Building> = {}): Building => ({
  a: [n * 13, 5], b: [n * 13 + 9, 5], h: 14, wall: 'brickStock', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, bays: 2, storeys: 3, winW: 1.1, top: 'none', caps: [false, false],
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xffffff } as Building['win'],
  shop: { id: 'side', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 0, riser: 0.5 }, ...over,
});
const meet = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('what is on a side wall', () => {
  it('has a fan on some of them, not on most (step 421)', () => {
    const n = Array.from({ length: 300 }, (_, i) => wallThings(6, i, [], [], false)).filter((t) => t.fan).length;
    expect(n).toBeGreaterThan(60);
    expect(n).toBeLessThan(150);
  });
  const walls = Array.from({ length: 200 }, (_, n) => ({ n, w: 3 + (n % 12) * 0.9 }));
  it('keeps to the wall, and one thing is never on another', () => {
    for (const { n, w } of walls) {
      const high = n % 3 ? [] : [{ x: 1.2, y: 1.9, w: 0.9, h: 1.1 }];
      const bills = flyPosters(w, n).map((p) => ({ x: p.x - p.w / 2, y: p.y, w: p.w, h: p.h }));
      const t = wallThings(w, n, high, bills, n % 2 === 0);
      const all = [...high, ...bills, ...t.blocked, ...(t.sign ? [t.sign] : []), ...t.boxes, ...(t.fan ? [t.fan] : [])];
      for (const [i, p] of all.entries()) {
        expect(p.x).toBeGreaterThanOrEqual(0.15);
        expect(p.x + p.w).toBeLessThanOrEqual(w - 0.15);
        expect(p.y + p.h).toBeLessThan(3.86);
        // (The bills are pasted edge to edge.)
        for (const q of all.slice(i + 1)) if (!(bills.includes(p) && bills.includes(q))) expect(meet(p, q), `${n}`).toBe(false);
      }
    }
  });
  it('is something on nearly every wall of any length, not the same on all, and the same each time', () => {
    const got = walls.filter((q) => q.w > 5).map(({ n, w }) => JSON.stringify(wallThings(w, n, [], [], n % 2 === 0)));
    expect(new Set(got).size).toBeGreaterThan(got.length * 0.8);
    expect(got.filter((s) => s !== JSON.stringify({ blocked: [], boxes: [] })).length).toBeGreaterThan(got.length * 0.85);
    expect(JSON.stringify(wallThings(8, 5, [], [], true))).toBe(JSON.stringify(wallThings(8, 5, [], [], true)));
  });
  it('paints an old advertisement only where there is one to paint', () => {
    expect(walls.some(({ n, w }) => wallThings(w, n, [], [], true).sign)).toBe(true);
    expect(walls.some(({ n, w }) => wallThings(w, n, [], [], false).sign)).toBe(false);
    // Over the high windows, which many of them have.
    expect(walls.some(({ n, w }) => wallThings(w, n, [{ x: 1.2, y: 1.9, w: 0.9, h: 1.1 }], [], true).sign)).toBe(true);
    expect(GFX.side.old.length).toBeGreaterThanOrEqual(5);
  });
  it('is built: a dark foot along the wall, a sign in its paint, and nothing far out into the way', () => {
    for (let n = 0; n < 24; n++) {
      const k = new Kit();
      k.lean = true;
      building(k, 9, side(n, { shop: { ...side(n).shop, sign: 'sg:old' } }), new Rng(n + 1));
      const parts = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
      const low = parts.filter((p) => p.b.max.y < 3.9);
      expect(low.some((p) => p.b.min.y < 0.02 && p.b.max.y > 0.35 && p.b.max.y < 0.8 && p.b.max.x - p.b.min.x > 8.9), String(n)).toBe(true);
      expect(Math.max(...low.filter((p) => p.m !== 'spill').map((p) => p.b.max.z))).toBeLessThan(0.3);
    }
  });
});

// Step 302: the low windows of side walls and short corner walls had red bricks over them on stone, stucco and concrete too.
describe('the low windows of a wall that has no door', () => {
  const rubbed = (over: Partial<Building>, corner = false): number => {
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const b = side(i, over);
      const k = new Kit();
      building(k, corner ? 2.4 : 9, corner ? splayOf({ ...b, shop: { ...b.shop, id: 'house' } }, b.a, [b.a[0] + 2.4, b.a[1]], 2.4) : { ...b, storeys: 0, bays: 0 }, new Rng(i));
      n += (k as unknown as { parts: Map<string, unknown[]> }).parts.get('rubbed')?.length ?? 0;
    }
    return n;
  };
  const stone = { wall: 'portland', win: { dress: 'key', panes: [2, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xffffff } } as Partial<Building>;
  it('have bricks over them in a brick wall, and none in one of stone', () => {
    expect(rubbed({})).toBeGreaterThan(0);
    expect(rubbed(stone)).toBe(0);
    expect(rubbed({}, true)).toBeGreaterThan(0);
    expect(rubbed(stone, true)).toBe(0);
  });
  it('are plainer than those above', () => {
    expect(['flat', 'arch', 'key', 'pediment', 'architrave', 'plain'].map((d) => lowDress(d as never))).toEqual(['flat', 'flat', 'architrave', 'architrave', 'architrave', 'plain']);
  });
});

describe('the foot of a side wall (GFX-MAP, step 364)', () => {
  const dark = (over: Partial<Building>): number => {
    let n = 0;
    for (let i = 0; i < 30; i++) {
      const k = new Kit();
      building(k, 9, side(i, over), new Rng(i));
      if ((k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('gloss')?.some((g) => { g.computeBoundingBox(); const b = g.boundingBox!; return b.min.y < 0.01 && b.max.x - b.min.x > 4 && b.max.y < 0.7; })) n++;
    }
    return n;
  };
  it('is painted black on brick here and there, and never on pale stone or stucco, where it looks like a gap', () => {
    expect(dark({ wall: 'brickStock' })).toBeGreaterThan(5);
    for (const wall of ['portland', 'stuccoWhite', 'stuccoCream', 'concrete'] as const) expect(dark({ wall } as Partial<Building>), wall).toBe(0);
  });
});
