import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { building, type Building } from '../src/slice/front';
import { house } from '../src/slice/house';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 119: the commonest front of all, one with no shop, was a bare wall with a door in it, the same door every time.
const spec = (wall: string, n: number): Building => ({ a: [n * 7, 3], b: [n * 7 + 7, 3], h: 16, wall, wallColor: 0xffffff, trim: 'portland', trimColor: 0xf0e8d6, bays: 3, storeys: 3, winW: 1.1, win: { dress: 'plain', panes: [2, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xf2ebdb }, shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } }) as unknown as Building;
const made = (w: number, wall: string, n: number): { m: string; b: THREE.Box3; n: number }[] => {
  const k = new Kit();
  k.lean = true;
  house(k, w, spec(wall, n), new Rng(n + 1));
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute), n: g.getAttribute('position').count / 3 })));
};
const WALLS = ['portland', 'stuccoWhite', 'brickStock', 'brickRed'];
const all = WALLS.flatMap((wall) => Array.from({ length: 12 }, (_, n) => ({ wall, n, w: [3.2, 5, 7, 11][n % 4]! }))).map((q) => ({ ...q, parts: made(q.w, q.wall, q.n) }));
/** Across the front, where the door is. */
const door = (parts: { m: string; b: THREE.Box3 }[]): THREE.Box3 => parts.find(({ m, b }) => m === 'paint' && Math.abs(b.max.y - b.min.y - 2.15) < 0.01)!.b;

