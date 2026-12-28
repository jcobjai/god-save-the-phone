import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { flowerBed } from '../src/slice/beds';
import { Kit } from '../src/slice/kit';
import { CLOTH } from '../src/slice/swing';
import { posy, windowBox } from '../src/slice/windowBox';

// GFX-MAP, step 269: the trees, the awnings and the hanging baskets moved in the wind, and every flower stood as if cast in iron.
const downwind = [Math.sin(GFX.tree.wind.way), Math.cos(GFX.tree.wind.way)];
const parts = (make: (k: Kit) => void) => {
  const k = new Kit();
  k.lean = true;
  make(k);
  return (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
};
/** How far (m) each point goes at the most, by how high it is. */
const moves = (list: THREE.BufferGeometry[]): { y: number; far: number; way: number[] }[] =>
  list.flatMap((g) => {
    const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
    return Array.from({ length: p.count }, (_, i) => ({ y: p.getY(i), far: Math.sin(CLOTH.most) * uv.getY(i), way: [Math.cos(uv.getX(i)), Math.sin(uv.getX(i))] }));
  });

describe('flowers in the wind', () => {
  const ring: [number, number][] = [[10, 10], [18, 10], [18, 14], [10, 14]];
  it('a bed leans the way the trees do, its heads by some centimetres and its feet not at all', () => {
    const p = parts((k) => flowerBed(k, ring, 1, 0.14));
    expect(p.has('leaf')).toBe(false);
    const all = moves(p.get('blown')!);
    for (const q of all) expect(q.way).toEqual(downwind.map((v) => expect.closeTo(v, 4)));
    expect(Math.max(...all.filter((q) => q.y < 0.2).map((q) => q.far))).toBeLessThan(0.003);
    const top = Math.max(...all.map((q) => q.far));
    expect(top).toBeGreaterThan(0.03);
    expect(top).toBeLessThan(0.15);
  });
  it('a window box too, whichever way its wall looks: what stands up and what hangs down', () => {
    const p = parts((k) => k.at(new THREE.Matrix4().makeRotationY(0.9).setPosition(40, 5, -70), () => windowBox(k, 0, 0, 0.14, 1.2, new Rng(3), GFX.windowBox.plantings[0]!)));
    const all = moves(p.get('blown')!);
    for (const q of all) {
      expect(q.way).toEqual(downwind.map((v) => expect.closeTo(v, 4)));
      expect(q.far).toBeGreaterThanOrEqual(0);
      expect(q.far).toBeLessThan(0.12);
    }
    expect(Math.max(...all.map((q) => q.far))).toBeGreaterThan(0.015);
    // The trough itself stays where it is.
    expect(p.has('paint')).toBe(true);
  });
  it('but not a bunch on a table', () => {
    const p = parts((k) => posy(k, 0, 0.8, 0, [0xf2efe6], new Rng(3)));
    expect(p.has('blown')).toBe(false);
    expect(p.has('leaf')).toBe(true);
  });
});
