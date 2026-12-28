import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STATUE } from '../src/config';
import { distToSegment, pointInRing } from '../src/map/geom2d';
import type { CollisionData, NavData } from '../src/map/types';
import { Kit } from '../src/slice/kit';
import { statue } from '../src/slice/statue';

// GFX-MAP, step 171: the king in the middle of Golden Square was not there.
const json = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../public/assets/map/${f}`, import.meta.url), 'utf8')) as T;
const nav = json<NavData>('nav.json');
const col = json<CollisionData>('collision.json');
const [x, z] = STATUE.at;

describe('the king in Golden Square', () => {
  it('stands among the flowers in the middle, all of his step on the bed, off every path', () => {
    const half = STATUE.solid / 2;
    const [c, s] = [Math.cos(STATUE.h), Math.sin(STATUE.h)];
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]): [number, number] => [x + (a! * c - b! * s) * half, z + (a! * s + b! * c) * half]);
    expect(nav.beds!.some((ring) => corners.every((p) => pointInRing(p, ring)))).toBe(true);
    for (const e of nav.pavements.edges) for (let i = 1; i < e.points.length; i++) expect(distToSegment([x, z], e.points[i - 1]!, e.points[i]!)).toBeGreaterThan(2);
  });
  it('stops a bike', () => {
    const walls = col.walls.filter((w) => w.hand === 'statue');
    expect(walls.length).toBe(1);
    const ring = Array.from({ length: walls[0]!.ring.length / 2 }, (_, i): [number, number] => [walls[0]!.ring[i * 2]!, walls[0]!.ring[i * 2 + 1]!]);
    expect(pointInRing([x, z], ring)).toBe(true);
  });
  it('is over twice as high as a rider, stands on the ground, within his step, at a fair price', () => {
    const k = new Kit();
    statue(k, () => 'sg:X');
    const parts = k.pack(false);
    const lo = [Infinity, Infinity, Infinity];
    const hi = [-Infinity, -Infinity, -Infinity];
    for (const p of parts) for (let i = 0; i < p.position.length; i++) [lo[i % 3], hi[i % 3]] = [Math.min(lo[i % 3]!, p.position[i]!), Math.max(hi[i % 3]!, p.position[i]!)];
    expect(lo[1]).toBeGreaterThan(-0.05);
    expect(lo[1]).toBeLessThan(0.05);
    expect(hi[1]).toBeGreaterThan(4);
    expect(hi[1]).toBeLessThan(5.2);
    for (const i of [0, 2]) expect(Math.max(-lo[i]!, hi[i]!)).toBeLessThan(STATUE.solid / 2 + 0.3);
    expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(45000);
  });
});
