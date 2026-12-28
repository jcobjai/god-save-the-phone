import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { GFX } from '../src/config';
import { type Building, building } from '../src/slice/front';
import { type Grand, grandLevels, grandOf, grandWindow } from '../src/slice/grand';
import { Kit } from '../src/slice/kit';
import { splayOf } from '../src/slice/splay';

// GFX-MAP, step 289: Regent Street's houses were one window over and over from the shops to the roof.
const spec = (grand?: Grand): Building => ({
  a: [0, 0], b: [8.4, 0], h: 25.2, wall: 'portland', wallColor: 0xffffff, bays: 4, storeys: 6, winW: grand ? grandWindow(grand, 1.72) : 1.05,
  win: { dress: 'key', panes: [2, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xf2ebdb }, trim: 'portland', trimColor: 0xf0e8d6, top: 'bracket', grand,
  shop: { id: 't_cafe', paint: 0x335544, accent: 0xddaa33, sign: 'sg:TEST', goods: 'cakes', door: 0.5, lights: 4, riser: 0.5 },
});
const made = (b: Building, w = 8.4) => {
  const k = new Kit();
  k.lean = true;
  k.lite = GFX.fronts;
  building(k, w, b, new Rng(3));
  const size = (lite: boolean): number => k.pack(lite).reduce((n, m) => n + m.position.length / 9, 0);
  return { size, verts: k.pack(true).flatMap((m) => Array.from({ length: m.position.length / 3 }, (_, i) => [m.position[i * 3]!, m.position[i * 3 + 1]!, m.position[i * 3 + 2]!] as const)) };
};

describe('a tall stone terrace', () => {
  it('is one that is tall and of stone, and one kind for the whole of a building', () => {
    expect(grandOf('stock', 25, 6, 1)).toBeUndefined();
    expect(grandOf('portland', 12, 3, 1)).toBeUndefined();
    const kinds = new Set(Array.from({ length: 60 }, (_, i) => grandOf('portland', 25, 6, i * 977)));
    expect([...kinds].sort()).toEqual(['arcade', 'metal', 'order']);
    expect(grandOf('circus', 25, 6, 5)).toBe(grandOf('portland', 23, 6, 5));
  });
  it('has a line over its first floor and one under its last, that stand out from the wall', () => {
    const each = (25.2 - 0.14 - 1.05 - 3.9 - 0.25) / 6;
    const { belt, attic } = grandLevels(6, each);
    expect(attic - belt).toBeCloseTo(4 * each, 6);
    const out = (v: ReturnType<typeof made>['verts'], y: number): number => Math.max(...v.filter((p) => Math.abs(p[1] - y) < 0.35).map((p) => p[2]));
    const plain = made(spec()).verts;
    expect(Math.max(out(plain, belt), out(plain, attic))).toBeLessThan(0.25);
    for (const g of ['order', 'metal', 'arcade', 'plain'] as const) {
      const v = made(spec(g)).verts;
      expect(out(v, belt), g).toBeGreaterThan(0.25);
      expect(out(v, attic), g).toBeGreaterThan(0.25);
    }
  });
  it('leaves room for its piers between the windows', () => {
    for (const g of ['order', 'metal', 'arcade'] as const) expect(1.72 - grandWindow(g, 1.72)).toBeGreaterThan(0.5);
  });
  it('costs from far off not much more than it did', () => {
    const was = made(spec()).size(true);
    for (const g of ['order', 'metal', 'arcade'] as const) {
      const now = made(spec(g));
      expect(now.size(true), g).toBeLessThan(was * 1.35);
    }
  });
  it('goes on round a cut corner', () => {
    expect(splayOf(spec('metal'), [8.4, 0], [10, 1], 1.9).grand).toBe('metal');
  });
});