describe('the ground floor of a house', () => {
  it('keeps to its own front and out of the way of anybody walking by', () => {
    for (const { parts, w, wall, n } of all)
      for (const { m, b } of parts) {
        if (m === 'spill') continue;
        expect(b.min.x, `${wall} ${n} ${m}`).toBeGreaterThanOrEqual(-0.1);
        expect(b.max.x, `${wall} ${n} ${m}`).toBeLessThanOrEqual(w + 0.1);
        expect(b.max.z, `${wall} ${n} ${m}`).toBeLessThanOrEqual(b.min.y > 2.2 ? 0.75 : 0.46);
        expect(b.max.y, `${wall} ${n} ${m}`).toBeLessThanOrEqual(4.05);
      }
  });
  it('has a lamp by the door, and its light on the wall and the step at night', () => {
    for (const { parts, wall, n } of all) {
      const d = door(parts);
      // (Not one in a room behind a window: step 292.)
      const lamp = parts.find((p) => p.m === 'lamp' && p.b.max.z > 0);
      expect(lamp, `${wall} ${n}`).toBeDefined();
      const x = (lamp!.b.min.x + lamp!.b.max.x) / 2;
      expect(Math.abs(x - (d.min.x + d.max.x) / 2)).toBeLessThan(1.3);
      const light = parts.filter((p) => p.m === 'spill');
      expect(light.some((p) => p.b.max.y - p.b.min.y > 1.5)).toBe(true);
      expect(light.some((p) => p.b.max.y - p.b.min.y < 0.01 && p.b.max.z > 1.2)).toBe(true);
    }
  });
  it('has no slit beside the door to look in by (step 373)', () => {
    for (const { parts, wall, n } of all) {
      const d = door(parts);
      const mid = (d.min.x + d.max.x) / 2;
      const tall = parts.filter((p) => p.b.min.y < 0.32 && p.b.max.y > 2.4 && p.b.min.z > -0.2 && p.b.max.x - p.b.min.x < 1);
      for (const s of [-1, 1]) for (let x = 0.45; x < 0.505; x += 0.01) expect(tall.some((p) => p.b.min.x <= mid + s * x && p.b.max.x >= mid + s * x), `${wall} ${n} ${(s * x).toFixed(2)}`).toBe(true);
    }
  });
  it('has railings before the windows of many, and never before the door', () => {
    let railed = 0;
    for (const { parts, w } of all) {
      const d = door(parts);
      const bars = parts.filter((p) => p.m === 'iron' && p.b.max.y - p.b.min.y > 0.6 && p.b.max.y < 1.4);
      if (w > 4 && bars.length) railed++;
      for (const { b } of bars) expect(b.max.x < d.min.x - 0.05 || b.min.x > d.max.x + 0.05).toBe(true);
    }
    expect(railed).toBeGreaterThan(12);
    expect(railed).toBeLessThan(36);
  });
  it('has none where rubbish is put out against it, which would stand in them (step 409)', () => {
    const bars = (heaped: number[] | undefined): number => Array.from({ length: 30 }, (_, n) => {
      const kit = new Kit();
      kit.lean = true;
      house(kit, 8, { ...spec('brickStock', n), heaped }, new Rng(n + 1));
      return [...(kit as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].filter(([m]) => m === 'iron').flatMap(([, l]) => l).filter((g) => {
        g.computeBoundingBox();
        return g.boundingBox!.max.y < 1.4 && g.boundingBox!.max.y - g.boundingBox!.min.y > 0.6;
      }).length;
    }).reduce((a, b) => a + b, 0);
    expect(bars(undefined)).toBeGreaterThan(50);
    expect(bars([4])).toBe(0);
  });
  it('has its door clear of the rubbish (step 459)', () => {
    for (const w of [5, 7, 11]) for (let n = 0; n < 12; n++) for (const at of [1.1, w - 1.1]) {
      const kit = new Kit();
      kit.lean = true;
      house(kit, w, { ...spec('brickStock', n), heaped: [at] }, new Rng(n + 1));
      const parts = [...(kit as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
      const d = door(parts);
      expect(Math.abs((d.min.x + d.max.x) / 2 - at), `${w} ${n}`).toBeGreaterThan(1.3);
    }
  });
  it('is not the same everywhere: the stone round the door is one of several, and some brick ones have a stucco ground floor', () => {
    const near = (parts: { m: string; b: THREE.Box3 }[]): string => {
      const d = door(parts);
      return parts.filter((p) => ['portland', 'stuccoWhite'].includes(p.m) && p.b.min.y > 2.5 && p.b.max.x > d.min.x - 0.4 && p.b.min.x < d.max.x + 0.4 && p.b.max.z > 0.08 && p.b.max.x - p.b.min.x < 2.4).length.toString();
    };
    expect(new Set(all.filter((q) => q.wall === 'brickStock').map((q) => near(q.parts))).size).toBeGreaterThan(2);
    const plastered = all.filter((q) => q.wall.startsWith('brick') && q.parts.filter((p) => p.m === 'stuccoWhite').length > 15).length;
    expect(plastered).toBeGreaterThan(4);
    expect(plastered).toBeLessThan(20);
  });
  it('has its bells on one plate, upright, and a number on the door', () => {
    let belled = 0;
    for (const { parts, wall, n } of all) {
      const d = door(parts);
      const by = (m: string): THREE.Box3[] => parts.filter((p) => p.m === m).map((p) => p.b);
      // Three white cards stepped up the wall like stairs, before.
      expect(by('plastic').length, `${wall} ${n}`).toBe(0);
      const plate = by('brass').filter((b) => b.max.x < d.min.x - 0.05 || b.min.x > d.max.x + 0.05);
      if (plate.length) {
        belled++;
        const box = plate.reduce((a, b) => a.union(b), new THREE.Box3());
        expect(box.max.x - box.min.x).toBeLessThan(0.2);
        expect(box.min.y).toBeGreaterThan(1.1);
        expect(box.max.y).toBeLessThan(1.75);
      }
      const digits = by('brass').filter((b) => b.min.x > d.min.x && b.max.x < d.max.x && b.min.y > 1.75 && b.max.y < 2.15);
      expect(digits.length, `${wall} ${n}`).toBeGreaterThan(1);
    }
    expect(belled).toBeGreaterThan(12);
  });
  it('has doors of many colours', () => {
    const k = (n: number): string => {
      const kit = new Kit();
      kit.lean = true;
      house(kit, 7, spec('brickStock', n), new Rng(n + 1));
      const g = (kit as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('paint')!.find((q) => Math.abs(new THREE.Box3().setFromBufferAttribute(q.getAttribute('position') as THREE.BufferAttribute).getSize(new THREE.Vector3()).y - 2.15) < 0.01)!;
      const c = g.getAttribute('color');
      return [c.getX(0), c.getY(0), c.getZ(0)].map((v) => v.toFixed(2)).join();
    };
    expect(new Set(Array.from({ length: 60 }, (_, n) => k(n))).size).toBeGreaterThan(7);
  });
  it('is no great weight', () => {
    for (const { parts, w } of all) expect(parts.reduce((t, p) => t + p.n, 0)).toBeLessThan(2500 + w * 2200);
  });
  // Step 320: every one of them had the same bare wall and nothing by its door.
  it('has a tree in a tub each side of the door of some, and something growing up the wall of a few', () => {
    const many = Array.from({ length: 120 }, (_, n) => ({ w: [5, 7, 11][n % 3]!, parts: made([5, 7, 11][n % 3]!, WALLS[n % 4]!, n + 40) }));
    let [tubs, climbs, bare] = [0, 0, 0];
    for (const { w, parts } of many) {
      const d = door(parts);
      const green = parts.filter((p) => p.m === 'leaf' || p.m === 'blown');
      // (Not what hangs on the railings: step 748.)
      const low = green.filter((p) => p.b.max.y < 1.7 && p.b.min.y < 0.6);
      const high = green.filter((p) => p.b.max.y > 3);
      if (low.length) {
        tubs++;
        // One each side, or one where the other would stand past the end; neither before the door.
        for (const p of low) expect(p.b.max.x < d.min.x + 0.02 || p.b.min.x > d.max.x - 0.02).toBe(true);
      }
      if (high.length) {
        climbs++;
        for (const p of high) expect(p.b.max.x).toBeLessThan(w + 0.05);
      }
      if (!green.length) bare++;
    }
    expect(tubs).toBeGreaterThan(12);
    expect(tubs).toBeLessThan(50);
    expect(climbs).toBeGreaterThan(5);
    expect(climbs).toBeLessThan(30);
    expect(bare).toBeGreaterThan(50);
  });
  // Step 329: a rendered ground floor under brick showed the bricks at the edges of its windows, and red ones over them.
  it('shows no brick on the way into a window or a door where it is rendered', () => {
    let seen = 0;
    for (let n = 0; n < 24; n++) {
      const k = new Kit();
      k.lean = true;
      house(k, 7, { ...spec('brickStock', n), win: { ...spec('brickStock', n).win, dress: 'flat' } }, new Rng(n + 1));
      const names = new Set((k as unknown as { parts: Map<string, unknown> }).parts.keys());
      const cream = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('stuccoWhite') ?? [];
      // (Rendered: with broad courses from one side to the other.)
      const rendered = cream.some((g) => (g.computeBoundingBox(), g.boundingBox!.max.x - g.boundingBox!.min.x > 3));
      if (rendered) seen++;
      expect(names.has('brickStock'), `${n}`).toBe(!rendered);
      expect(names.has('rubbed'), `${n}`).toBe(!rendered);
    }
    expect(seen).toBeGreaterThan(4);
    expect(seen).toBeLessThan(20);
  });
  it('has nothing in it but wall below the roof of the lower house close before it (step 552)', () => {
    const feet = (under?: number): number => {
      const k = new Kit();
      k.lean = true;
      building(k, 7, { ...spec('brickStock', 1), under }, new Rng(5));
      const parts = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat();
      return parts.filter((g) => (g.computeBoundingBox(), g.boundingBox!.max.y < 9)).length;
    };
    expect(feet()).toBeGreaterThan(20);
    expect(feet(9)).toBe(0);
  });
});
