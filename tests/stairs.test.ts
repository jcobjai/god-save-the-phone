import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BIKE, PEDS, STAIRS } from '../src/config';
import { STAGE } from '../src/map/stage';
import { Rng } from '../src/core/rng';
import { ReachGrid } from '../src/map/reach';
import type { CollisionData } from '../src/map/types';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians } from '../src/sim/Pedestrians';
import { solidSurface } from '../src/sim/impacts';
import { placeStashes } from '../src/sim/stash';
import { inBlock, roundBlock, stairBlocks, withoutStairs } from '../src/sim/stairs';
import { tubeDoors } from '../src/sim/tube';
import { DT, NAV } from './harness';

const BLOCKS = stairBlocks(NAV);
const one = (h: number) => stairBlocks({ props: [{ type: 'station', x: 10, z: 20, h }] })[0]!;

describe('the stair heads are solid (GFX-MAP)', () => {
  it('there is a block for every way down, over the well and its railings, and not over the pavement in front of it', () => {
    const stations = NAV.props.filter((p) => p.type === 'station');
    expect(BLOCKS.length).toBe(stations.length);
    expect(BLOCKS.length).toBeGreaterThan(0);
    for (const p of stations) expect(BLOCKS.some((b) => inBlock(b, p.x, p.z)), 'the top of the steps is left free').toBe(false);
  });

  it('the block lies where the model does: down the steps from the prop, turned with it', () => {
    // Heading 0: the steps run towards +Z (as `FineProps` places the model).
    const a = one(0);
    expect(inBlock(a, 10, 20 + 2)).toBe(true);
    expect(inBlock(a, 10, 20 - 2)).toBe(false);
    expect(inBlock(a, 10 + STAIRS.half - 0.05, 22)).toBe(true);
    expect(inBlock(a, 10 + STAIRS.half + 0.05, 22)).toBe(false);
    expect(inBlock(a, 10 + STAIRS.half + 0.05, 22, 0.1)).toBe(true);
    // A quarter turn: local +Z is world -X.
    const b = one(Math.PI / 2);
    expect(inBlock(b, 10 - 2, 20)).toBe(true);
    expect(inBlock(b, 10 + 2, 20)).toBe(false);
    expect(inBlock(b, 10, 22)).toBe(false);
  });

  it('somebody walking at it steps round the nearer side; somebody clear of it does not', () => {
    const b = one(0);
    const clear = STAIRS.half + STAIRS.clear;
    // Walking east (+X) at the long side, a little south of the middle: round the south end is nearer.
    const mid = (STAIRS.z0 + STAIRS.z1) / 2;
    const half = (STAIRS.z1 - STAIRS.z0) / 2;
    const step = roundBlock(b, 10 - 3, 20 + mid + 0.3, 1, 0);
    // East-bound, right is south (+Z).
    expect(step).toBeCloseTo(half + STAIRS.clear - 0.3, 5);
    // Walking south down its length, a little to the west of its middle: the west side is nearer.
    const s2 = roundBlock(b, 10 - 0.2, 20 - 2, 0, 1)!;
    expect(Math.abs(s2)).toBeCloseTo(clear - 0.2, 5);
    // Facing south, right is west: the block is to the left, so the step is to the right.
    expect(s2).toBeGreaterThan(0);
    // Alongside and clear: nothing to do, but it is still there (0, not null).
    expect(roundBlock(b, 10 - clear - 0.1, 20 + mid, 0, 1)).toBe(0);
    // Far off, behind, or well to one side: nothing.
    expect(roundBlock(b, 10, 20 - STAIRS.ahead - 3, 0, 1)).toBeNull();
    expect(roundBlock(b, 10, 20 + STAIRS.z1 + 1, 0, 1)).toBeNull();
    expect(roundBlock(b, 10 - 6, 20 - 2, 0, 1)).toBeNull();
  });

  it('nothing the game sends the bike to is inside one', () => {
    const reach = BIKE.capsuleRadius + 0.1;
    const paths = new PavementPaths(NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize);
    const spots = [...tubeDoors(NAV).map((d) => ({ name: d.id, x: d.x, z: d.z })), ...NAV.spawns.map((s, i) => ({ name: `spawn ${i}`, x: s.x, z: s.z })), ...NAV.venues.map((v) => ({ name: v.name, x: v.x, z: v.z }))];
    for (const s of spots) for (const b of BLOCKS) expect(inBlock(b, s.x, s.z, reach), s.name).toBe(false);
    // A locker is at the top of the steps: within arm's reach of the block, but not in it.
    for (const s of placeStashes(NAV, paths)) for (const b of BLOCKS) expect(inBlock(b, s.x, s.z), s.name).toBe(false);
  });

  it('the radar knows: the bike cannot be in the well', () => {
    const grid = new ReachGrid(NAV, JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData);
    for (const b of BLOCKS) expect(grid.has(b.x, b.z)).toBe(false);
  });

  it('a knock against one sounds like railings, not a shop window', () => {
    expect(solidSurface('station')).toBe('barrier');
  });

  it('nobody is sent down the flight the map draws as a footway', () => {
    const g = withoutStairs(NAV.pavements, BLOCKS);
    expect(g.nodes).toBe(NAV.pavements.nodes);
    expect(g.edges.length).toBeLessThan(NAV.pavements.edges.length);
    expect(g.edges.length).toBeGreaterThan(NAV.pavements.edges.length - BLOCKS.length * 2);
    // A made-up one: a through path that clips a corner stays; a stub down the steps goes.
    const b = stairBlocks({ props: [{ type: 'station', x: 0, z: 0, h: 0 }] });
    const e = (a: number, c: number, points: [number, number][]) => ({ a, b: c, points });
    const made = withoutStairs({ nodes: [[-5, 0], [0, 0], [5, 0], [0, 3]], edges: [e(0, 1, [[-5, 0], [0, 0]]), e(1, 2, [[0, 0], [5, 0]]), e(1, 3, [[0, 0], [0, 3]]), e(0, 2, [[-5, 0], [-5, 1], [5, 1], [5, 0]])] }, b);
    expect(made.edges.map((x) => `${x.a}-${x.b}`)).toEqual(['0-1', '1-2', '0-2']);
  });

  it('people walk round them', () => {
    const inside = (on: boolean): number => {
      const peds = new Pedestrians(new PavementPaths(on ? withoutStairs(NAV.pavements, BLOCKS) : NAV.pavements, PEDS.sampleSpacing, PEDS.cellSize), new Rng(7), NAV.kerbHeight, 360, () => true, new Rng(8));
      if (on) peds.stairs = BLOCKS;
      // Stand by the stairs at Oxford Circus, so that the crowd is there.
      const at = { x: BLOCKS[0]!.x + 8, z: BLOCKS[0]!.z, vx: 0, vz: 0 };
      let n = 0;
      for (let k = 0; k < 60 * 60; k++) {
        peds.step(DT, at);
        if (k < 600) continue;
        for (const p of peds.peds) if (p.active && p.state === 'walk' && BLOCKS.some((b) => inBlock(b, p.x, p.z, -0.15))) n++;
      }
      return n;
    };
    const before = inside(false);
    const after = inside(true);
    expect(before).toBeGreaterThan(200);
    expect(after).toBeLessThan(before * 0.1);
  });
});
