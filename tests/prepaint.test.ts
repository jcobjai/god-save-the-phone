import { afterAll, describe, expect, it, vi } from 'vitest';
import { type PaintThread, prepaint } from '../src/slice/prepaint';
import * as T from '../src/slice/textures';

// A page whose canvases remember what was put on them.
const put: Uint8ClampedArray[] = [];
vi.stubGlobal('ImageData', class { constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {} });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => ({ putImageData: (d: { data: Uint8ClampedArray }) => void put.push(d.data) }) }) });
afterAll(() => vi.unstubAllGlobals());

describe('street surfaces painted beside the loading screen, not in it (GFX-MAP, step 53)', () => {
  it('lists what a builder asks for without painting any of it', () => {
    const before = put.length;
    const t0 = performance.now();
    const calls = T.listPaint(() => {
      T.tarmac(97);
      T.granite([226, 224, 220], 83, 0.75);
      T.ashlar([206, 200, 184], 43);
    });
    expect(calls).toEqual([
      { kind: 'tarmac', args: [97] },
      { kind: 'granite', args: [[226, 224, 220], 83, 0.75] },
      { kind: 'ashlar', args: [[206, 200, 184], 43] },
    ]);
    expect(put.length).toBe(before);
    expect(performance.now() - t0).toBeLessThan(50);
  });

  it('paints one to plain numbers, the same every time, as the other thread does', () => {
    const a = T.rawOf({ kind: 'metal', args: [101] });
    const b = T.rawOf({ kind: 'metal', args: [101] });
    expect(a.map).toHaveLength(a.w * a.h * 4);
    expect(a.normal).toHaveLength(a.w * a.h * 4);
    expect(a.rough).toHaveLength(a.w * a.h * 4);
    expect(a.metresW).toBeGreaterThan(0);
    expect(b.map).toEqual(a.map);
    // Nothing was put on a canvas for it.
    expect(put.length).toBe(0);
  });

  it('uses what was painted beforehand, once, and paints for itself what was not', () => {
    const raw = T.rawOf({ kind: 'metal', args: [101] });
    raw.map[0] = 7;
    raw.map[1] = 8;
    T.painted([[{ kind: 'metal', args: [101] }, raw]]);
    put.length = 0;
    const s = T.metal(101);
    expect(put).toHaveLength(3);
    expect([put[0]![0], put[0]![1]]).toEqual([7, 8]);
    expect(s.map.repeat.x).toBeCloseTo(1 / raw.metresW, 6);
    // Another seed was never prepared: painted here and now.
    put.length = 0;
    T.metal(102);
    expect(put).toHaveLength(3);
    // The prepared one is let go once used (a big one is 48 MB): asked for again, it is painted afresh.
    put.length = 0;
    T.metal(101);
    expect([put[0]![0], put[0]![1]]).not.toEqual([7, 8]);
  });
});

describe('the threads that paint (GFX-MAP, step 53)', () => {
  const calls: T.PaintCall[] = [{ kind: 'metal', args: [201] }, { kind: 'metal', args: [202] }, { kind: 'metal', args: [203] }];
  /** A thread that answers on the next turn of the loop; `fails` on its nth job. */
  const thread = (log: number[], failAt = -1): PaintThread => {
    let n = 0;
    const t: PaintThread = {
      onmessage: null,
      onerror: null,
      terminate: () => void log.push(-1),
      postMessage: (m) => {
        const mine = n++;
        setTimeout(() => {
          if (mine === failAt) return t.onerror?.(new Error('gone'));
          log.push(m.id);
          const raw = T.rawOf(m.call);
          raw.map[0] = 100 + m.id;
          t.onmessage?.({ data: { id: m.id, raw } });
        }, 0);
      },
    };
    return t;
  };

  it('shares the calls out, each thread taking the next, and keeps every answer for the painters', async () => {
    const log: number[] = [];
    await prepaint(calls, 2, () => thread(log));
    expect(log.filter((n) => n >= 0).sort()).toEqual([0, 1, 2]);
    // Both threads were let go.
    expect(log.filter((n) => n < 0)).toHaveLength(2);
    for (const [i, seed] of [201, 202, 203].entries()) {
      put.length = 0;
      T.metal(seed);
      expect(put[0]![0]).toBe(100 + i);
    }
  });

  it('comes back without any thread at all, and when the only one dies: the painters then paint for themselves', async () => {
    await prepaint(calls, 2, null);
    await prepaint(calls, 2, () => null);
    await prepaint(calls, 1, () => thread([], 0));
    put.length = 0;
    T.metal(201);
    expect(put).toHaveLength(3);
    expect(put[0]![0]).not.toBe(100);
  });
});
