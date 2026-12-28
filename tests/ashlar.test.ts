import { expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { ashlar, courses } from '../src/slice/ashlar';
import { Kit } from '../src/slice/kit';
import { lodgeFace } from '../src/slice/market';
import { made, room } from './lib/rooms';

// GFX-MAP, step 731: each street face of the market's four corner lodges was one window in 60 m2 of bare stone.
const L = GFX.market.lodge;
const list = courses(2, 3.5, 0.6, 5.3);
it('is laid in courses, each block over the joint of the two under it', () => {
  const rows = [...new Set(list.map((b) => b.y0))].sort((a, b) => a - b);
  expect(rows.length).toBeGreaterThan(8);
  for (let i = 1; i < rows.length; i++) {
    const [low, high] = [rows[i - 1]!, rows[i]!].map((y) => list.filter((b) => b.y0 === y));
    const joints = (l: typeof list): number[] => l.map((b) => b.x1).filter((x) => x < 3.4);
    for (const x of joints(high!)) for (const o of joints(low!)) expect(Math.abs(x - o)).toBeGreaterThan(0.15);
  }
  for (const b of list) {
    expect(b.x0 >= 2 && b.x1 <= 3.5 && b.y0 >= 0.6 && b.y1 <= 5.3).toBe(true);
    expect(b.x1 - b.x0).toBeGreaterThan(0.3);
  }
});
it('leaves nowhere on a lodge a bare square of two metres a side, and nothing before its window', () => {
  const { parts, tris } = made((k) => lodgeFace(k, 9, 0.6, 10.2, new Rng(1)), room(6, 3));
  const proud = parts.filter((p) => p.m === 'portland' && p.b.max.z > 0.02);
  for (let x = -4; x <= 2; x += 0.5) for (let y = 0.8; y <= 7.8; y += 0.5)
    expect(proud.some(({ b }) => b.max.x > x && b.min.x < x + 2 && b.max.y > y && b.min.y < y + 2), `${x} ${y}`).toBe(true);
  for (const { b } of proud) if (b.max.x - b.min.x < 2) expect(b.max.x < -L.wide / 2 + 0.01 || b.min.x > L.wide / 2 - 0.01 || b.max.y < L.sill + 0.2 || b.min.y > L.spring).toBe(true);
  expect(tris).toBeLessThan(9000);
});
it('has no painted joint across a stone: each has its grain from inside one painted stone', () => {
  const k = new Kit();
  ashlar(k, list, 0.05, 0xffffff, (c) => c);
  const uv = k.pack(false).find((p) => p.name === 'portland')!.uv!;
  // Four corners a face, six faces a stone.
  expect(uv.length % 2).toBe(0);
  for (let i = 0; i < uv.length; i += 2) {
    const v = uv[i + 1]! / 0.4;
    const u = uv[i]! / 0.8 - (Math.floor(v) % 2 ? 0.5 : 0);
    for (const q of [u, v]) expect(Math.min(q - Math.floor(q), Math.ceil(q) - q)).toBeGreaterThan(0.02);
  }
});
