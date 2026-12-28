import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ITEMS } from '../src/config';
import { Rng } from '../src/core/rng';
import { ReachGrid } from '../src/map/reach';
import { STAGE } from '../src/map/stage';
import type { CollisionData } from '../src/map/types';
import { ITEM_KINDS, Items, type ItemSpot, another, planLine, screened } from '../src/sim/items';
import { DT, NAV, makeGame } from './harness';

const spot = (x: number, z: number, kind: ItemSpot['kind'] = 'banana'): ItemSpot => ({ x, z, kind, wait: 0 });

describe('where things lie', () => {
  const { spots } = makeGame().g.items;
  it('in the road, well apart, away from the battery packs, and enough of them', () => {
    const { pickups } = makeGame().g;
    expect(spots.length).toBeGreaterThan(40);
    for (const [i, a] of spots.entries()) {
      for (const b of spots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(ITEMS.spots.spacing - 2 * ITEMS.spots.beside - 0.01);
      for (const p of pickups) expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(ITEMS.spots.clear - ITEMS.spots.beside);
    }
  });
  it('where a bike can go', () => {
    const grid = new ReachGrid(NAV, JSON.parse(readFileSync(`public/${STAGE.mapDir}/collision.json`, 'utf8')) as CollisionData);
    for (const s of spots) expect([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) => grid.has(s.x + dx!, s.z + dz!)), `${s.x}, ${s.z}`).toBe(true);
  });
  it('close enough together that there is always another (FB-1225-3)', () => {
    expect(spots.length).toBeGreaterThan(170);
  });
  it('every kind of them, and the same every time', () => {
    expect(new Set(spots.map((s) => s.kind))).toEqual(new Set(ITEM_KINDS));
    expect(makeGame().g.items.spots).toEqual(spots);
  });
});

describe('two at most', () => {
  it('the third stays where it is, and is mentioned once', () => {
    const it3 = new Items([spot(0, 0, 'banana'), spot(50, 0, 'feed'), spot(100, 0, 'stand')], new Rng(1));
    expect(it3.find(DT, 0, 0, true)).toBe('banana');
    expect(it3.find(DT, 50, 0, true)).toBe('feed');
    expect(it3.find(DT, 100, 0, true)).toBe('full');
    expect(it3.find(DT, 100, 0, true)).toBeNull();
    expect(it3.held).toEqual(['banana', 'feed']);
    // Nor again at the next place, nor on coming back, until something has been used (they lie close together).
    for (const x of [30, 100, 60, 100]) expect(it3.find(DT, x, 0, true)).toBeNull();
    it3.held.shift();
    expect(it3.find(DT, 100, 0, true)).toBe('stand');
    expect(it3.find(DT, 30, 0, true)).toBeNull();
    it3.spots[0]!.wait = 0;
    expect(it3.find(DT, 0, 0, true)).toBe('full');
  });
  it('another lies there after a while, and not the same again', () => {
    const items = new Items([spot(0, 0)], new Rng(1));
    items.find(DT, 0, 0, true);
    for (let t = 0; t < ITEMS.spots.again - 1; t += DT) expect(items.find(DT, 0, 0, true)).toBeNull();
    let got: unknown = null;
    for (let t = 0; t < 2 && !got; t += DT) got = items.find(DT, 0, 0, true);
    expect(got).not.toBe('banana');
    expect(got).toBeTruthy();
    const rng = new Rng(3);
    for (let i = 0; i < 200; i++) expect(another(rng, 'hands')).not.toBe('hands');
  });
  it('nothing is picked up from the air, or from the floor', () => {
    expect(new Items([spot(0, 0)], new Rng(1)).find(DT, 0, 0, false)).toBeNull();
  });
});

describe('a queue', () => {
  it('runs back from the sign behind the rider, one behind another', () => {
    const line = planLine(10, 20, 0, () => true);
    expect(line.places).toHaveLength(ITEMS.queue.places);
    line.places.forEach((p, i) => {
      expect(p.x).toBeCloseTo(10);
      expect(p.z).toBeCloseTo(20 + ITEMS.queue.first + i * ITEMS.queue.gap);
    });
  });
  it('against a wall, it goes where there is room', () => {
    // Solid from z = 22 on.
    const line = planLine(10, 20, 0, (_ax, _az, _bx, bz) => bz < 22);
    expect(line.places).toHaveLength(ITEMS.queue.places);
    for (const p of line.places) expect(p.z).toBeLessThan(22);
    // Walled in: no places, and no harm done.
    expect(planLine(10, 20, 0, () => false).places).toHaveLength(0);
  });
});

describe('birds', () => {
  const f = { x: 0, z: 0, left: 5 };
  it('hide what is behind them, and nothing else', () => {
    expect(screened(f, -20, 0, 20, 1)).toBe(true);
    expect(screened(f, -20, 8, 20, 8)).toBe(false);
    expect(screened(f, 10, 0, 20, 0)).toBe(false);
    expect(screened(f, 1, 0, 20, 0)).toBe(true);
  });
});

describe('the Patrol gets wise', () => {
  it('to signs and anthems, a little sooner each time, until the chase is over', () => {
    const items = new Items([], new Rng(1));
    const line = (): ReturnType<typeof planLine> => planLine(0, 0, 0, () => true);
    items.stand();
    expect(items.patrolStill).toBe(ITEMS.stand.lasts);
    items.queue(line());
    expect(items.patrolLine).toBeCloseTo(ITEMS.queue.lasts * ITEMS.wise);
    expect(items.line!.left).toBe(ITEMS.queue.lasts);
    items.stand();
    expect(items.patrolStill).toBeCloseTo(ITEMS.stand.lasts * ITEMS.wise ** 2);
    expect(items.still).toBe(ITEMS.stand.lasts);
    items.tick(DT, 0);
    items.stand();
    expect(items.patrolStill).toBe(ITEMS.stand.lasts);
  });
});
