import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bind, foretold, foretoldInParts, modeOf, opened, unbind } from '../src/core/foretold';
import { atOnce } from '../src/core/breathe';
import { read, write } from '../src/core/written';

const again = <T>(v: T): T => read<T>(write(v));

describe('LOAD: what is worked out beforehand comes back as it was', () => {
  it('plain things, with what JSON has no word for', () => {
    const v = { a: 1, b: [1.1, -0, NaN, Infinity, -Infinity, null, undefined, true, 'x'], c: undefined, d: { e: 0.1 + 0.2 } };
    const w = again(v);
    expect(w).toStrictEqual(v);
    expect(Object.is(w.b[1], -0)).toBe(true);
    expect(Object.keys(w)).toEqual(['a', 'b', 'c', 'd']);
    expect(again([1, 'two', [3]])).toEqual([1, 'two', [3]]);
    expect(again(7)).toBe(7);
  });

  it('maps, sets, typed arrays and vectors', () => {
    const v = { m: new Map<unknown, unknown>([['a', [1]], [2, new Set([3, 'q'])]]), t: [new Uint8Array([1, 2, 3]), new Float32Array([0.5]), new Uint16Array([9])], p: new THREE.Vector3(1, -0, 3), f: new THREE.Matrix4().makeRotationY(1), q: new THREE.Vector2(4, 5) };
    const w = again(v);
    expect(w).toStrictEqual(v);
    expect(w.p.isVector3 && w.f instanceof THREE.Matrix4).toBe(true);
    // Its own room, and no more of it than it needs.
    expect(w.t[0]!.buffer.byteLength).toBe(3);
  });

  it('one thing in two places is one thing, and rings close', () => {
    const [p, q]: { on?: unknown; list: unknown[] }[] = [{ list: [] }, { list: [] }] as const as never;
    p!.on = q;
    q!.on = p;
    p!.list = q!.list;
    const m = new Map<unknown, unknown>([['p', p]]);
    q!.list.push(m);
    const w = again({ p: p!, q: q!, m });
    expect(w.p.on).toBe(w.q);
    expect(w.q.on).toBe(w.p);
    expect(w.p.list).toBe(w.q.list);
    expect(w.p.list[0]).toBe(w.m);
    expect(w.m.get('p')).toBe(w.p);
  });

  it('a very long chain does not run out of stack', () => {
    type Link = { next: Link | null; all: Link[] };
    const all: Link[] = [];
    for (let i = 0; i < 20000; i++) all.push({ next: null, all });
    for (let i = 1; i < all.length; i++) all[i - 1]!.next = all[i]!;
    const w = again(all);
    expect(w[0]!.next).toBe(w[1]);
    expect(w[19999]!.all).toBe(w);
  });

  it('leaves out what it is told to, and refuses what would not come back', () => {
    expect(read(write([{ a: 1, frame: () => 1 }], new Set(['frame'])))).toStrictEqual([{ a: 1, frame: undefined }]);
    expect(() => write({ a: { b: [() => 1] } })).toThrow('it.a.b[0]: a function');
    expect(() => write({ a: new (class Own {})() })).toThrow('it.a: a Own');
    expect(() => write({ a: new THREE.Mesh() })).toThrow('a Mesh');
  });

  it('many go in one file', () => {
    const file = bind({ one: write({ a: new Float64Array([1, 2]), n: 'é' }), two: write([1]) });
    const pages = unbind(file);
    expect(read(opened(pages.get('one')!))).toStrictEqual({ a: new Float64Array([1, 2]), n: 'é' });
    expect(read(opened(pages.get('two')!))).toEqual([1]);
  });

  it('with no file, all is worked out', () => {
    expect(foretold('any', () => 5)).toBe(5);
    expect(atOnce(foretoldInParts('any', function* () { yield; return 6; }))).toBe(6);
  });

  it('is used only for the game as it is released', () => {
    expect(modeOf('')).toBe('use');
    expect(modeOf('?less')).toBe('use');
    expect(modeOf('?gfx=0')).toBe('no');
    expect(modeOf('?nosides')).toBe('no');
    expect(modeOf('?foretold=record')).toBe('record');
    expect(modeOf('?foretold=record&stage=x')).toBe('no');
  });
});
