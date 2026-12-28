import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MarkerView } from '../src/render/MarkerView';

// GFX-MAP, step 195: a ring half on the road hung a kerb's height above it.
describe('a ring lies on what is under it', () => {
  const ground = (x: number): number => (x > 10 ? 0.14 : 0);
  const heights = (m: MarkerView, name: string): { x: number; y: number }[] => {
    m.root.updateMatrixWorld(true);
    const o = m.root.getObjectByName(name) as THREE.Mesh;
    const p = o.geometry.getAttribute('position');
    return Array.from({ length: p.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)).map(({ x, y }) => ({ x, y }));
  };
  it('down on the road on one side and up on the pavement on the other', () => {
    const m = new MarkerView(3, 0xffffff);
    m.put(10.2, 5, ground);
    for (const v of heights(m, 'ring')) expect(v.y - ground(v.x)).toBeCloseTo(0.03, 3);
  });
  it('and does not add up when it is put somewhere else, or asks again when it stays', () => {
    const m = new MarkerView(3, 0xffffff);
    let asked = 0;
    const ask = (x: number): number => (asked++, ground(x));
    m.put(40, 5, ask);
    m.put(-40, 5, ask);
    for (const v of heights(m, 'ring')) expect(v.y).toBeCloseTo(0.03, 5);
    const n = asked;
    m.put(-40, 5, ask);
    expect(asked).toBe(n);
  });
});
