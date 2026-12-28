import { describe, expect, it } from 'vitest';
import { PEDS } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavGraph, NavProp, PavementEdge } from '../src/map/types';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians } from '../src/sim/Pedestrians';
import { thingBlocks } from '../src/sim/stairs';

// GFX-MAP, step 223: people walked through lamp posts, bollards and boards on the pavement.
const walk = (props: NavProp[], blocks = thingBlocks(props)) => {
  const g = { nodes: [[-60, 0], [60, 0]], edges: [{ a: 0, b: 1, points: [[-60, 0], [60, 0]], kind: 'footway' }] } as unknown as NavGraph<PavementEdge>;
  const p = new Pedestrians(new PavementPaths(g, PEDS.sampleSpacing, PEDS.cellSize), new Rng(5), 0.14, 40);
  p.things = blocks;
  const hit = new Set<string>();
  let [passed, worst] = [0, 0];
  const was = p.peds.map(() => 0);
  for (let i = 0; i < 60 * 150; i++) {
    p.step(1 / 60, { x: 0, z: 14, vx: 0, vz: 0 });
    p.peds.forEach((q, k) => {
      if (!q.active) return void (was[k] = 0);
      worst = Math.max(worst, Math.abs(q.z));
      for (const o of props) {
        if (Math.hypot(q.x - o.x, q.z - o.z) < 0.22) hit.add(`${k}:${o.x}`);
        if (was[k] && Math.sign(was[k]! - o.x) !== Math.sign(q.x - o.x) && Math.abs(q.x - was[k]!) < 1) passed++;
      }
      was[k] = q.x;
    });
  }
  return { through: hit.size, passed, worst };
};
const posts: NavProp[] = [-30, -18, -5, 6, 19, 33].map((x, i) => ({ type: i % 2 ? 'bollard' : 'lamp', x, z: [0.5, -0.6, 0.55, -0.45, 0.1, 0.7][i]!, h: 0 }));

describe('people and the things on the pavement', () => {
  it('step round a post in their way and come back, not through it', () => {
    expect(walk(posts, []).through).toBeGreaterThan(7);
    const r = walk(posts);
    expect(r.passed).toBeGreaterThan(20);
    expect(r.through).toBeLessThan(2);
    // Not right out into the road for it.
    expect(r.worst).toBeLessThan(2.2);
  });
  it('know a board from a tree, and leave what has no size alone', () => {
    const [a, b] = thingBlocks([{ type: 'aboard', x: 0, z: 0, h: 1 }, { type: 'bollard', x: 5, z: 0, h: 0 }, { type: 'station', x: 9, z: 0, h: 0 }]);
    expect(a!.hx).toBeGreaterThan(b!.hx);
    expect(thingBlocks([{ type: 'station', x: 9, z: 0, h: 0 }])).toHaveLength(0);
  });
});
