import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { OVER_STREET } from '../src/config';
import { inRing } from '../src/map/edge';
import { wiresOver } from '../src/map/overStreet';
import type { CollisionData, NavData } from '../src/map/types';
import { Kit } from '../src/slice/kit';
import { stringOf } from '../src/slice/strings';

// GFX-MAP, step 371: nothing hung over the great streets.
const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${f}`, 'utf8')) as T;
const O = OVER_STREET;
describe.each([['the West End', '', 14]] as const)('wires over the great streets of %s', (_, dir, least) => {
  const nav = read<NavData>(`${dir}nav.json`);
  const { walls } = read<CollisionData>(`${dir}collision.json`);
  const wires = wiresOver(nav, walls);
  it('are there, the same every time, apart from one another', () => {
    expect(wires.length).toBeGreaterThanOrEqual(least);
    expect(wires.length).toBeLessThan(60);
    expect(wiresOver(nav, walls)).toEqual(wires);
    const mids = wires.map(({ a, b }) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as const);
    mids.forEach((m, i) => mids.slice(i + 1).forEach((o) => expect(Math.hypot(m[0] - o[0], m[1] - o[1])).toBeGreaterThan(O.every - 0.01)));
  });
  it('go from a tall house to a tall house and through none between', () => {
    for (const { a, b } of wires) {
      const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
      expect(span).toBeGreaterThanOrEqual(O.span[0] - 0.01);
      expect(span).toBeLessThanOrEqual(O.span[1] + 0.01);
      const at = (d: number): [number, number] => [a[0] + ((b[0] - a[0]) * d) / span, a[1] + ((b[1] - a[1]) * d) / span];
      const houses = walls.filter((w) => w.y1 > O.up && w.y0 < O.up);
      for (let d = 0.3; d < span - 0.3; d += 0.5) if (houses.some((w) => inRing(w.ring, ...at(d)))) expect.fail(`through a house at ${at(d)}`);
      for (const d of [-0.25, span + 0.25]) expect(walls.some((w) => w.y1 >= O.tall && inRing(w.ring, ...at(d))), `${at(d)}`).toBe(true);
    }
  });
});

describe('a string of flags', () => {
  const k = new Kit();
  stringOf(k, 24);
  const parts = k.pack(false);
  const all = parts.flatMap((p) => [...p.position].filter((_, i) => i % 3 === 1));
  it('hangs over the buses, from its two ends, with flags that sway and lamps that light', () => {
    expect(O.up + Math.min(...all)).toBeGreaterThan(5.5);
    expect(Math.max(...all)).toBeLessThan(0.3);
    expect(parts.some((p) => p.name === 'festoon')).toBe(true);
    const flags = parts.find((p) => p.name === 'swing')!;
    // How far under its wire each point is.
    const under = [...flags.uv].filter((_, i) => i % 2);
    expect(Math.min(...under)).toBeGreaterThan(-0.01);
    expect(Math.max(...under)).toBeCloseTo(O.flag.deep - 0, 1);
  });
  it('for few triangles', () => {
    expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(5500);
  });
});
