import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { joinExtracts } from '../scripts/lib/extracts';
import { ReachGrid } from '../src/map/reach';
import { STAGES } from '../src/map/stage';
import type { CollisionData, NavData } from '../src/map/types';
import { closedAt } from '../src/sim/closed';
import { tubeDoors } from '../src/sim/tube';

/** D-034: Soho and Seven Dials were two maps with a loading card between them. */
const [A, B] = [STAGES.soho, STAGES.dials];
const nav = JSON.parse(readFileSync(`public/${A.mapDir}/nav.json`, 'utf8')) as NavData;
const col = JSON.parse(readFileSync(`public/${A.mapDir}/collision.json`, 'utf8')) as CollisionData;

describe('one map', () => {
  it('is the same whichever district a programme comes from', () => {
    expect(B.mapDir).toBe(A.mapDir);
    expect(B.bbox).toEqual(A.bbox);
  });
  it('takes what is in both extracts once, as the first has it', () => {
    const [a, b] = [[{ type: 'way', id: 1, of: 'a' }, { type: 'node', id: 1, of: 'a' }], [{ type: 'way', id: 1, of: 'b' }, { type: 'way', id: 2, of: 'b' }]];
    expect(joinExtracts([a, b]).map((e) => `${e.type}${e.id}${e.of}`)).toEqual(['way1a', 'node1a', 'way2b']);
  });
  it('can be ridden from Oxford Circus to the piazza, without a closure on the way', () => {
    // (The grid is flooded from Soho Square, so what it has can be ridden to from there.)
    const grid = new ReachGrid(nav, col, 0.25);
    for (const s of [A, B]) for (const n of s.spawns) {
      const p = nav.spawns.find((q) => q.name === n)!;
      expect(grid.has(p.x, p.z), n).toBe(true);
    }
  });
  it('has the Deep Line go round its three stops', () => {
    const doors = tubeDoors(nav);
    expect(doors).toHaveLength(3);
    let at = 0;
    const seen = new Set<number>();
    while (!seen.has(at)) at = (seen.add(at), doors[at]!.other);
    expect(seen.size).toBe(3);
    for (let i = 0; i < 3; i++) for (let j = 0; j < i; j++) expect(Math.hypot(doors[i]!.x - doors[j]!.x, doors[i]!.z - doors[j]!.z)).toBeGreaterThan(150);
  });
  it('is shut for reasons that belong to that end of it', () => {
    expect(closedAt('north', -300).join()).toMatch(/Fitzrovia/);
    expect(closedAt('north', 700).join()).toMatch(/Bloomsbury/);
    for (const s of ['north', 'south', 'east', 'west'] as const) for (const x of [-300, 700]) expect(closedAt(s, x).join()).not.toMatch(/Covent Garden is full|Soho is through there/);
  });
});
