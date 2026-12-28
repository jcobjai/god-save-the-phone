import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { type Lapping, lapped } from '../src/slice/party';

// GFX-MAP, step 374: two mapped houses with one wall between them were both built on it: a sill across a door, a window full of bricks.
const at = (x0: number, x1: number, z: number, id: number, more: Partial<Lapping> = {}): Lapping => ({ a: [x0, z], b: [x1, z], id, h: 9, ...more });
describe('which of two fronts on one wall gives way', () => {
  // (Along +x a front looks to +z.)
  it('is the one behind, as far along and as high as the one before it', () => {
    const [f, o] = [at(0, 13, 0, 1), at(7, 13, 0.07, 2, { h: 6 })];
    expect(lapped(f, o)).toMatchObject({ x0: 7, x1: 13, y0: 0 });
    expect(lapped(f, o)!.y1).toBeGreaterThan(5);
    expect(lapped(f, o)!.y1).toBeLessThan(6);
    expect(lapped(o, f)).toBeNull();
  });
  it('is one of them where they are on one line, never both, never neither', () => {
    for (const [p, q] of [[at(0, 8, 0, 1), at(0, 8, 0, 2)], [at(0, 13, 0, 1), at(7, 13, 0, 2)]] as const) expect([lapped(p, q), lapped(q, p)].filter(Boolean).length).toBe(1);
  });
  it('is the blank side wall where a front stands a finger behind it', () => {
    const [front, side] = [at(0, 6, 0, 1), at(0, 13, 0.06, 2, { side: true })];
    expect(lapped(front, side)).toBeNull();
    expect(lapped(side, front)).not.toBeNull();
  });
  it('is neither where they are well apart, look different ways or only touch', () => {
    expect(lapped(at(0, 8, 0, 1), at(0, 8, 2, 2))).toBeNull();
    expect(lapped(at(0, 8, 0, 1), { ...at(0, 8, 0, 2), a: [8, 0], b: [0, 0] })).toBeNull();
    expect(lapped(at(0, 8, 0, 1), at(8, 12, 0, 2))).toBeNull();
  });
});
describe('a front with a part cut away', () => {
  const area = (k: Kit): number => {
    let sum = 0;
    for (const p of k.pack(false)) {
      const v = [0, 1, 2].map(() => new THREE.Vector3());
      for (let i = 0; i < p.position.length; i += 9) {
        v.forEach((q, j) => q.fromArray(p.position, i + j * 3));
        sum += v[1]!.clone().sub(v[0]!).cross(v[2]!.clone().sub(v[0]!)).length() / 2;
      }
    }
    return sum;
  };
  it('loses that part of its wall exactly, and nothing behind', () => {
    const k = new Kit();
    const build = (z: number): void => k.add('brickStock', new THREE.PlaneGeometry(10, 8).translate(5, 4, z));
    k.cutting([{ x0: 4, x1: 7, y0: 0, y1: 5 }], () => build(0));
    expect(area(k)).toBeCloseTo(80 - 15, 3);
    const far = new Kit();
    far.cutting([{ x0: 4, x1: 7, y0: 0, y1: 5 }], () => far.add('brickStock', new THREE.PlaneGeometry(10, 8).translate(5, 4, -3)));
    expect(area(far)).toBeCloseTo(80, 3);
  });
  it('drops what lies wholly in it', () => {
    const k = new Kit();
    k.cutting([{ x0: 4, x1: 7, y0: 0, y1: 5 }], () => k.box('iron', 5, 1, 0.1, 0.5, 0.5, 0.2));
    expect(k.pack(false).length).toBe(0);
  });
});
