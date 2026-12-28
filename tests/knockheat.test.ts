import { describe, expect, it } from 'vitest';
import { WANTED } from '../src/config';
import type { Gameplay } from '../src/sim/Gameplay';
import { DT, makeGame } from './harness';

/** Crimes arrive mid-tick, the way the pedestrians and the snatch would bring them. */
function rig(g: Gameplay): { hits: number; snatches: number } {
  const queue = { hits: 0, snatches: 0 };
  const step = g.peds.step.bind(g.peds);
  g.peds.step = (dt, p): void => {
    step(dt, p);
    for (; queue.hits > 0; queue.hits--) g.peds.hits.push({ index: 0, x: 0, z: 0 });
    for (; queue.snatches > 0; queue.snatches--) g.emit({ type: 'snatch', x: 0, z: 0, gain: 0, combo: 1, witnesses: 1, tier: 'standard' });
  };
  return queue;
}

/** `n` crimes, one every `gap` seconds, then settle for one more tick. */
function crimes(kind: 'hits' | 'snatches', n: number, gap: number): Gameplay {
  const { g } = makeGame();
  const q = rig(g);
  const every = Math.round(gap / DT);
  for (let i = 0; i < n * every; i++) {
    if (i % every === 0) q[kind]++;
    g.step(DT, false);
  }
  return g;
}

describe('a knockdown counts like a snatch', () => {
  it('one hit raises heat by exactly what one witnessed snatch would, at no stars', () => {
    const a = crimes('hits', 1, 1);
    const b = crimes('snatches', 1, 1);
    expect(a.wanted.stars).toBe(0);
    expect(a.wanted.heat).toBeGreaterThan(0);
    expect(a.wanted.heat).toBe(b.wanted.heat);
  });

  it('five hits over five seconds are five snatches', () => {
    const a = crimes('hits', 5, 1);
    const b = crimes('snatches', 5, 1);
    expect(a.wanted.heat).toBe(b.wanted.heat);
    expect(a.wanted.stars).toBe(b.wanted.stars);
  });

  it('six hits in one tick count as three, and still all happen', () => {
    const a = makeGame().g;
    rig(a).hits = 6;
    a.step(DT, false);
    expect(a.events.filter((e) => e.type === 'ped_hit')).toHaveLength(6); // speed, combo and commentary are untouched
    const b = makeGame().g;
    rig(b).snatches = 3;
    b.step(DT, false);
    expect(a.wanted.heat).toBe(b.wanted.heat);
  });

  it('the cap is per rolling second: a hit a second later counts again', () => {
    const play = (kind: 'hits' | 'snatches', first: number) => {
      const { g } = makeGame();
      const q = rig(g);
      q[kind] = first;
      g.step(DT, false);
      for (let i = 0; i < 70; i++) g.step(DT, false);
      q[kind] = 1;
      g.step(DT, false);
      return g.wanted.heat;
    };
    expect(play('hits', 6)).toBe(play('snatches', 3));
    expect(WANTED.knockdownsPerSecond).toBe(3);
  });

  it('the window rolls: three hits at 0.5 s then three at 1.2 s, the second three count for nothing', () => {
    const at = (times: number[]): number => {
      const { g } = makeGame();
      const q = rig(g);
      for (let i = 0; i < 120; i++) {
        if (times.includes(i)) q.hits = 3;
        g.step(DT, false);
      }
      return g.wanted.heat;
    };
    const first = at([30]);
    expect(at([30, 72])).toBe(first); // 1.2 s is a new second on the clock but only 0.7 s after the first three, so nothing is added
    expect(at([30, 91])).toBeGreaterThan(first); // a full second later it counts again
  });

  it('in the golden hour, eight knockdowns end it like eight snatches, with no reference number', () => {
    const run = (kind: 'hits' | 'snatches') => {
      const { g } = makeGame();
      g.wanted.golden = true;
      const q = rig(g);
      let over = -1;
      let refs = 0;
      for (let i = 0; i < 90 / DT; i++) {
        if (i % 60 === 0 && i < 8 * 60) q[kind]++;
        g.step(DT, false);
        refs += g.events.filter((e) => e.type === 'reference').length;
        if (over < 0 && g.events.some((e) => e.type === 'golden_over')) over = i;
      }
      return { over, refs, golden: g.wanted.golden, count: g.goldenSnatches };
    };
    const k = run('hits');
    const s = run('snatches');
    expect(k.count).toBe(8);
    expect(k.over).toBeGreaterThan(0);
    expect(k.over).toBe(s.over);
    expect(k.golden).toBe(s.golden);
    expect(k.refs).toBe(0);
    expect(s.refs).toBeGreaterThan(0);
  });
});
