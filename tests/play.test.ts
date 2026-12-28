import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PLAY } from '../src/config';
import { distToSegment, pointInRing } from '../src/map/geom2d';
import { type PlayThing, layPlay, playWalls } from '../src/map/play';
import type { CollisionData, NavData } from '../src/map/types';
import { Kit } from '../src/slice/kit';
import { playGround, playThing } from '../src/slice/play';

// GFX-MAP, step 170: the map's playground, its basketball court and its two table-tennis tables were plain grass.
const json = <T>(f: string): T => JSON.parse(readFileSync(new URL(`../public/assets/map/${f}`, import.meta.url), 'utf8')) as T;
const nav = json<NavData>('nav.json');
const col = json<CollisionData>('collision.json');
const all = (nav.play ?? []).map((a) => ({ a, things: layPlay(a, nav) }));

describe('places to play', () => {
  it('are where the map has them: playgrounds, courts, tables', () => {
    const kinds = (nav.play ?? []).map((a) => a.kind);
    for (const [k, n] of [['playground', 1], ['court', 1], ['table', 2]] as const) expect(kinds.filter((q) => q === k).length, k).toBeGreaterThanOrEqual(n);
  });
  it('the playground has swings, a slide and more, inside it and apart, clear of paths and trees', () => {
    const { a, things } = all.find((q) => q.a.kind === 'playground')!;
    const kinds = things.map((t) => t.what);
    for (const k of ['swings', 'slide', 'dome']) expect(kinds).toContain(k);
    expect(things.length).toBeGreaterThanOrEqual(5);
    things.forEach((t, i) => {
      const r = PLAY.things[t.what].r;
      expect(pointInRing([t.x, t.z], a.ring)).toBe(true);
      for (let q = 0; q < a.ring.length; q++) expect(distToSegment([t.x, t.z], a.ring[q]!, a.ring[(q + 1) % a.ring.length]!)).toBeGreaterThan(r - 0.01);
      for (const o of things.slice(i + 1)) expect(Math.hypot(o.x - t.x, o.z - t.z)).toBeGreaterThan(r + PLAY.things[o.what].r + PLAY.apart - 0.01);
      for (const p of nav.props) expect(Math.hypot(p.x - t.x, p.z - t.z), p.type).toBeGreaterThan(r);
      for (const e of nav.pavements.edges) for (let q = 1; q < e.points.length; q++) expect(distToSegment([t.x, t.z], e.points[q - 1]!, e.points[q]!)).toBeGreaterThan(r + 0.5);
    });
  });
  it('and what is solid there stops a bike: the walls of the bake are these', () => {
    const want = all.flatMap(({ things }) => things.flatMap((t) => playWalls(t)));
    const got = col.walls.filter((w) => w.hand === 'play');
    expect(got.length).toBe(want.length);
    want.forEach((ring, i) => ring.forEach((v, q) => expect(got[i]!.ring[q]!).toBeCloseTo(v, 1)));
  });
});

describe('the things in them', () => {
  const made = (what: PlayThing['what']): { ends: number[][]; tris: number } => {
    const k = new Kit();
    k.lean = true;
    playThing(k, what, 'sg:X', 0);
    const parts = k.pack(false);
    const ends = [[Infinity, -Infinity], [Infinity, -Infinity], [Infinity, -Infinity]];
    for (const p of parts) for (let i = 0; i < p.position.length; i++) [ends[i % 3]![0], ends[i % 3]![1]] = [Math.min(ends[i % 3]![0]!, p.position[i]!), Math.max(ends[i % 3]![1]!, p.position[i]!)];
    return { ends, tris: parts.reduce((n, p) => n + p.position.length / 9, 0) };
  };
  it('stand on the ground, within their own room, and are cheap', () => {
    for (const what of Object.keys(PLAY.things) as PlayThing['what'][]) {
      const { ends, tris } = made(what);
      const r = PLAY.things[what].r;
      expect(ends[1]![0], what).toBeGreaterThan(-0.05);
      expect(ends[1]![0], what).toBeLessThan(0.05);
      for (const i of [0, 2]) expect(Math.max(-ends[i]![0]!, ends[i]![1]!), what).toBeLessThan(r + 0.05);
      expect(tris, what).toBeLessThan(3000);
    }
  });
  it('a court has its lines inside it', () => {
    const { a, things } = all.find((q) => q.a.kind === 'court')!;
    const k = new Kit();
    playGround(k, a, things, 0);
    const lines = k.pack(false).find((p) => p.name === 'roadPaint')!;
    for (let i = 0; i < lines.position.length; i += 3) {
      const p: [number, number] = [lines.position[i]!, lines.position[i + 2]!];
      const off = pointInRing(p, a.ring) ? 0 : Math.min(...a.ring.map((q, j) => distToSegment(p, q, a.ring[(j + 1) % a.ring.length]!)));
      expect(off).toBeLessThan(0.3);
    }
  });
});
