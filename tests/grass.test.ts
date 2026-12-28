import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { distToSegment, pointInRing } from '../src/map/geom2d';
import { Lawns } from '../src/render/grassLay';

// GFX-MAP, step 172: a lawn was a flat green sheet with a cut edge. Near the camera it has blades.
const G = GFX.grass;
const square: [number, number][] = [[1, 1], [19, 1], [19, 14], [1, 14]];
const tris = [[1, 1, 19, 1, 19, 14], [1, 1, 19, 14, 1, 14]] as const;
const bed: [number, number][] = [[6, 6], [10, 6], [10, 9], [6, 9]];
const lawns = new Lawns(tris, [bed]);
const all = (): { x: number; z: number; tall: number }[] => {
  const out: { x: number; z: number; tall: number }[] = [];
  const at = new Float32Array(G.most * 4);
  const more = new Float32Array(G.most * 3);
  for (let i = -1; i < 6; i++) for (let j = -1; j < 6; j++) {
    const n = lawns.lay(i, j, at, more);
    expect(n).toBeLessThanOrEqual(G.most);
    for (let q = 0; q < n; q++) out.push({ x: at[q * 4]!, z: at[q * 4 + 1]!, tall: at[q * 4 + 3]! });
  }
  return out;
};

describe('blades on a lawn', () => {
  const tufts = all();
  it('stand on the grass and nowhere else, not in a flower bed', () => {
    expect(tufts.length).toBeGreaterThan(18 * 13 * G.tufts * 0.5);
    for (const t of tufts) {
      expect(pointInRing([t.x, t.z], square)).toBe(true);
      expect(pointInRing([t.x, t.z], bed)).toBe(false);
    }
  });
  it('are thicker and longer along its edge, where nobody mows, and not along the line between two of its triangles', () => {
    const off = (t: { x: number; z: number }, a: [number, number], b: [number, number]): number => distToSegment([t.x, t.z], a, b);
    const edge = tufts.filter((t) => off(t, [1, 1], [19, 1]) < 0.08);
    const middle = tufts.filter((t) => t.z > 11 && t.z < 11.08);
    const seam = tufts.filter((t) => off(t, [1, 1], [19, 14]) < 0.04 && t.x > 11 && t.x < 18);
    const mean = (l: typeof tufts): number => l.reduce((s, t) => s + t.tall, 0) / l.length;
    expect(edge.length).toBeGreaterThan(middle.length * 3);
    expect(mean(edge)).toBeGreaterThan(mean(tufts) * 1.15);
    expect(seam.length / 8.5).toBeLessThan(G.edge * 0.6);
  });
  it('are the same every time', () => {
    expect(all()).toEqual(tufts);
  });
});
