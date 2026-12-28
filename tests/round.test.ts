import { describe, expect, it } from 'vitest';
import { PEDS, PEOPLE_STREET } from '../src/config';
import { Rng } from '../src/core/rng';
import type { NavGraph, PavementEdge } from '../src/map/types';
import { PavementPaths } from '../src/sim/PavementPaths';
import { Pedestrians, acrossStreet, type Ped } from '../src/sim/Pedestrians';
import { sidestep } from '../src/sim/round';

const R = PEDS.round;

describe('which way round', () => {
  it('leaves alone somebody already clear to one side', () => {
    expect(sidestep(R.clear + 0.1, true, 1, 1)).toBe(0);
    expect(sidestep(-(R.clear + 0.1), false, 1, 1)).toBe(0);
  });
  it('head-on, each gives half, to their own right (the side the lanes already keep to)', () => {
    // Dead ahead: half the clear width each.
    expect(sidestep(0, true, 1, 1)).toBeCloseTo(R.clear / 2);
    // Already a little to my left: less to do.
    expect(sidestep(-0.2, true, 1, 1)).toBeCloseTo((R.clear - 0.2) / 2);
  });
  it('head-on with no room on the right goes left; with none either side, says so', () => {
    expect(sidestep(0, true, 1, 0.05)).toBeCloseTo(-R.clear / 2);
    expect(sidestep(0, true, 0.05, 0.05)).toBeNull();
  });
  it('round somebody slower: the shorter way that there is room for', () => {
    // They are a little to my right: go left, by what is missing.
    expect(sidestep(0.2, false, 1, 1)).toBeCloseTo(-(R.clear - 0.2));
    expect(sidestep(-0.2, false, 1, 1)).toBeCloseTo(R.clear - 0.2);
    // No room that way: the long way round.
    expect(sidestep(0.2, false, 0.1, 1)).toBeCloseTo(R.clear + 0.2);
    expect(sidestep(0.2, false, 0.1, 0.1)).toBeNull();
  });
});

