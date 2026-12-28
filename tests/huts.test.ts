import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAKE } from '../src/config';
import type { Prism } from '../scripts/lib/buildings';
import { lowerHuts } from '../scripts/lib/huts';
import type { NavData } from '../src/map/types';
import { kiosk, shed, teaHut } from '../src/slice/huts';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 286: what the map gives no height is given one between 10 and 25 m. The two kiosks on Little Argyll Street
// stood in the road as a blank stone pillar 24 m high, and the gardener's shed in Golden Square as a brick tower with chimneys.
const box = (id: number, x: number, y: number, w: number, d: number, tags: Record<string, string>, y1 = 17): Prism => ({ id, tags, outer: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], holes: [], y0: 0, y1 }) as unknown as Prism;

describe('small things nobody has measured', () => {
  it('are one low storey: a kiosk or a shed, and a very small building on its own', () => {
    const list = [
      box(1, 0, 0, 3, 1.3, { building: 'kiosk' }),
      box(2, 20, 0, 3, 2.5, { building: 'shed' }),
      box(3, 40, 0, 3, 1.3, { building: 'yes', shop: 'kiosk' }),
      box(4, 60, 0, 4, 3, { building: 'retail' }),
    ];
    expect(lowerHuts(list)).toBe(4);
    for (const p of list) expect(p.y1).toBe(BAKE.hut.height);
  });

  it('are left alone if measured, part of a building, in a terrace, or of any size', () => {
    const list = [
      box(1, 0, 0, 3, 1.3, { building: 'kiosk', height: '5' }),
      box(2, 20, 0, 3, 3, { building: 'yes', 'building:levels': '4' }),
      box(3, 40, 0, 3, 3, { 'building:part': 'elevator' }),
      box(4, 60, 0, 3, 3, { building: 'yes' }),
      box(5, 63, 0, 9, 9, { building: 'yes' }),
      box(6, 90, 0, 8, 8, { building: 'yes' }),
    ];
    expect(lowerHuts(list)).toBe(0);
    for (const p of list) expect(p.y1).toBe(17);
  });

  it('nothing in the baked maps stands about as a pillar', () => {
    for (const [file, spots] of [['public/assets/map/collision.json', [[-432, -50], [-144, 245], [-412, -130], [-328, -19], [761, 31]]]] as const) {
      const walls = (JSON.parse(readFileSync(file, 'utf8')) as { walls: { ring: number[]; y1: number }[] }).walls;
      for (const [x, z] of spots) {
        const at = walls.filter(({ ring: r }) => {
          const n = r.length / 2;
          const [cx, cz] = [0, 1].map((o) => r.filter((_, i) => i % 2 === o).reduce((a, b) => a + b, 0) / n) as [number, number];
          return Math.hypot(cx - x, cz - z) < 1.5;
        });
        expect(at, `${x}, ${z}`).toHaveLength(1);
        expect(at[0]!.y1).toBeLessThan(4);
      }
    }
  });
});

describe('and three of them are built by hand', () => {
  const made = (draw: (k: Kit) => void): { name: string; at: number[][] }[] => {
    const k = new Kit();
    draw(k);
    return k.pack(false).map((m) => ({ name: m.name, at: Array.from({ length: m.position.length / 3 }, (_, i) => Array.from(m.position.slice(i * 3, i * 3 + 3))) }));
  };
  const sign = (): string => 'sign';
  for (const [id, L, W, most, draw] of [
    ['kiosk', 2.69, 1.42, 7000, (k: Kit) => kiosk(k, sign, 2.69, 1.42)],
    ['tea', 4.25, 2.81, 7000, (k: Kit) => teaHut(k, sign, 4.25, 2.81)],
    ['shed', 4.33, 1.78, 4000, (k: Kit) => shed(k, 4.33, 1.78)],
  ] as const) {
    it(`the ${id} keeps to its own ground at the height of a rider, and is not dear`, () => {
      const parts = made(draw);
      const all = parts.flatMap((p) => p.at);
      for (const [x, y, z] of all) if (y! < 1.7) expect([Math.abs(x!) < L / 2 + 0.3, Math.abs(z!) < W / 2 + 0.3], `${x}, ${y}, ${z}`).toEqual([true, true]);
      expect(Math.max(...all.map((p) => p[1]!))).toBeLessThan(4.2);
      expect(all.every((p) => p.every(Number.isFinite))).toBe(true);
      expect(all.length / 3).toBeLessThan(most);
      if (id !== 'shed') expect(parts.map((p) => p.name)).toEqual(expect.arrayContaining(['sign', 'bulb']));
    });
    it(`the map leaves its place for the ${id}`, () => {
      const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
      expect(nav.landmarks!.find((l) => l.id === id)?.ring?.length).toBe(8);
    });
  }
});
