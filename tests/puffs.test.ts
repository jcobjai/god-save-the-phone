import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { DYE, PUFFS } from '../src/config';
import { PuffView } from '../src/render/PuffView';

// GFX-MAP, step 175: the vape's cloud was a few see-through balls.
const run = (n: number, seconds: number) => {
  const v = new PuffView();
  v.burst(10, 1.5, -4, n);
  const frames: { thick: number; size: number; y: number }[] = [];
  const m = new THREE.Matrix4();
  for (let t = 0; t < seconds * 60; t++) {
    v.update(1 / 60);
    const a = v.mesh.geometry.getAttribute('aPuff');
    let [thick, size, y] = [0, 0, 0];
    for (let i = 0; i < v.mesh.count; i++) {
      v.mesh.getMatrixAt(i, m);
      thick = Math.max(thick, a.getX(i));
      size = Math.max(size, m.elements[0]!);
      y += m.elements[13]! / v.mesh.count;
    }
    frames.push({ thick, size, y });
  }
  return { v, frames };
};

describe('a puff of vapour', () => {
  it('comes, grows, rises and thins away without a jump', () => {
    const { v, frames } = run(9, PUFFS.life[1] + 1.5);
    const top = Math.max(...frames.map((f) => f.thick));
    expect(top).toBeGreaterThan(0.2);
    expect(frames[0]!.thick).toBeLessThan(0.15);
    for (let i = 1; i < frames.length; i++) expect(Math.abs(frames[i]!.thick - frames[i - 1]!.thick)).toBeLessThan(0.1);
    expect(frames[60]!.size).toBeGreaterThan(frames[5]!.size * 1.5);
    expect(frames[60]!.y).toBeGreaterThan(1.55);
    expect(v.mesh.visible).toBe(false);
  });
  it('goes the way it is blown, ahead of the nozzle and no further than it should', () => {
    const v = new PuffView(DYE);
    const m = new THREE.Matrix4();
    let far = 0;
    for (let i = 0; i < 90; i++) {
      if (i < 27) v.jet(0, 1.2, 0, 1, 0, 1 / 60);
      v.update(1 / 60);
      for (let k = 0; k < v.mesh.count; k++) {
        v.mesh.getMatrixAt(k, m);
        expect(m.elements[12]!).toBeGreaterThan(-0.2);
        expect(Math.abs(m.elements[14]!)).toBeLessThan(1.6);
        far = Math.max(far, m.elements[12]!);
      }
    }
    expect(far).toBeGreaterThan(2.5);
    expect(far).toBeLessThan(6);
    for (let i = 0; i < 90; i++) v.update(1 / 60);
    expect(v.mesh.visible).toBe(false);
  });
  it('is bigger for a cough than for a breath, and never more than it has room for', () => {
    const big = run(9, 0.7).v.mesh.count;
    expect(big).toBeGreaterThan(run(3, 0.7).v.mesh.count);
    const v = new PuffView();
    for (let i = 0; i < 20; i++) v.burst(0, 1, 0, 9);
    for (let i = 0; i < 30; i++) v.update(1 / 60);
    expect(v.mesh.count).toBeLessThanOrEqual(PUFFS.most);
  });
});
