import { describe, expect, it } from 'vitest';
import { attics, turret } from '../scripts/lib/attics';
import { CityContext, type Prism, emitBuildings, inRing } from '../scripts/lib/buildings';
import { MeshBuilder, type Tex } from '../scripts/lib/glb';
import { CITY_DETAIL } from '../src/config';
import type { Pt } from '../src/map/geom2d';
import { tileLayer } from '../src/map/tiles';

// GFX-MAP, step 282: a block a hundred metres long had one straight line for a roof.
const A = CITY_DETAIL.attic;
const block = (len: number, deep = 14): Pt[] => [[0, 0], [len, 0], [len, deep], [0, deep]];
/** Its street wall, along the south side. */
const wall = (len: number) => [{ a: [0, 0] as Pt, c: [len, 0] as Pt, n: [0, -1] as Pt, len }];
describe('attics on a long roof', () => {
  it('break the line, none on a short one', () => {
    expect(attics(wall(A.from - 1), block(A.from - 1), 7)).toHaveLength(0);
    for (let id = 1; id < 40; id++) {
      const all = attics(wall(120), block(120), id).sort((p, q) => p.c[0] - q.c[0]);
      expect(all.length).toBeGreaterThanOrEqual(3);
      // No straight run longer than this is left.
      const ends = [0, ...all.flatMap((q) => [q.c[0] - q.hu, q.c[0] + q.hu]), 120];
      for (let i = 0; i < ends.length; i += 2) expect(ends[i + 1]! - ends[i]!).toBeLessThan(A.every * 1.5);
    }
  });
  it('stand on the roof, back from its edge, further than the streets rebuild near to', () => {
    for (const q of attics(wall(90), block(90), 3)) {
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) expect(inRing([q.c[0] + i! * q.hu, q.c[1] + j! * q.hv], block(90))).toBe(true);
      expect(q.c[1] - q.hv).toBeGreaterThan(0.95);
    }
  });
  it('and nowhere the roof is too narrow for one', () => expect(attics(wall(90), block(90, 3), 3)).toHaveLength(0));
  it('are not the same on every house', () => {
    const kinds = new Set(Array.from({ length: 30 }, (_, i) => attics(wall(90), block(90), i * 31 + 1).map((q) => q.hu.toFixed(1)).join()));
    expect(kinds.size).toBeGreaterThan(5);
  });
});

// Step 283: they were all lit at night, every one, and white.
describe('dormers at night', () => {
  /** The dormer windows of a house on a street, as the first and last of the tile across. */
  const dormers = (len: number, deep: number, y1: number, tags: Prism['tags']): { u: [number, number]; own: boolean }[] => {
    const p: Prism = { id: 11, outer: [[0, 0], [len, 0], [len, deep], [0, deep]], holes: [], y0: 0, y1, tags: { building: 'yes', ...tags } };
    const ctx = new CityContext([p], [{ name: 'Greek Street', halfWidth: 3, pts: [[-20, -5], [len + 20, -5]] }]);
    const out: { u: [number, number]; own: boolean }[] = [];
    const b = new MeshBuilder('t');
    const quad = b.addQuad.bind(b);
    b.addQuad = (...a: Parameters<typeof quad>): void => {
      const t = a[8] as Tex;
      if (t?.layer === tileLayer('dormer')) out.push({ u: [t.uv[0]![0], t.uv[1]![0]], own: !!t.windows });
      quad(...a);
    };
    emitBuildings([p], ctx, () => b);
    return out;
  };
  it('are lit one by one', () => {
    const attic = dormers(60, 16, 16, {});
    const mansard = dormers(14, 10, 14, { 'roof:shape': 'mansard' });
    expect(attic.length).toBeGreaterThan(1);
    expect(mansard.length).toBeGreaterThan(1);
    for (const d of [...attic, ...mansard]) expect(d.own).toBe(true);
    // A window to a whole tile, and no two of a house the same one.
    const seen = mansard.map((d) => d.u[0]);
    expect(new Set(seen).size).toBe(seen.length);
    // (Beyond this the city's file cannot say it.)
    expect(Math.max(...seen)).toBeLessThan(120);
  });
});

// Step 284: the corners of the great streets are where London puts a dome.
describe('a turret on a corner', () => {
  const T = CITY_DETAIL.turret;
  const ring: Pt[] = [[0, 0], [30, 0], [30, 24], [0, 24]];
  const south = { a: [0, 0] as Pt, c: [30, 0] as Pt, n: [0, -1] as Pt, len: 30 };
  const east = { a: [30, 0] as Pt, c: [30, 24] as Pt, n: [1, 0] as Pt, len: 24 };
  it('stands over it, as far back from both walls as the attics', () => {
    const c = turret([south, east], ring)!;
    expect(c[0]).toBeCloseTo(30 - CITY_DETAIL.attic.back - T.r);
    expect(c[1]).toBeCloseTo(CITY_DETAIL.attic.back + T.r);
  });
  it('and also over one that is cut off', () => {
    const cut: Pt[] = [[0, 0], [28, 0], [30, 2], [30, 24], [0, 24]];
    const c = turret([{ ...south, c: [28, 0], len: 28 }, { ...east, a: [30, 2], len: 22 }], cut)!;
    expect(c[0]).toBeCloseTo(30 - CITY_DETAIL.attic.back - T.r);
  });
  it('not where walls do not meet, are short, run on, or meet inwards', () => {
    expect(turret([south], ring)).toBeNull();
    expect(turret([{ ...south, a: [24, 0], len: 6 }, east], ring)).toBeNull();
    expect(turret([{ ...south, c: [15, 0], len: 15 }, { ...south, a: [15, 0], len: 15 }], ring)).toBeNull();
    // (Two wings round a yard: the corner is outside the house.)
    const yard: Pt[] = [[0, 0], [15, 0], [15, 12], [30, 12], [30, 30], [0, 30]];
    expect(turret([{ a: [15, 0], c: [15, 12], n: [1, 0], len: 12 }, { a: [15, 12], c: [30, 12], n: [0, -1], len: 15 }], yard)).toBeNull();
  });
});
