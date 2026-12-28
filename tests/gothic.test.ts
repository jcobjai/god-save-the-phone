import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { archDoor, archShape, archWindow, headOf, panelDoor } from '../src/slice/gothic';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 158: every window and door of the two churches was a flat black board.
const parts = (build: (k: Kit) => void): { mat: string; box: THREE.Box3; tris: number }[] => {
  const k = new Kit();
  build(k);
  return k.pack(false).map((p) => ({ mat: p.name, box: new THREE.Box3().setFromArray(Array.from(p.position)), tris: p.position.length / 9 }));
};
const of = (p: ReturnType<typeof parts>, mat: string) => p.find((q) => q.mat === mat)!;

describe('a church window', () => {
  it('has a head to its shape: a point as high as two arcs across it make, or half a round', () => {
    expect(headOf(1, 'point')).toBeCloseTo(Math.sqrt(3) / 2, 5);
    expect(headOf(1, 'round')).toBe(0.5);
    for (const head of ['point', 'round'] as const) {
      const b = new THREE.Box2().setFromPoints(archShape(1, 2, head).getPoints(8));
      expect([b.min.x, b.max.x, b.min.y]).toEqual([-0.5, 0.5, 0]);
      expect(b.max.y).toBeCloseTo(2 + headOf(1, head), 2);
    }
  });
  it('is leaded glass set back in a stone frame, on a sill, not a black board', () => {
    const p = parts((k) => archWindow(k, { x: 1, y: 3, w: 0.9, h: 2.4, head: 'point', glass: 'leaded', stone: 0xffffff }));
    expect(p.some((q) => q.mat === 'room')).toBe(false);
    const [glass, stone] = [of(p, 'leaded'), of(p, 'portland')];
    expect(glass.box.max.z).toBeLessThan(stone.box.max.z - 0.06);
    expect(glass.box.min.z).toBeGreaterThan(0);
    expect(stone.box.min.x).toBeLessThan(0.55);
    expect(stone.box.max.y).toBeGreaterThan(glass.box.max.y);
    expect(stone.box.min.y).toBeLessThan(3);
    expect(p.reduce((n, q) => n + q.tris, 0)).toBeLessThan(260);
  });
});

describe('a church door', () => {
  it('under a portico is two leaves of three panels each, inside its frame', () => {
    const p = parts((k) => panelDoor(k, { w: 2.4, h: 4.6, color: 0x23362c }));
    const paint = of(p, 'paint');
    expect([paint.box.min.x, paint.box.max.x, paint.box.min.y, paint.box.max.y]).toEqual([-1.2, 1.2, 0, 4.6].map((v) => expect.closeTo(v, 3)));
    // Two leaves, and in each three panels, each a raised field in a bead: all boxes of twelve triangles.
    expect(paint.tris).toBeGreaterThanOrEqual((2 + 6 * 2) * 12);
    expect(of(p, 'brass')).toBeDefined();
  });
  it('is two leaves of boards on iron hinges in a stone arch, up a step', () => {
    const p = parts((k) => archDoor(k, { w: 1.6, h: 2.6, step: 0.6, color: 0x23362c, stone: 0xffffff }));
    for (const m of ['paint', 'iron', 'portland', 'granite', 'brass']) expect(of(p, m), m).toBeDefined();
    expect(of(p, 'granite').box.min.y).toBeCloseTo(0, 3);
    expect(of(p, 'granite').box.max.y).toBeCloseTo(0.6, 3);
    expect(of(p, 'paint').box.min.y).toBeGreaterThanOrEqual(0.6);
    expect(of(p, 'paint').box.max.z).toBeLessThan(of(p, 'portland').box.max.z);
  });
});
