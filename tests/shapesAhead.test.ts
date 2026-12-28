import { describe, expect, it } from 'vitest';
import { type Thread, share } from '../src/core/share';
import { Person, type ShapeJob, type ShapeDone, crowdShapes, shapes } from '../src/people/People';
import { bagShapes } from '../src/people/bags';
import { makeShape } from '../src/people/shapeJob';
import { riderShapes } from '../src/people/rider';
import { pedOutfit } from '../src/render/wardrobe';

/** A thread that makes shapes as the real one does, a turn of the loop later. */
const maker = (seen: number[]): Thread<ShapeJob, ShapeDone> => {
  const t: Thread<ShapeJob, ShapeDone> = {
    onmessage: null,
    onerror: null,
    terminate: () => undefined,
    postMessage: (m) => void setTimeout(() => {
      seen.push(m.id);
      t.onmessage?.({ data: makeShape(m).done });
    }, 0),
  };
  return t;
};

describe('work shared among threads while loading (GFX-MAP, step 54)', () => {
  it('gives every job out once and hands every answer back, however many threads there are', async () => {
    const got: number[] = [];
    let alive = 0;
    const spawn = (): Thread<{ id: number }, { id: number }> => {
      alive++;
      const t: Thread<{ id: number }, { id: number }> = { onmessage: null, onerror: null, terminate: () => void alive--, postMessage: (m) => void setTimeout(() => t.onmessage?.({ data: { id: m.id } }), 0) };
      return t;
    };
    await share(7, 3, spawn, (id) => ({ id }), (d) => void got.push(d.id));
    expect(got.sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(alive).toBe(0);
  });
});

describe('people\'s shapes are made beside the loading screen (GFX-MAP, step 54)', () => {
  it('lists the crowd\'s shapes, the rider\'s at the finest, and the bags', () => {
    expect(crowdShapes().every(([, level]) => level === 2)).toBe(true);
    expect(crowdShapes().length).toBeGreaterThan(50);
    expect(riderShapes().some(([, level]) => level === 0)).toBe(true);
    expect(bagShapes()).toHaveLength(4);
  });

  it('what came from the other thread is what this one would have made, and is used without making it again', async () => {
    const list = riderShapes().filter(([key]) => key === 'eyes' || key.startsWith('shoe'));
    expect(list.length).toBeGreaterThan(1);
    const seen: number[] = [];
    await shapes.prepare(list, 2, () => maker(seen));
    expect(seen).toHaveLength(list.length);
    for (const [key, level, recipe] of list) {
      expect(shapes.has(key, level)).toBe(true);
      const here = makeShape({ id: 0, recipe, coarse: [1, 2.1, 3.6][level]! }).done;
      expect(shapes.get(key, level, recipe).attributes.position!.array).toEqual(here.attributes.find((a) => a.name === 'position')!.array);
    }
    // Asked for again: nothing is sent.
    await shapes.prepare(list, 2, () => maker(seen));
    expect(seen).toHaveLength(list.length);
  });

  it('does without threads: whoever needs a shape makes it, as before', async () => {
    await shapes.prepare(crowdShapes(), 2, () => null);
    expect(new Person(pedOutfit(404), 0.34).detailLevel).toBe(2);
  });
});
