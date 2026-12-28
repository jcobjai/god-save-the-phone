import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { type Building, building } from '../src/slice/front';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 305: a low building with no shop (a garage, a store) was left as the bake made it: a flat black door and a flat window.
const low = (over: Partial<Building> = {}): Building => ({
  a: [0, 0], b: [9, 0], h: 3, wall: 'brickRed', wallColor: 0xffffff, trim: 'portland', trimColor: 0xf6f2e8, bays: 3, storeys: 1, winW: 1.1, top: 'none', bands: false, podium: true, low: 6, caps: [true, true],
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xffffff } as Building['win'],
  shop: { id: 'side', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 0, riser: 0.5 }, ...over,
} as Building);
const parts = (w: number, b: Building): { mat: string; box: THREE.Box3 }[] => {
  const k = new Kit();
  k.lean = true;
  building(k, w, b, new Rng(3));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([mat, l]) => l.map((g) => (g.computeBoundingBox(), { mat, box: g.boundingBox! })));
};

describe('a low building with no shop', () => {
  it('is no higher than it is on the map, whatever its width', () => {
    for (const w of [3, 4.8, 9, 18.8]) for (const q of parts(w, low({ b: [w, 0] }))) expect(q.box.max.y).toBeLessThan(3.12);
  });
  it('stays within its own ends, but for its coping', () => {
    for (const w of [3, 4.8, 9, 18.8]) for (const q of parts(w, low({ b: [w, 0] }))) if (q.mat !== 'spill') {
      expect(q.box.min.x).toBeGreaterThan(-0.12);
      expect(q.box.max.x).toBeLessThan(w + 0.12);
    }
  });
  it('has a way in of boards on irons, and a gutter pipe', () => {
    for (const w of [3, 4.8, 9]) {
      const l = parts(w, low({ b: [w, 0] }));
      expect(l.filter((q) => q.mat === 'gloss').length).toBeGreaterThan(0);
      expect(l.filter((q) => q.mat === 'iron').length).toBeGreaterThan(3);
    }
  });
  it('has doors of separate boards, painted some colour the wall is not, up to the lintel', () => {
    for (let i = 0; i < 12; i++) {
      const k = new Kit();
      building(k, 9, low({ a: [i * 7, 3], b: [i * 7 + 9, 3] }), new Rng(3));
      const doors = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('gloss')!;
      const tones = new Set<string>();
      let top = 0;
      for (const g of doors) {
        const c = g.getAttribute('color');
        for (let v = 0; v < c.count; v++) {
          tones.add([c.getX(v), c.getY(v), c.getZ(v)].map((q) => q.toFixed(3)).join());
          expect(c.getX(v), 'as red as the bricks').toBeLessThan(2 * c.getY(v) + 0.02);
        }
        g.computeBoundingBox();
        top = Math.max(top, g.boundingBox!.max.y);
      }
      expect(tones.size).toBeGreaterThan(5);
      expect(top).toBeGreaterThan(2.295);
    }
  });
  // Step 535: a long wall of them was bare from door to window.
  it('has bills and meters between its doors and windows, on some walls, clear of them all', () => {
    let some = 0;
    for (let i = 0; i < 30; i++) {
      const w = 18 + (i % 5) * 0.4;
      const l = parts(w, low({ a: [i * 7, 3], b: [i * 7 + w, 3] }));
      const on = l.filter((q) => (q.mat === 'posted' || q.mat === 'paint') && q.box.min.z >= -0.001);
      if (on.length) some++;
      const open = l.filter((q) => q.mat === 'portland' && q.box.max.x - q.box.min.x < 3.2 && q.box.min.y > 0.5).map((q) => q.box);
      for (const { box } of on) {
        expect(box.max.y).toBeLessThan(2.3);
        for (const o of open) expect(box.min.x > o.max.x - 0.01 || box.max.x < o.min.x + 0.01 || box.max.y < o.min.y).toBe(true);
      }
    }
    expect(some).toBeGreaterThan(15);
  });
  it('goes no further back than the building does', () => {
    for (const q of parts(9, low({ low: 2 }))) expect(q.box.min.z).toBeGreaterThan(-2.05);
  });
  it('is the same each time', () => {
    const [p, q] = [parts(9, low()), parts(9, low())];
    expect(p.length).toBe(q.length);
    p.forEach((v, i) => expect(v.box.equals(q[i]!.box)).toBe(true));
  });
});
