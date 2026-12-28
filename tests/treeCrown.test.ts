import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { farCrown, tree, treeKind, treeShape } from '../src/slice/tree';

// GFX-MAP, step 311: the plane's masses lay on the skin of one ball, and the tree stood on its trunk like a lollipop.
const T = GFX.tree;
/** How much (0 to 1) of the oval round a crown is leaf, seen level from `a`; and how far its edge goes in and out. */
const seen = (clumps: readonly { x: number; y: number; z: number; r: number }[], a: number): { full: number; ragged: number } => {
  const flat = clumps.map((c) => ({ u: c.x * Math.cos(a) + c.z * Math.sin(a), v: c.y, r: c.r }));
  const [u0, u1] = [Math.min(...flat.map((c) => c.u - c.r)), Math.max(...flat.map((c) => c.u + c.r))];
  const [v0, v1] = [Math.min(...flat.map((c) => c.v - c.r * 0.82)), Math.max(...flat.map((c) => c.v + c.r * 0.82))];
  const [cu, cv] = [(u0 + u1) / 2, (v0 + v1) / 2];
  const leaf = (u: number, v: number): boolean => flat.some((c) => ((u - c.u) / c.r) ** 2 + ((v - c.v) / (c.r * 0.82)) ** 2 < 1);
  let [n, all] = [0, 0];
  for (let u = u0; u < u1; u += 0.1) for (let v = v0; v < v1; v += 0.1) if (((u - cu) / (u1 - cu)) ** 2 + ((v - cv) / (v1 - cv)) ** 2 < 1) { all++; if (leaf(u, v)) n++; }
  const edge = Array.from({ length: 36 }, (_, i) => {
    const w = (i / 36) * Math.PI * 2;
    for (let d = 1.2; d > 0; d -= 0.02) if (leaf(cu + Math.cos(w) * d * (u1 - cu), cv + Math.sin(w) * d * (v1 - cv))) return d;
    return 0;
  });
  const mean = edge.reduce((s, d) => s + d, 0) / 36;
  return { full: n / all, ragged: Math.sqrt(edge.reduce((s, d) => s + (d - mean) ** 2, 0) / 36) / mean };
};
const sides = [0, 0.5, 1, 1.6, 2.1, 2.6];

describe('the crown of a plane', () => {
  const s = treeShape(0);
  it('is no ball: its edge goes in and out, with sky in it, from whichever side', () => {
    for (const a of sides) {
      const { full, ragged } = seen(s.clumps, a);
      expect(ragged, `from ${a}`).toBeGreaterThan(0.09);
      expect(full, `from ${a}`).toBeLessThan(0.92);
      // (But it is a leafy tree: the open one is the thin one.)
      expect(full, `from ${a}`).toBeGreaterThan(0.6);
    }
  });
  it('and is as much so from far off', () => {
    const i = [0, 1, 2, 3, 4, 5, 6, 7, 8].find((n) => treeKind(n) === 0)!;
    for (const a of sides) expect(seen(farCrown(i).map((c) => ({ ...c, r: c.r })), a).ragged).toBeGreaterThan(0.07);
  });
  it('every bough ends in leaf, and every mass is near a bough', () => {
    const ends = s.limbs.map((l) => l[l.length - 1]!);
    for (const e of ends) expect(Math.min(...s.clumps.map((c) => Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2]) - c.r))).toBeLessThan(0);
    for (const c of s.clumps) expect(Math.min(...ends.map((e) => Math.hypot(c.x - e[0], c.y - e[1], c.z - e[2])))).toBeLessThan(1.9);
  });
  it('and the boughs are thick at the trunk and thin at the end', () => {
    const k = new Kit();
    tree(k, 0);
    const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('bark')!;
    expect(parts.length).toBe(T.limbs + 1);
    const bough = parts[1]!.getAttribute('position');
    const l = s.limbs[0]!;
    /** How far the corners by one end of it are from there. */
    const girth = (e: readonly number[]): number => {
      const d = Array.from({ length: bough.count }, (_, i) => Math.hypot(bough.getX(i) - e[0]!, bough.getY(i) - e[1]!, bough.getZ(i) - e[2]!));
      return Math.min(...d);
    };
    expect(girth(l[l.length - 1]!)).toBeLessThan(girth(l[0]!) * 0.5);
  });
});
