import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { farTree } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';
import { Kit } from '../src/slice/kit';
import { farCrown, farShade, massRadius, tree, treeKind, treeLeaves, treeRise, treeScale, treeShape } from '../src/slice/tree';

describe('a tree to the standard of the rest of the street (GFX-MAP)', () => {
  const T = GFX.tree;
  const s = treeShape();

  it('is the same tree every time', () => {
    expect(treeShape()).toEqual(s);
  });

  it('has a crown of clumps on limbs, inside the size the far tree has', () => {
    expect(s.clumps.length).toBe(T.clumps);
    expect(s.limbs.length).toBe(T.limbs);
    for (const c of s.clumps) {
      expect(Math.hypot(c.x, c.z) + c.r).toBeLessThanOrEqual(T.crown / 2 + 0.01);
      // Nothing hangs where people walk or a van passes.
      expect(c.y - c.r).toBeGreaterThanOrEqual(T.clear);
      expect(c.y + c.r).toBeLessThanOrEqual(T.trunk + T.crown + 0.01);
    }
    // Every limb starts on the trunk and ends in the crown.
    for (const l of s.limbs) {
      expect(Math.hypot(l[0]![0], l[0]![2])).toBeLessThan(0.2);
      expect(l[l.length - 1]![1]).toBeGreaterThan(T.trunk);
    }
  });

  it('fills the crown all round, not one side of it', () => {
    const q = [0, 0, 0, 0];
    for (const c of s.clumps) q[(c.x > 0 ? 1 : 0) + (c.z > 0 ? 2 : 0)]!++;
    for (const n of q) expect(n).toBeGreaterThanOrEqual(T.clumps / 8);
  });

  it('is as wide as the far tree it takes over from (the same sum Dressing does)', () => {
    const hash = (i: number): number => {
      const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    for (const i of [0, 7, 131, 2000]) expect(treeScale(i) * T.crown).toBeCloseTo(5.2 + hash(i + 7) * 2.6, 6);
    // And as tall: the far tree's top is its fork less 0.7 m plus 0.95 of its width.
    for (const i of [0, 7, 131, 2000]) expect(treeRise(i) * (T.trunk + T.crown)).toBeCloseTo(3 + hash(i) * 1.6 - 0.7 + (5.2 + hash(i + 7) * 2.6) * 0.95, 6);
  });
});

describe('the crown has leaves, not only round masses (GFX-MAP, step 43)', () => {
  const T = GFX.tree;
  const shape = treeShape();
  const leaves = treeLeaves(shape);

  it('sprays the same leaves every time, so many a clump, each of a leaf\'s size', () => {
    expect(treeLeaves(shape)).toEqual(leaves);
    expect(leaves.length).toBe(T.clumps * T.sprays.per);
    for (const l of leaves) {
      expect(l.size).toBeGreaterThanOrEqual(T.sprays.size[0]);
      expect(l.size).toBeLessThanOrEqual(T.sprays.size[1]);
      expect(Math.hypot(...l.out)).toBeCloseTo(1, 6);
      expect(Math.hypot(...l.along)).toBeCloseTo(1, 6);
    }
  });

  it('stands each at the skin of its clump, and most of them on the outside of the crown where they are seen', () => {
    let outer = 0;
    leaves.forEach((l, i) => {
      const c = shape.clumps[Math.floor(i / T.sprays.per)]!;
      // The clump is squashed to 0.82 high.
      const d = Math.hypot(l.at[0] - c.x, (l.at[1] - c.y) / 0.82, l.at[2] - c.z) / c.r;
      // (Step 368: with its shoots and hollows.)
      expect(d).toBeGreaterThan(T.sprays.out[0] - T.sprays.shoots * 0.4 - 0.01);
      expect(d).toBeLessThan(T.sprays.out[1] + T.sprays.shoots * 2 + 0.01);
      // Nothing hangs where people walk.
      expect(l.at[1] - l.size).toBeGreaterThanOrEqual(T.clear - 0.45);
      if (l.out[0] * l.at[0] + l.out[2] * l.at[2] >= 0 || l.out[1] > 0.3) outer++;
    });
    expect(outer / leaves.length).toBeGreaterThan(0.7);
  });
});

describe('the far tree is the same tree (GFX-MAP, step 47)', () => {
  it('has the near tree\'s clumps, where they are once it is scaled to this prop', () => {
    for (const i of [0, 7, 131]) {
      const shape = treeShape(treeKind(i));
      const far = farCrown(i);
      expect(farCrown(i)).toEqual(far);
      for (const d of far) {
        const c = shape.clumps.find((k) => Math.abs(k.x * treeScale(i) - d.x) < 1e-9 && Math.abs(k.z * treeScale(i) - d.z) < 1e-9 && Math.abs(k.y * treeRise(i) - d.y) < 1e-9);
        expect(c, 'one of the near tree\'s').toBeDefined();
        expect(d.r).toBeCloseTo(c!.r * treeScale(i) * GFX.tree.far.big, 6);
        // Squashed as the near clump is.
        expect(d.up).toBeCloseTo(c!.r * 0.82 * treeRise(i) * GFX.tree.far.big, 6);
        expect(d.tone).toBe(c!.tone);
      }
    }
  });

  it('leaves out the clumps buried in the crown, and none that makes its outline', () => {
    const shape = treeShape(treeKind(7));
    const far = farCrown(7);
    const all = shape.clumps.map((c) => ({ x: c.x * treeScale(7), y: c.y * treeRise(7), z: c.z * treeScale(7), r: c.r * treeScale(7) * GFX.tree.far.big, up: c.r * 0.82 * treeRise(7) * GFX.tree.far.big }));
    expect(far.length).toBeLessThan(all.length * 0.8);
    expect(far.length).toBeGreaterThan(all.length * 0.4);
    // As far out every way round, as high and as low.
    const reach = (set: typeof all, a: number): number => Math.max(...set.map((c) => c.x * Math.cos(a) + c.z * Math.sin(a) + c.r));
    for (let k = 0; k < 12; k++) expect(reach(far, (k / 12) * Math.PI * 2)).toBeCloseTo(reach(all, (k / 12) * Math.PI * 2), 6);
    expect(Math.max(...far.map((c) => c.y + c.up))).toBeCloseTo(Math.max(...all.map((c) => c.y + c.up)), 6);
    expect(Math.min(...far.map((c) => c.y - c.up))).toBeCloseTo(Math.min(...all.map((c) => c.y - c.up)), 6);
  });

  it('lights each mass as a round thing: every corner faces away from the middle of its clump', () => {
    const trunk = new TileSoup();
    farTree(trunk, new TileSoup(), 7);
    const g = trunk.geometry();
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const far = farCrown(7);
    let round = 0;
    for (let v = 0; v < pos.count; v++) {
      const [x, y, z] = [pos.getX(v), pos.getY(v), pos.getZ(v)];
      // Which clump is this corner on the skin of, and does it face straight out of it?
      const on = far.some((c) => {
        const d = [x - c.x, (y - c.y) * (c.r / c.up), z - c.z] as const;
        const l = Math.hypot(...d);
        if (l < c.r * 0.3 || l > c.r * 1.2 * GFX.tree.kinds[treeKind(7)]!.swell) return false;
        const out = [x - c.x, y - c.y, z - c.z] as const;
        const ol = Math.hypot(...out);
        return (nor.getX(v) * out[0] + nor.getY(v) * out[1] + nor.getZ(v) * out[2]) / ol > 0.999;
      });
      if (on) round++;
    }
    // All of the crown's corners; the trunk's few may or may not sit near a clump.
    expect(round).toBeGreaterThanOrEqual(far.length * 25 * 3);
    expect(far.length).toBeGreaterThan(10);
  });

  it('is darker under each mass and low in the crown, as the near one is (step 58)', () => {
    const c = { x: 0, y: 6, z: 0, r: 1, up: 0.8, tone: 1 };
    const [under, top] = farShade(c, 0);
    expect(under).toBeLessThan(top * 0.9);
    const high = farShade({ ...c, y: 9 }, 0);
    expect(high[0]).toBeGreaterThan(under);
    expect(high[1]).toBeGreaterThan(top);
  });

  it('is drawn as those masses in leaf green and not as crossed cards of another green', () => {
    const trunk = new TileSoup();
    const leaf = new TileSoup();
    farTree(trunk, leaf, 7);
    expect(leaf.count, 'no leaf cards').toBe(0);
    // The soup keeps three corners a triangle. Trunk, limbs and grille are under 40 triangles; the crown is the rest,
    // and cheap: no more than 26 triangles a clump.
    expect(trunk.count / 3).toBeGreaterThan(farCrown(7).length * 20);
    expect(trunk.count / 3).toBeLessThan(farCrown(7).length * 26 + 40);
    // And under 800 triangles a tree in all.
    expect(trunk.count / 3).toBeLessThan(800);
  });
});

describe('the crown is leaves with shade between them, not masses with leaves on (GFX-MAP, step 79)', () => {
  const T = GFX.tree;
  const k = new Kit();
  tree(k);
  const leaf = k.pack(false).filter((p) => p.name === 'crown');
  const light: number[] = [];
  for (const p of leaf) for (let i = 0; i < p.color.length; i += 9) light.push(p.color[i + 1]!);
  const blades = T.clumps * T.sprays.per * 2;
  const mean = (v: number[]): number => v.reduce((a, b) => a + b, 0) / v.length;

  it('leaves no bigger than a plane\'s are', () => {
    expect(T.sprays.size[1]).toBeLessThanOrEqual(0.34);
  });
  it('enough of them to hide what is behind: half as much leaf again as there is skin seen of the masses', () => {
    const area = treeLeaves(treeShape()).reduce((n, l) => n + l.size * l.size * 0.3, 0) / T.clumps;
    const r = (T.clump[0] + T.clump[1]) / 2;
    expect(area).toBeGreaterThan(r * r * 3.2);
  });
  // Step 229: from above and in the sun it was a heap of smooth green mushrooms: the masses stood out through their own leaves.
  it('with the masses well inside them: hardly a leaf is swallowed by the one it grows on', () => {
    for (const kind of [0, 1, 2]) {
      const shape = treeShape(kind);
      const all = treeLeaves(shape);
      let under = 0;
      all.forEach((l, i) => {
        const c = shape.clumps[Math.floor(i / T.sprays.per)]!;
        const mid = [0, 1, 2].map((q) => l.at[q]! + l.along[q]! * l.size * 0.5 - [c.x, c.y, c.z][q]!) as [number, number, number];
        const [x, y, z] = [mid[0], mid[1] / 0.82, mid[2]];
        const d = Math.hypot(x, y, z);
        if (d < massRadius(c, T.kinds[kind]!.core, (x / d) * c.r, (y / d) * c.r, (z / d) * c.r)) under++;
      });
      expect(under / all.length).toBeLessThan(0.15);
    }
  });
  it('and none of them bald on top, those lowest down either', () => {
    for (const kind of [0, 1, 2]) {
      const shape = treeShape(kind);
      const all = treeLeaves(shape);
      shape.clumps.forEach((_, i) => {
        const up = all.slice(i * T.sprays.per, (i + 1) * T.sprays.per).filter((l) => l.out[1] > 0.5).length;
        expect(up / T.sprays.per).toBeGreaterThan(0.1);
      });
    }
  });
  it('and what is behind is darker than they are', () => {
    expect(light.length).toBeGreaterThan(blades);
    expect(mean(light.slice(0, -blades))).toBeLessThan(mean(light.slice(-blades)) * 0.72);
  });
  it('for no more triangles than a street of trees can have', () => {
    expect(light.length).toBeLessThan(28000);
  });
  it('the far tree as dark as that comes to on the whole', () => {
    // How much of the mass its leaves hide, seen from outside: half of them face away edge-on, and they overlap.
    const area = treeLeaves(treeShape()).reduce((n, l) => n + l.size * l.size * 0.3, 0) / T.clumps;
    const r = (T.clump[0] + T.clump[1]) / 2;
    const hidden = 1 - Math.exp((-0.5 * area) / (2 * Math.PI * r * r));
    const near = hidden * T.sprays.light + (1 - hidden) * T.sprays.behind;
    expect(Math.abs(T.far.tone - near)).toBeLessThan(0.05);
  });
});

describe('not every tree is one tree (GFX-MAP, step 92)', () => {
  const T = GFX.tree;
  it('a plane, a lime and an open one, all three in any handful of trees, the same one every time', () => {
    const n = [0, 0, 0];
    for (let i = 0; i < 300; i++) {
      expect(treeKind(i)).toBe(treeKind(i));
      n[treeKind(i)]!++;
    }
    for (const q of n) expect(q).toBeGreaterThan(45);
    expect(T.kinds).toHaveLength(3);
  });
  it('each inside the size the far tree has, and clear of heads and vans', () => {
    for (const kind of [0, 1, 2]) {
      const s = treeShape(kind);
      expect(treeShape(kind)).toEqual(s);
      for (const c of s.clumps) {
        expect(Math.hypot(c.x, c.z) + c.r).toBeLessThanOrEqual(T.crown / 2 + 0.01);
        expect(c.y - c.r).toBeGreaterThanOrEqual(T.clear - 1e-9);
        expect(c.y + c.r).toBeLessThanOrEqual(T.trunk + T.crown + 0.01);
      }
    }
  });
  it('the lime is narrow and widest low down; the open one has sky between its boughs', () => {
    const wide = (kind: number, from: number, to: number): number => Math.max(0, ...treeShape(kind).clumps.filter((c) => c.y >= from && c.y < to).map((c) => Math.hypot(c.x, c.z) + c.r));
    const top = T.trunk + T.crown;
    expect(wide(1, 0, top)).toBeLessThan(wide(0, 0, top) * 0.85);
    expect(wide(1, 0, T.trunk + T.crown * 0.45)).toBeGreaterThan(wide(1, T.trunk + T.crown * 0.7, top) * 1.3);
    const leaf = (kind: number): number => treeShape(kind).clumps.reduce((n, c) => n + c.r ** 3, 0);
    expect(leaf(2)).toBeLessThan(leaf(0) * 0.5);
  });
  it('and their leaves are not one green, near or far', () => {
    expect(new Set(T.kinds.map((q) => q.leaf)).size).toBe(3);
    const mean = (i: number): string => {
      const soup = new TileSoup();
      farTree(soup, new TileSoup(), i);
      const c = soup.geometry().getAttribute('color').array;
      // Which of red and green a far crown has more of, and by how much.
      let [a, b] = [0, 0];
      for (let q = c.length / 2; q < c.length; q += 3) [a, b] = [a + c[Math.floor(q / 3) * 3]!, b + c[Math.floor(q / 3) * 3 + 1]!];
      return (a / b).toFixed(1);
    };
    const one = [0, 1, 2].map((k) => Array.from({ length: 60 }, (_, i) => i).find((i) => treeKind(i) === k)!);
    expect(new Set(one.map(mean)).size).toBeGreaterThan(1);
  });
  it('seen from under it, the lowest masses have leaves on them too: that is where one rides', () => {
    for (const kind of [0, 1, 2]) {
      const s = treeShape(kind);
      const low = s.clumps.map((c, n) => ({ c, n })).filter(({ c }) => c.y - c.r < T.clear + 1.2);
      expect(low.length).toBeGreaterThan(1);
      const leaves = treeLeaves(s);
      for (const { n } of low) {
        const under = leaves.slice(n * T.sprays.per, (n + 1) * T.sprays.per).filter((l) => l.out[1] < -0.35).length;
        expect(under / T.sprays.per, `kind ${kind}, mass ${n}`).toBeGreaterThan(0.3);
      }
    }
  });
  it('the trunk is bark, laid by the metre, not planks stretched from root to fork', () => {
    const k = new Kit();
    tree(k);
    const bark = k.pack(false).find((p) => p.name === 'bark')!;
    expect(k.pack(false).some((p) => p.name === 'timber')).toBe(false);
    // As far up the picture as up the trunk.
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = 1; i < bark.uv!.length; i += 2) [lo, hi] = [Math.min(lo, bark.uv![i]!), Math.max(hi, bark.uv![i]!)];
    expect(hi - lo).toBeGreaterThan(T.trunk);
  });
});
