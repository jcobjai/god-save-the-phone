import { describe, expect, it } from 'vitest';
import { across, cutsOf, sheetOf, standsIn, Waiting } from '../src/slice/oldWalls';

/** Old walls that run across fronts, taken away only once every one of them is rebuilt (GFX-MAP, step 236). */
describe('an old wall that could not go yet', () => {
  it('asks again only where something has changed, and whatever is new to the list (step 636: six milliseconds a cell)', () => {
    const w = new Waiting();
    for (const t of [1, 2, 3]) w.add(t, 9);
    const asked: number[] = [];
    const ask = (near: (t: number) => boolean, yes: (t: number) => boolean = () => false): number[] => {
      asked.length = 0;
      w.again(() => true, (t) => (asked.push(t), yes(t)), near);
      return [...new Set(asked)].sort();
    };
    expect(ask(() => false)).toEqual([1, 2, 3]);
    expect(ask(() => false)).toEqual([]);
    expect(ask((t) => t === 2)).toEqual([2]);
    w.add(3, 10);
    expect(ask(() => false)).toEqual([3]);
    expect(ask((t) => t === 1, () => true)).toEqual([1]);
    expect(w.size).toBe(2);
  });
  it('is asked about again, for the front that wanted it gone', () => {
    const w = new Waiting();
    w.add(7, 100);
    const asked: number[][] = [];
    w.again(() => true, (t, f) => (asked.push([t, f]), false));
    expect(asked).toEqual([[7, 100]]);
    // Still not: it goes on waiting.
    w.again(() => true, (t, f) => (asked.push([t, f]), true));
    expect(asked).toHaveLength(2);
    // Gone: it is not asked about any more.
    w.again(() => true, (t, f) => (asked.push([t, f]), true));
    expect(asked).toHaveLength(2);
  });
  it('is forgotten for a front that is no longer there, and kept for another that is', () => {
    const w = new Waiting();
    w.add(7, 100);
    w.add(7, 200);
    const asked: number[] = [];
    w.again((f) => f === 200, (_, f) => (asked.push(f), false));
    expect(asked).toEqual([200]);
    w.again(() => true, (_, f) => (asked.push(f), false));
    expect(asked).toEqual([200, 200]);
  });
  it('is asked about once for each front until one takes it', () => {
    const w = new Waiting();
    w.add(7, 100);
    w.add(7, 100);
    w.add(7, 200);
    let n = 0;
    w.again(() => true, () => (n++, true));
    expect(n).toBe(1);
    expect(w.size).toBe(0);
  });
  it('is out of the way when it goes by itself', () => {
    const w = new Waiting();
    w.add(7, 100);
    w.gone(7);
    expect(w.size).toBe(0);
  });
});

describe('an old wall longer than the front it stands in', () => {
  const P = (x: number, y: number, z: number) => ({ x, y, z });
  it('is found by its edges, though its corners and its middle are outside', () => {
    const slab = (p: { x: number }): boolean => p.x > 0 && p.x < 5;
    expect(across([P(-9, 0, 0), P(14, 0, 0), P(14, 3, 0)], slab)).toBe(true);
    expect(across([P(6, 0, 0), P(29, 0, 0), P(29, 3, 0)], slab)).toBe(false);
  });
  it('is not looked into where it is short: its corners say enough', () => {
    let n = 0;
    expect(across([P(0, 0, 0), P(2, 0, 0), P(2, 2, 0)], () => (n++, true))).toBe(false);
    expect(n).toBe(0);
  });
});

// Step 359: a wall is two triangles, and one went while the other stayed: a hole into the house along its diagonal.
describe('the two halves of a wall', () => {
  const at = (x: number, y: number) => ({ x, y, z: 0 });
  const [a, b, c, d] = [at(0, 0), at(5, 0), at(5, 4), at(0, 4)];
  it('are known for one sheet, its corners in turn, the way round of the first', () => {
    expect(sheetOf([a, b, c], [a, c, d])).toEqual([b, c, d, a]);
    expect(sheetOf([a, c, d], [a, b, c])).toEqual([d, a, b, c]);
  });
  it('but not two that meet at an edge, or a corner, or lie flat, or at an angle', () => {
    const e = at(10, 0);
    // The next sheet along: they share an upright.
    expect(sheetOf([a, b, c], [b, e, c])).toBeNull();
    expect(sheetOf([a, b, c], [c, at(9, 4), at(9, 9)])).toBeNull();
    const flat = (p: { x: number; y: number }) => ({ x: p.x, y: 4, z: p.y });
    expect(sheetOf([flat(a), flat(b), flat(c)], [flat(a), flat(c), flat(d)])).toBeNull();
    expect(sheetOf([a, b, c], [a, c, { x: 0, y: 4, z: 3 }])).toBeNull();
  });
});

// Step 359: a long old wall with a new front before part of it only: neither to be hidden whole nor to stand whole.
describe('where an old wall is cut', () => {
  it('is at the ends of the fronts that stand in for part of it', () => {
    expect(cutsOf(17.8, [[-0.4, 3.6], [3.6, 10.7]])).toEqual([10.7]);
    expect(cutsOf(20, [[5, 12]])).toEqual([5, 12]);
    // Half a metre too long, and the whole of it stood in one plane with the two shops before it.
    expect(cutsOf(16.5, [[0, 7.9], [7.9, 15.9]])).toEqual([15.9]);
    expect(cutsOf(20, [[0, 6], [13, 20.3]])).toEqual([6, 13]);
  });
  it('is nowhere if they have it all, or as good as all, or next to nothing of it', () => {
    expect(cutsOf(10, [[0, 4], [4.2, 10]])).toEqual([]);
    expect(cutsOf(10, [[0.2, 9.8]])).toEqual([]);
    expect(cutsOf(10, [[3, 4]])).toEqual([]);
    expect(cutsOf(10, [])).toEqual([]);
  });
});

// Step 359: the back of another shop is no stand-in for a wall: its room was seen, painted purple, from the alley behind.
describe('a new front for an old wall', () => {
  it('has to look the way the wall does, more or less', () => {
    expect(standsIn(1, 12, false)).toBe(true);
    expect(standsIn(0.7, 12, false)).toBe(true);
    expect(standsIn(-1, 5, true)).toBe(false);
    expect(standsIn(-1, 2, true)).toBe(false);
  });
  it('or have it for its own side, which is short', () => {
    expect(standsIn(0.05, 2.5, true)).toBe(true);
    expect(standsIn(0.05, 4.9, true)).toBe(false);
    // At an end that joins the next house it makes none.
    expect(standsIn(0.05, 2.5, false)).toBe(false);
    // What is no wall may go with any.
    expect(standsIn(-1, 0, false)).toBe(true);
  });
});
