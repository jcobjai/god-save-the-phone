import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { MergeTo } from '../src/slice/merge';
import { takesLamps } from '../src/render/lampMap';
import { SIGN_SWAPS, Sheets, SignBook } from '../src/slice/signBook';

const W = 4;
const H = 2;
const px = (v: number): Uint8ClampedArray => {
  const a = new Uint8ClampedArray(W * H * 4).fill(v);
  // The top row is marked, to see which way up it lands.
  for (let x = 0; x < W; x++) a[x * 4] = 200;
  return a;
};
const make = (): { book: SignBook; mats: Map<string, THREE.Material>; plan: Map<string, MergeTo> } => {
  const mats = new Map<string, THREE.Material>();
  const plan = new Map<string, MergeTo>();
  return { book: new SignBook(mats, plan, { w: W, h: H, layers: 2 }), mats, plan };
};
const like = new THREE.MeshStandardMaterial({ roughness: 0.4 });

describe('one draw for a block\'s fascias (GFX-MAP)', () => {
  it('gives each sign a layer of a shared picture and sends its faces there', () => {
    const { book, mats, plan } = make();
    expect(book.add('sg:A', px(10), W, H, like)).toBe(true);
    expect(book.add('sg:B', px(20), W, H, like)).toBe(true);
    expect(plan.get('sg:A')).toEqual({ to: 'signs0', data: [0, 0.4, 0, 0] });
    expect(plan.get('sg:B')).toEqual({ to: 'signs0', data: [1, 0.4, 0, 0] });
    const m = mats.get('signs0') as THREE.MeshStandardMaterial;
    expect(m.userData.glows).toBe(0.5);
    // Step 637: its board throws the shadow, not the paint on it.
    expect(m.userData.flat).toBe(true);
    expect(m.vertexColors).toBe(true);
    expect(m.side).toBe(THREE.DoubleSide);
  });

  it('has the first book as long as the map needs, so that a block\'s names are one draw and not four (step 638)', () => {
    const mats = new Map<string, THREE.Material>();
    const plan = new Map<string, MergeTo>();
    const book = new SignBook(mats, plan, { w: W, h: H, layers: 2 }, 5);
    for (const [i, n] of [...'ABCDEFGH'].entries()) expect(book.add(`sg:${n}`, px(i), W, H, like)).toBe(true);
    expect([...'ABCDEFGH'].map((n) => plan.get(`sg:${n}`)!.to)).toEqual([...Array(5).fill('signs0'), 'signs1', 'signs1', 'signs2']);
    expect(plan.get('sg:G')!.data[0]).toBe(1);
    expect(book.textures.map((t) => t.image.depth)).toEqual([5, 2, 2]);
  });

  it('is lit by the street lamp that lights the wall round it (step 249)', () => {
    const { book, mats } = make();
    book.add('sg:A', px(10), W, H, like);
    expect(takesLamps(mats.get('signs0')!)).toBe(true);
  });

  it('opens another when one is full', () => {
    const { book, mats, plan } = make();
    for (const k of ['a', 'b', 'c']) book.add(k, px(1), W, H, like);
    expect(plan.get('c')).toEqual({ to: 'signs1', data: [0, 0.4, 0, 0] });
    expect(mats.has('signs1')).toBe(true);
  });

  it('keeps the picture the right way up, and marks only that layer to be sent', () => {
    const { book } = make();
    book.add('a', px(10), W, H, like);
    book.add('b', px(20), W, H, like);
    const t = book.textures[0]!;
    const d = t.image.data as Uint8Array;
    const layer = W * H * 4;
    // Rows are turned over, as a canvas texture's are: the marked top row is the last of its layer.
    expect(d[0]).toBe(10);
    expect(d[W * 4]).toBe(200);
    expect(d[layer]).toBe(20);
    expect(d[layer + W * 4]).toBe(200);
    expect([...t.layerUpdates]).toEqual([0, 1]);
    expect(t.colorSpace).toBe(THREE.SRGBColorSpace);
  });

  it('leaves alone a sign of another size, and one it already has', () => {
    const { book, plan } = make();
    expect(book.add('odd', new Uint8ClampedArray(8 * 2 * 4), 8, 2, like)).toBe(false);
    expect(plan.has('odd')).toBe(false);
    book.add('a', px(1), W, H, like);
    expect(book.add('a', px(2), W, H, like)).toBe(true);
    expect((book.textures[0]!.image.data as Uint8Array)[0]).toBe(1);
  });

  it('changes lines the stock shader still has', () => {
    for (const [chunk, find] of SIGN_SWAPS) expect(THREE.ShaderChunk[chunk]).toContain(find);
  });

  it('can have its first book open before any sign is made, so its shader is made behind the loading screen (step 31)', () => {
    const { book, mats, plan } = make();
    book.ready(like);
    const m = mats.get('signs0');
    expect(m).toBeDefined();
    expect(plan.size).toBe(0);
    book.ready(like);
    expect(mats.get('signs0')).toBe(m);
    expect(book.add('sg:A', px(10), W, H, like)).toBe(true);
    expect(plan.get('sg:A')).toEqual({ to: 'signs0', data: [0, 0.4, 0, 0] });
    expect(mats.get('signs0')).toBe(m);
  });
});

describe('a book on a phone (MOBILE, D-057)', () => {
  it('has each sheet only until the card has it, where three looks for it', () => {
    const s = new Sheets(8);
    s.sheet(3).fill(7);
    const took = s.subarray(3 * 8);
    expect([...took]).toEqual(Array(8).fill(7));
    s.gone();
    expect(took.length).toBe(0);
    // Asked for one that is not here: an empty sheet, never another's.
    expect([...s.subarray(3 * 8)]).toEqual(Array(8).fill(0));
  });
});
