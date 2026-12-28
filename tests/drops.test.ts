import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { planDrops } from '../scripts/lib/drops';
import { BAKE, TACTILE } from '../src/config';
import type { Pt } from '../src/map/geom2d';
import { Drops, dropPieces, heightOn } from '../src/map/drops';
import { STAGE } from '../src/map/stage';
import type { NavData, NavTactile } from '../src/map/types';
import { tactileGeometry } from '../src/render/tactile';

// GFX-MAP, step 94: the kerb comes down to the road where people cross.
const K = BAKE.kerbHeight;
const D = BAKE.kerbStone + TACTILE.depth;
const F = TACTILE.drop.flare;
// A kerb running north at x = 0, the pavement to the east of it.
const spot: NavTactile = { x: BAKE.kerbStone + TACTILE.depth / 2, z: 0, h: 0, w: 2.4, red: false, drop: true };

describe('dropped kerbs', () => {
  it('are nearly level with the road at the kerb, and rise to the pavement behind the blisters and at the sides', () => {
    expect(heightOn(spot, 0, 0, K)).toBeCloseTo(TACTILE.drop.low, 5);
    expect(heightOn(spot, 0, 1.2, K)).toBeCloseTo(TACTILE.drop.low, 5);
    expect(heightOn(spot, D, 0, K)).toBeCloseTo(K, 5);
    expect(heightOn(spot, 0, 1.2 + F, K)).toBeCloseTo(K, 5);
    expect(heightOn(spot, D / 2, 0, K)).toBeCloseTo((K + TACTILE.drop.low) / 2, 5);
    expect(heightOn(spot, 3, 5, K)).toBe(K);
    // No steeper than a bike takes without a jolt.
    expect(K - TACTILE.drop.low).toBeLessThan(D / 8);
  });
  it('are flat pieces, each a plane, that meet the pavement round them and reach a little over a kerb that bows out', () => {
    const pieces = dropPieces(spot);
    expect(Math.min(...pieces.flat().map(([x]) => x))).toBeCloseTo(-TACTILE.drop.lip, 5);
    for (const ring of pieces) {
      const h = ring.map(([x, z]) => heightOn(spot, x, z, K));
      const mid = ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]);
      expect(heightOn(spot, mid[0]!, mid[1]!, K)).toBeCloseTo(h.reduce((a, b) => a + b, 0) / h.length, 5);
    }
  });
  it('carry the blister paving down with them', () => {
    const p = tactileGeometry([spot], K).getAttribute('position');
    const at = Array.from({ length: 4 }, (_, i) => [p.getX(i), p.getY(i), p.getZ(i)] as const);
    for (const [x, y, z] of at) expect(y - heightOn(spot, x, z, K)).toBeCloseTo(TACTILE.proud, 4);
    expect(Math.min(...at.map((v) => v[1]))).toBeLessThan(0.1);
  });
  it('are where people walk: off the road, up the slope and onto the pavement', () => {
    const d = new Drops([spot], K);
    expect(d.at(-1, 0, true)).toBe(0);
    expect(d.at(0.01, 0, true)).toBeCloseTo(TACTILE.drop.low, 2);
    expect(d.at(D / 2, 0, true)).toBeCloseTo(heightOn(spot, D / 2, 0, K), 5);
    expect(d.at(D + 0.5, 0, true)).toBe(K);
    expect(d.at(D / 2, 0, false)).toBeCloseTo(heightOn(spot, D / 2, 0, K), 5);
    // (A kerb that bows out is no step up.)
    expect(heightOn(spot, -0.15, 0, K)).toBeCloseTo(TACTILE.drop.low, 5);
    // Elsewhere as it was: the road at 0, the pavement at the kerb's height.
    expect(d.at(40, 40, true)).toBe(0);
    expect(d.at(40, 40, false)).toBe(K);
  });

  const ring: Pt[] = [[-3, -50], [3, -50], [3, 50], [-3, 50]];
  const edges = ring.map((a, i) => ({ a, b: ring[(i + 1) % 4]! }));
  const by = (n: number): NavTactile => ({ x: 3 + BAKE.kerbStone + TACTILE.depth / 2, z: -n, h: Math.PI, w: 2.4, red: false });
  // The outline goes round with the road on its left: its east side runs north, so away from the road is east.
  const east = (n: number): NavTactile => ({ ...by(n), h: 0 });
  it('are made narrower where the kerb is straight for less', () => {
    const got = planDrops([east(48.4)], edges, [])[0]!;
    expect(got.drop).toBe(true);
    expect(got.w).toBeLessThan(2.4);
  });
  it('are cut only where the kerb runs straight, nothing big stands, and not into one another', () => {
    expect(planDrops([east(0)], edges, []).map((t) => t.drop)).toEqual([true]);
    // At the end of the road the kerb turns away.
    expect(planDrops([east(49.5)], edges, []).map((t) => t.drop)).toEqual([undefined]);
    expect(planDrops([east(0), east(1.5)], edges, []).map((t) => t.drop)).toEqual([true, undefined]);
    expect(planDrops([east(0)], edges, [{ type: 'tree', x: 3.8, z: 0 }]).map((t) => t.drop)).toEqual([undefined]);
    expect(planDrops([east(0)], edges, [{ type: 'belisha', x: 3.8, z: 0 }]).map((t) => t.drop)).toEqual([true]);
  });

  // Step 248: a quarter of them had none for want of a hand's breadth.
  it('move along the kerb a little where there is no room, with who crosses still on them', () => {
    // Too near a corner for even the narrowest, where it stands.
    const [t] = planDrops([east(48.9)], edges, []);
    expect(t!.drop).toBe(true);
    expect(-t!.z).toBeLessThan(48.9);
    expect(48.9 + t!.z).toBeLessThanOrEqual(t!.w / 2);
    // Not onto what is in the way there.
    expect(planDrops([east(48.9)], edges, [], () => false).map((o) => o.drop)).toEqual([undefined]);
    // Clear of a post, if there is a place that is.
    const post = { type: 'lamp' as const, x: 3.8, z: t!.z + 0.3 };
    const [u] = planDrops([east(48.9)], edges, [post]);
    expect(u!.drop).toBe(true);
    expect(Math.abs(u!.z - post.z)).toBeGreaterThan(u!.w / 2);
    // One that has room stays where it is.
    expect(planDrops([east(0)], edges, [], () => false)[0]).toMatchObject({ z: east(0).z, w: 2.4, drop: true });
  });

  const NAV = `public/${STAGE.mapDir}/nav.json`;
  it.skipIf(!existsSync(NAV))('are at most of the crossings on the map, with what stands on them let down too', () => {
    const nav = JSON.parse(readFileSync(NAV, 'utf8')) as NavData;
    const drops = nav.tactile!.filter((t) => t.drop);
    expect(drops.length / nav.tactile!.length).toBeGreaterThan(0.6);
    let low = 0;
    for (const p of nav.props) {
      const y = Math.min(...drops.filter((t) => Math.abs(t.x - p.x) + Math.abs(t.z - p.z) < 6).map((t) => heightOn(t, p.x, p.z, nav.kerbHeight)), nav.kerbHeight);
      if (y > nav.kerbHeight - 0.005) continue;
      low++;
      expect(p.y ?? nav.kerbHeight, `${p.type} at ${p.x}, ${p.z}`).toBeCloseTo(y, 1);
    }
    expect(low).toBeGreaterThan(5);
  });
});
