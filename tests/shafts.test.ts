import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { sunSpot } from '../src/gfx/shafts';
import { COMPOSITE, SHAFTS } from '../src/gfx/shaders';

// GFX-MAP, step 487: the air glowed round the sun as if no house or tree stood before it.
describe('sunbeams', () => {
  const cam = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 900);
  cam.position.set(120, 2, -40);
  cam.lookAt(120, 2, -140);
  cam.updateMatrixWorld();
  cam.updateProjectionMatrix();
  const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  const spot = (x: number, y: number, z: number): THREE.Vector3 => sunSpot(new THREE.Vector3(x, y, z).normalize(), vp, new THREE.Vector3());

  it('come from where the sun is in the picture, wherever the eye stands', () => {
    const s = spot(0, 0, -1);
    expect(s.x).toBeCloseTo(0.5, 5);
    expect(s.y).toBeCloseTo(0.5, 5);
    expect(s.z).toBe(1);
    expect(spot(0.3, 0.3, -1).x).toBeGreaterThan(0.5);
    expect(spot(0.3, 0.3, -1).y).toBeGreaterThan(0.5);
  });
  it('go little by little as the sun leaves the picture, and are not there with the sun behind', () => {
    const [first, last] = GFX.shafts.edge;
    let before = 1;
    for (let a = 0; a < 3.1; a += 0.05) {
      const s = spot(Math.sin(a), 0, -Math.cos(a));
      expect(s.z).toBeLessThanOrEqual(before);
      expect(before - s.z).toBeLessThan(0.35);
      before = s.z;
    }
    expect(before).toBe(0);
    expect(first).toBeGreaterThanOrEqual(0.5);
    expect(last).toBeGreaterThan(first);
    expect(spot(0, 0, 1).z).toBe(0);
  });
  it('are only by day, and scaled by the place like the rest of the air', () => {
    expect(SHAFTS).toMatch(/tDepth/);
    expect(COMPOSITE).toMatch(/beam[^;]*uHour/);
  });
});
