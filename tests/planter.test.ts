import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { plantingOf } from '../src/slice/fineList';

describe('planters are not all planted alike (GFX-MAP, step 23)', () => {
  const n = GFX.furniture.planter.plantings.length;

  it('has at least three plantings', () => {
    expect(n).toBeGreaterThanOrEqual(3);
  });

  it('gives a planter the same planting every time, from where it stands', () => {
    expect(plantingOf(12.5, -40.25, n)).toBe(plantingOf(12.5, -40.25, n));
  });

  it('uses every planting, none for more than half of a street of them', () => {
    const seen = new Array<number>(n).fill(0);
    for (let i = 0; i < 300; i++) seen[plantingOf(-200 + i * 6.3, 14 + (i % 2) * 7.5, n)]!++;
    for (const c of seen) {
      expect(c).toBeGreaterThan(30);
      expect(c).toBeLessThan(150);
    }
  });

  it('has a detailed model for each', async () => {
    const { MODELS, fineKey } = await import('../src/slice/props');
    const keys = new Set<string>();
    for (let i = 0; i < 60; i++) keys.add(fineKey({ type: 'planter', x: i * 6.3, z: 3, h: 0 } as never));
    expect(keys.size).toBe(n);
    for (const k of keys) expect(MODELS[k], k).toBeTypeOf('function');
  });
});

describe('the far planter is the height of the detailed one it changes over to (GFX-MAP, step 25)', () => {
  it('has a hedge as high as that planting\'s biggest clump, to 3 cm', async () => {
    const { hedgeTop } = await import('../src/slice/fineList');
    const P = GFX.furniture.planter;
    P.plantings.forEach((planting, i) => {
      // The detailed hedge (furniture.ts): a clump of radius r sits r * 0.55 above the box and is squashed to 0.85 high.
      const top = Math.max(...P.clumps.map(([, , r]) => P.height + r * planting.size * (0.55 + 0.85)));
      expect(Math.abs(hedgeTop(i) - top), `planting ${i}`).toBeLessThan(0.03);
    });
    expect(hedgeTop(2)).toBeGreaterThan(hedgeTop(1));
  });
});

describe('the far planter has the flowers of the detailed one (GFX-MAP, step 38)', () => {
  it('lists every flower of a planting: along the edges of the box, in that planting\'s colours', async () => {
    const { flowerSpots } = await import('../src/slice/fineList');
    const P = GFX.furniture.planter;
    P.plantings.forEach((planting, i) => {
      const spots = flowerSpots(i);
      expect(spots.length).toBe(P.flowers);
      const allowed = planting.petals.map((q) => P.petals[q]);
      for (const s of spots) {
        expect(Math.abs(s.x)).toBeLessThan(P.length / 2);
        expect(Math.abs(Math.abs(s.z) - (P.depth / 2 - 0.1))).toBeLessThan(0.03);
        expect(s.y).toBeGreaterThan(P.height - 0.03);
        expect(s.y).toBeLessThan(P.height + 0.04);
        expect(allowed).toContain(s.color);
      }
      expect(flowerSpots(i)).toEqual(spots);
    });
  });
});

describe('the far hedge is the detailed one\'s clumps (GFX-MAP, step 39)', () => {
  it('lists the clumps of a planting: mirrored, sized and toned as that planting is, the tallest at the hedge top', async () => {
    const { hedgeClumps, hedgeTop } = await import('../src/slice/fineList');
    const P = GFX.furniture.planter;
    P.plantings.forEach((planting, i) => {
      const clumps = hedgeClumps(i);
      expect(clumps.length).toBe(P.clumps.length);
      clumps.forEach((c, q) => {
        const [x, z, r, tone] = P.clumps[q]!;
        expect(c.x).toBeCloseTo(x * planting.mirror, 6);
        expect(c.z).toBeCloseTo(z, 6);
        expect(c.r).toBeCloseTo(r * planting.size, 6);
        expect(c.tone).toBeCloseTo(tone * planting.leaf, 6);
        expect(c.foot).toBeLessThan(P.height);
        expect(c.top).toBeGreaterThan(P.height + c.r);
      });
      expect(Math.max(...clumps.map((c) => c.top))).toBeCloseTo(hedgeTop(i), 6);
    });
  });
});

describe('the hedge is leaves, not balls (GFX-MAP, step 76)', () => {
  it('leaves stand out of every clump all over what is seen of it, small as box is, and no higher than the far hedge by much', async () => {
    const { hedgeClumps, hedgeTop } = await import('../src/slice/fineList');
    const { hedgeLeaves } = await import('../src/slice/furniture');
    const P = GFX.furniture.planter;
    P.plantings.forEach((_, i) => {
      const leaves = hedgeLeaves(i);
      expect(leaves).toEqual(hedgeLeaves(i));
      expect(leaves.length).toBe(P.clumps.length * P.sprigs.per);
      for (const c of hedgeClumps(i)) {
        const own = leaves.filter((l) => Math.hypot(l.at[0] - c.x, (l.at[1] - c.y) / 0.85, l.at[2] - c.z) < c.r * 1.15);
        // Every quarter of the way round, and the top.
        for (let q = 0; q < 4; q++) expect(own.filter((l) => Math.floor((Math.atan2(l.at[2] - c.z, l.at[0] - c.x) / Math.PI + 1) * 2) % 4 === q).length).toBeGreaterThan(P.sprigs.per / 12);
        expect(own.filter((l) => l.out[1] > 0.6).length).toBeGreaterThan(P.sprigs.per / 10);
      }
      for (const l of leaves) {
        expect(l.size).toBeLessThan(0.09);
        expect(l.at[1]).toBeGreaterThan(P.height - 0.02);
        expect(l.at[1] + l.along[1] * l.size).toBeLessThan(hedgeTop(i) + 0.08);
        expect(Math.hypot(...l.along)).toBeCloseTo(1, 5);
      }
    });
  });
  it('and the model has them: two triangles a leaf', async () => {
    const { Kit } = await import('../src/slice/kit');
    const { planter } = await import('../src/slice/furniture');
    const k = new Kit();
    planter(k, 0);
    const leaf = k.pack(false).filter((p) => p.name === 'crown').reduce((n, p) => n + p.position.length / 9, 0);
    expect(leaf).toBeGreaterThan(GFX.furniture.planter.clumps.length * GFX.furniture.planter.sprigs.per * 2);
  });
  // Step 254: they were plain diamonds on a smooth ball, and the flowers were balls.
  it('its leaves are sprigs as a tree\'s are, and its flowers have petals', async () => {
    const { Kit } = await import('../src/slice/kit');
    const { planter } = await import('../src/slice/furniture');
    const { flowerSpots } = await import('../src/slice/fineList');
    const k = new Kit();
    planter(k, 0);
    const parts = k.pack(false);
    const crown = parts.filter((p) => p.name === 'crown');
    const sprigs = crown.reduce((n, p) => n + p.uv.filter((v, i) => i % 2 === 0 && v < -0.5).length / 6, 0);
    expect(sprigs).toBe(GFX.furniture.planter.clumps.length * GFX.furniture.planter.sprigs.per);
    const petals = parts.filter((p) => p.name === 'plastic').reduce((n, p) => n + p.position.length / 18, 0);
    expect(petals).toBeGreaterThanOrEqual(flowerSpots(0).length * 5);
    expect(petals).toBeLessThan(flowerSpots(0).length * 40);
  });
});
