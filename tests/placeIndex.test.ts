import { describe, expect, it } from 'vitest';
import { Clear, Walls, toSeg, wallsOf } from '../src/map/backStreets';
import { Spots, insides } from '../src/map/cells';
import { inRing } from '../src/map/edge';
import { onLawns } from '../src/map/treeRoom';
import type { CollisionWall, NavData } from '../src/map/types';
import { Rng } from '../src/core/rng';

/** GFX-MAP, step 746: what is asked by map square answers as asking the whole map did. */
const r = new Rng(746);
const at = (): number => r.range(-120, 120);
const places = Array.from({ length: 1500 }, () => [at(), at()] as const);
const walls = Array.from({ length: 60 }, () => {
  const [x, z, w, d] = [at(), at(), r.range(2, 45), r.range(2, 45)];
  return { ring: [x, z, x + w, z + 1, x + w, z + d, x + w / 2, z + d / 2, x, z + d], y0: 0, y1: 10 } as unknown as CollisionWall;
});

describe('things by map square', () => {
  it('finds the points near a place, and those put in later', () => {
    const pts = Array.from({ length: 200 }, () => ({ x: at(), z: at() }));
    const spots = new Spots(9, pts.slice(0, 100));
    for (const p of pts.slice(100)) spots.add(p);
    for (const [x, z] of places) for (const d of [0.65, 4, 9]) expect(spots.near(x, z, d)).toBe(pts.some((p) => Math.hypot(p.x - x, p.z - z) < d));
    expect(spots.near(pts[0]!.x, pts[0]!.z, 9, () => false)).toBe(false);
  });

  it('keeps clear of lines, each by its own distance', () => {
    const lines = Array.from({ length: 80 }, () => ({ p: [[at(), at()], [at(), at()], [at(), at()]], keep: r.range(0.3, 12) }));
    const clear = new Clear();
    for (const l of lines) clear.add(l.p, l.keep);
    for (const [x, z] of places) expect(clear.hit(x, z)).toBe(lines.some(({ p, keep }) => [0, 1].some((i) => toSeg(x, z, p[i]![0]!, p[i]![1]!, p[i + 1]![0]!, p[i + 1]![1]!) < keep)));
  });

  it('knows what is inside a house, and sorts a list of walls once', () => {
    const inside = insides(walls);
    for (const [x, z] of places) expect(inside(x, z)).toBe(walls.some((w) => inRing(w.ring, x, z)));
    expect(insides(walls)).toBe(inside);
    expect(wallsOf(walls)).toBe(wallsOf(walls));
    for (const [x, z] of places.slice(0, 200)) expect(wallsOf(walls).gap(x, z, 5)).toBe(new Walls(walls).gap(x, z, 5));
  });

  it('turns a tree to the nearest road, however far that is', () => {
    const edges = Array.from({ length: 12 }, () => ({ points: [[at(), at()], [at(), at()]] }));
    const trees = [...places.slice(0, 200).map(([x, z]) => ({ type: 'tree', x, z })), { type: 'tree', x: 900, z: -700 }];
    const out = onLawns({ roads: { edges }, props: trees } as unknown as NavData, () => false);
    for (const p of out.props) {
      const d = edges.map(({ points: [a, b] }) => toSeg(p.x, p.z, a![0]!, a![1]!, b![0]!, b![1]!));
      const [a, b] = edges[d.indexOf(Math.min(...d))]!.points;
      expect((p as { along?: number }).along).toBeCloseTo(Math.atan2(b![0]! - a![0]!, a![1]! - b![1]!), 9);
    }
  });
});
