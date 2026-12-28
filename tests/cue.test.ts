import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { cueGem } from '../src/render/cue';

// GFX-MAP, step 182: the mark over whoever can be robbed was eight flat triangles of one colour.
describe('the mark over a phone', () => {
  const g = cueGem();
  const p = g.getAttribute('position');
  it('is still a diamond: as wide and as high as the old one, widest near the middle, a point at each end', () => {
    g.computeBoundingBox();
    const s = g.boundingBox!.getSize(new THREE.Vector3());
    expect(s.y).toBeCloseTo(1);
    expect(s.x).toBeCloseTo(1, 1);
    const wide = (y0: number, y1: number): number => {
      let w = 0;
      for (let i = 0; i < p.count; i++) if (p.getY(i) >= y0 && p.getY(i) <= y1) w = Math.max(w, Math.hypot(p.getX(i), p.getZ(i)));
      return w;
    };
    expect(wide(0.499, 1)).toBeLessThan(0.01);
    expect(wide(-1, -0.499)).toBeLessThan(0.01);
    expect(wide(-0.15, 0.15)).toBeCloseTo(0.5, 1);
  });
  it('is cut, faces outward, and stays cheap', () => {
    const tris = p.count / 3;
    expect(tris).toBeGreaterThan(16);
    expect(tris).toBeLessThanOrEqual(48);
    const [a, b, c, n] = [0, 1, 2, 3].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
      n.copy(b).sub(a).cross(c.clone().sub(a));
      expect(n.length()).toBeGreaterThan(1e-5);
      expect(n.dot(a.add(b).add(c))).toBeGreaterThan(0);
    }
  });
});
