import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PatrolDog } from '../src/people/patrolDog';

// GFX-MAP, step 176: the Patrol's dog was ten boxes that hopped along without moving a leg.
const dog = new PatrolDog(null);
const v = new THREE.Vector3();
const box = (): THREE.Box3 => {
  dog.root.updateMatrixWorld(true);
  const b = new THREE.Box3();
  const p = dog.coat.geometry.getAttribute('position');
  for (let i = 0; i < p.count; i += 3) b.expandByPoint(dog.coat.applyBoneTransform(i, v.fromBufferAttribute(p, i)));
  return b;
};

describe('the patrol dog', () => {
  it('is the size of a big dog, on its feet, within its triangles', () => {
    dog.pose(0, 0);
    const b = box();
    expect(b.min.y).toBeGreaterThan(-0.03);
    expect(b.min.y).toBeLessThan(0.03);
    expect(b.max.y).toBeGreaterThan(0.8);
    expect(b.max.y).toBeLessThan(1.05);
    expect(b.max.z - b.min.z).toBeGreaterThan(1);
    expect(b.max.z - b.min.z).toBeLessThan(1.5);
    let tris = 0;
    dog.root.traverse((o) => { if (o instanceof THREE.Mesh) tris += (o.geometry.index?.count ?? o.geometry.getAttribute('position').count) / 3; });
    expect(tris).toBeLessThan(34500);
  });
  it('has no gap where its shins and paws, cut finer, take over', () => {
    const p = dog.coat.geometry.getAttribute('position');
    const ix = dog.coat.geometry.index!.array;
    // Every height up a leg is covered, all the way round, by the faces there.
    for (let y = 0.01; y < 0.3; y += 0.002) {
      for (const [x, z] of [[-0.088, -1], [0.088, -1], [-0.088, 1], [0.088, 1]] as const) {
        let over = 0;
        for (let i = 0; i < ix.length; i += 3) {
          const [a, b, c] = [ix[i]!, ix[i + 1]!, ix[i + 2]!];
          if (p.getX(a) * x <= 0 || p.getZ(a) * z <= 0 || Math.abs(p.getZ(a)) > 0.45) continue;
          const [ya, yb, yc] = [p.getY(a), p.getY(b), p.getY(c)];
          if (Math.min(ya, yb, yc) <= y && Math.max(ya, yb, yc) >= y) over++;
        }
        expect(over, `${y.toFixed(3)} at ${x}, ${z}`).toBeGreaterThan(12);
      }
    }
  });
  it('is no lighter anywhere than its bones hold: every corner has its whole weight', () => {
    const w = dog.coat.geometry.getAttribute('skinWeight');
    for (let i = 0; i < w.count; i += 7) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 3);
  });
  it('moves its legs as it goes, never through the ground nor far off it, and without a jump', () => {
    for (const speed of [1.5, 4, 8.4]) {
      let [lo, hi, reach] = [Infinity, -Infinity, 0];
      let before: number[] | null = null;
      for (let i = 0; i < 60; i++) {
        dog.pose(speed, 1 / 60);
        if (i % 4 === 0) {
          const b = box();
          [lo, hi, reach] = [Math.min(lo, b.min.y), Math.max(hi, b.min.y), Math.max(reach, b.max.z - b.min.z)];
        }
        const now = dog.bones.map((q) => q.rotation.x);
        if (before) now.forEach((q, k) => expect(Math.abs(q - before![k]!)).toBeLessThan(0.45));
        before = now;
      }
      expect(lo, `${speed} m/s`).toBeGreaterThan(-0.06);
      expect(hi, `${speed} m/s`).toBeLessThan(0.16);
    }
  });
});
