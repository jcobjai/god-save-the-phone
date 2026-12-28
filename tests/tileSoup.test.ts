import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { packGeometry } from '../src/render/pack';
import { TileSoup } from '../src/render/tileSoup';

const build = (tight: boolean): THREE.BufferGeometry => {
  const s = new TileSoup(tight);
  s.frame(3, 0.14, -7, 0.7);
  s.box(0, 0, 0, 1, 2, 0.5, 0x8fa070);
  s.round = [0, 1, 0];
  s.tube(0.4, 0.2, 7, 0, 0.3, 1.8, 0.1, 0x334455, 'prop_white', 2, true);
  s.round = null;
  s.frame(3, 0.14, -7, 0.7);
  s.flag = 2;
  s.flat = true;
  s.quad([0, 0, 0], [1, 0, 0], [1, 0, -1], [0, 0, -1]);
  return s.geometry();
};
/** Every corner of every triangle, written out. */
const corners = (g: THREE.BufferGeometry, name: string): number[] => {
  const a = g.getAttribute(name);
  const out: number[] = [];
  for (let i = 0; i < (g.index?.count ?? a.count); i++) for (let c = 0; c < a.itemSize; c++) out.push(a.array[(g.index ? g.index.getX(i) : i) * a.itemSize + c]!);
  return out;
};

describe('street furniture put together tight (MOBILE)', () => {
  it('is the same triangles as put together loose and packed after', () => {
    const [tight, loose] = [build(true), packGeometry(build(false))];
    for (const name of ['position', 'normal', 'color', 'uv', 'aTile']) expect(corners(tight, name)).toEqual(corners(loose, name));
    expect(tight.getAttribute('position').count).toBeLessThan(tight.index!.count * 0.75);
  });

  it('counts the corners it has kept, as whoever says where each one stands needs', () => {
    const s = new TileSoup(true);
    s.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
    expect(s.count).toBe(4);
    s.frame(0, 0, 0);
    s.quad([0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]);
    expect(s.count).toBe(8);
  });

  it('has the same masses of leaves, with a third of the corners', () => {
    const leaves = (tight: boolean): THREE.BufferGeometry => {
      const s = new TileSoup(tight);
      s.frame(12, 0.14, 40, 1.1);
      s.round = [0.4, 5, -0.3];
      s.mass(0.4, -0.3, 5, [4.2, 0.4], [5, 0.9], [5.8, 0.36], 0x33502a, 0x5d7a3a, 'gnd_grass');
      return s.geometry();
    };
    const [tight, loose] = [leaves(true), packGeometry(leaves(false))];
    const [a, b] = [corners(tight, 'position'), corners(loose, 'position')];
    // (Side by side round and round there, all the sides and then the cap here: the same triangles in another order.)
    const triangles = (p: number[]): string[] => Array.from({ length: p.length / 9 }, (_, i) => p.slice(i * 9, i * 9 + 9).map((v) => (Math.round(v * 1000) / 1000 || 0).toFixed(3)).join()).sort();
    expect(triangles(a)).toEqual(triangles(b));
    expect(tight.getAttribute('position').count).toBe(25);
    expect(tight.getAttribute('position').count).toBeLessThan(loose.getAttribute('position').count / 2);
  });
});