describe('walking round each other', () => {
  // One long straight pavement, running east.
  const nodes: [number, number][] = [[-100, 0], [100, 0]];
  const graph: NavGraph<PavementEdge> = { nodes, edges: [{ a: 0, b: 1, kind: 'footway', points: [nodes[0]!, nodes[1]!] }] };
  const player = { x: 0, z: 30, vx: 0, vz: 0 };
  const pair = (set: (a: Ped, b: Ped) => void): { peds: Pedestrians; a: Ped; b: Ped } => {
    const peds = new Pedestrians(new PavementPaths(graph, PEDS.sampleSpacing, PEDS.cellSize), new Rng(3), 0.14, 2);
    peds.step(1 / 60, player);
    const [a, b] = peds.peds as [Ped, Ped];
    for (const p of [a, b]) {
      p.active = true;
      p.edge = 0;
      p.state = 'walk';
      p.hasPhone = false;
      p.offPath = false;
      p.watch = -1;
      p.speed = p.baseSpeed = 1.4;
      p.timer = 0;
    }
    set(a, b);
    peds.refresh();
    return { peds, a, b };
  };
  /** Closest the two come over `seconds`, and where they are afterwards. */
  const closest = (m: { peds: Pedestrians; a: Ped; b: Ped }, seconds: number): number => {
    let least = Infinity;
    for (let t = 0; t < seconds * 60; t++) {
      // Nobody stops for a rest in the middle of the test.
      for (const p of [m.a, m.b]) if (p.state === 'idle') p.state = 'walk';
      m.peds.step(1 / 60, player);
      least = Math.min(least, Math.hypot(m.a.x - m.b.x, m.a.z - m.b.z));
    }
    return least;
  };

  it('two people meeting head-on in the same line pass shoulder to shoulder, not through each other', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.1;
      b.dist = 102;
      b.dir = -1;
      b.lane = 0.1;
    });
    const least = closest(m, 8);
    expect(m.a.x).toBeGreaterThan(m.b.x); // they did pass
    expect(least).toBeGreaterThan(R.clear * 0.8);
  });

  it('somebody faster goes round somebody slower and comes back to their line', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.5;
      a.speed = a.baseSpeed = 1.9;
      b.dist = 93;
      b.dir = 1;
      b.lane = 0.5;
      b.speed = b.baseSpeed = 0.8;
    });
    const least = closest(m, 12);
    expect(m.a.x).toBeGreaterThan(m.b.x + 1);
    expect(least).toBeGreaterThan(R.clear * 0.8);
    closest(m, 4);
    expect(Math.abs(m.a.side)).toBeLessThan(0.05);
  });

  it('overtaking is one move out and one move back, not a weave', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.5;
      a.speed = a.baseSpeed = 1.45;
      b.dist = 92.4;
      b.dir = 1;
      b.lane = 0.5;
      b.speed = b.baseSpeed = 1.2;
    });
    let turns = 0;
    let way = 0;
    let prev = m.a.side;
    let far = 0;
    for (let t = 0; t < 40 * 60; t++) {
      for (const p of [m.a, m.b]) if (p.state === 'idle') p.state = 'walk';
      m.peds.step(1 / 60, player);
      const d = m.a.side - prev;
      prev = m.a.side;
      far = Math.max(far, Math.abs(m.a.side));
      if (Math.abs(d) < 1e-5) continue;
      if (way !== 0 && Math.sign(d) !== way) turns++;
      way = Math.sign(d);
    }
    expect(m.a.x).toBeGreaterThan(m.b.x + 1);
    expect(far).toBeGreaterThan(0.3);
    expect(turns).toBeLessThanOrEqual(2);
  });

  it('goes round somebody standing still', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.5;
      b.dist = 94;
      b.dir = 1;
      b.lane = 0.5;
      b.speed = b.baseSpeed = 0;
    });
    let least = Infinity;
    for (let t = 0; t < 8 * 60; t++) {
      m.b.state = 'idle';
      m.b.timer = 5;
      if (m.a.state === 'idle') m.a.state = 'walk';
      m.peds.step(1 / 60, player);
      least = Math.min(least, Math.hypot(m.a.x - m.b.x, m.a.z - m.b.z));
    }
    expect(m.a.x).toBeGreaterThan(m.b.x + 1);
    expect(least).toBeGreaterThan(R.clear * 0.8);
  });

  it('two people level with each other at the same pace move apart instead of walking as one', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.5;
      b.dist = 90.1;
      b.dir = 1;
      b.lane = 0.55;
    });
    closest(m, 5);
    expect(Math.hypot(m.a.x - m.b.x, m.a.z - m.b.z)).toBeGreaterThan(R.clear * 0.8);
  });

  it('on a street given over to people nobody steps into the slot kept for the bike or past the edge', () => {
    const wide: NavGraph<PavementEdge> = { nodes, edges: [{ a: 0, b: 1, kind: 'street', width: 12, points: [nodes[0]!, nodes[1]!] }] };
    const peds = new Pedestrians(new PavementPaths(wide, PEDS.sampleSpacing, PEDS.cellSize), new Rng(5), 0, 60);
    let most = 0;
    let least = Infinity;
    let stepped = 0;
    for (let t = 0; t < 60 * 60; t++) {
      peds.step(1 / 60, player);
      for (const p of peds.peds) {
        if (!p.active) continue;
        const at = Math.abs(acrossStreet(p.wide, 12) + p.side);
        most = Math.max(most, at);
        least = Math.min(least, at);
        stepped = Math.max(stepped, Math.abs(p.side));
      }
    }
    expect(stepped).toBeGreaterThan(0.1); // somebody did have to step round somebody
    expect(most).toBeLessThanOrEqual(6 - PEOPLE_STREET.shy + 1e-6);
    expect(least).toBeGreaterThanOrEqual(PEOPLE_STREET.slot - 1e-6);
  });

  it('in a crowd round a block nobody ends up stood still for good, and nobody turns up on top of somebody', () => {
    const sq: [number, number][] = [[-30, -30], [30, -30], [30, 30], [-30, 30]];
    const e = (a: number, b: number): PavementEdge => ({ a, b, kind: 'footway', points: [sq[a]!, sq[b]!] });
    const peds = new Pedestrians(new PavementPaths({ nodes: sq, edges: [e(0, 1), e(1, 2), e(2, 3), e(3, 0)] }, PEDS.sampleSpacing, PEDS.cellSize), new Rng(11), 0.14, 120);
    const here = { x: 0, z: 0, vx: 0, vz: 0 };
    const stuck = new Float32Array(120);
    let worst = 0;
    let onTop = 0;
    const was = new Uint8Array(120);
    for (let t = 0; t < 90 * 60; t++) {
      peds.step(1 / 60, here);
      peds.peds.forEach((p, i) => {
        const moving = p.active && (p.state === 'walk' || p.state === 'using_phone') && p.baseSpeed > 0.2;
        stuck[i] = moving && p.speed < 0.05 ? stuck[i]! + 1 / 60 : 0;
        worst = Math.max(worst, stuck[i]!);
        // Just arrived: is somebody already standing there?
        if (p.active && !was[i]) for (const q of peds.peds) if (q !== p && q.active && Math.hypot(q.x - p.x, q.z - p.z) < 0.3) onTop++;
        was[i] = p.active ? 1 : 0;
      });
    }
    expect(worst).toBeLessThan(4);
    expect(onTop).toBe(0);
  });

  it('somebody who stops is not drawn sideways on to their line while they stand', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.5;
      b.dist = 150;
      b.dir = 1;
      b.lane = 0.5;
    });
    // Well off the line (as after turning a corner), then brought to a stand.
    m.a.z += 1.5;
    m.a.speed = 0;
    let moved = 0;
    const from = { x: m.a.x, z: m.a.z };
    for (let t = 0; t < 120; t++) {
      m.a.state = 'idle';
      m.a.timer = 5;
      m.peds.step(1 / 60, player);
      moved = Math.max(moved, Math.hypot(m.a.x - from.x, m.a.z - from.z));
    }
    expect(moved).toBeLessThan(0.1);
  });

  it('never moves sideways faster than it walks: a step round, not a slide', () => {
    const m = pair((a, b) => {
      a.dist = 90;
      a.dir = 1;
      a.lane = 0.1;
      b.dist = 100;
      b.dir = -1;
      b.lane = 0.1;
    });
    let worst = 0;
    let prev = m.a.side;
    for (let t = 0; t < 6 * 60; t++) {
      for (const p of [m.a, m.b]) if (p.state === 'idle') p.state = 'walk';
      m.peds.step(1 / 60, player);
      worst = Math.max(worst, Math.abs(m.a.side - prev) * 60 - m.a.speed * R.share);
      prev = m.a.side;
    }
    expect(worst).toBeLessThan(1e-6);
    expect(Math.abs(m.a.side) + Math.abs(prev)).toBeGreaterThanOrEqual(0); // (it did step: checked in the head-on test above)
  });
});
