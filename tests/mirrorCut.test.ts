import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Mirror } from '../src/gfx/mirror';

// GFX-MAP, step 337: the wet ground's mirror is drawn over two frames, from where the camera was; after a jump the ground read a picture of somewhere else, and went white.
describe("the wet ground's mirror", () => {
  const cam = new THREE.PerspectiveCamera(65, 1.6, 0.1, 500);
  const stand = (x: number, heading: number): THREE.PerspectiveCamera => {
    cam.position.set(x, 2.5, 0);
    cam.lookAt(x + Math.sin(heading) * 9, 2, -Math.cos(heading) * 9);
    cam.updateMatrixWorld();
    return cam;
  };
  it('knows a jump of the camera from a ride or a turn', () => {
    const m = new Mirror();
    expect(m.jumped(stand(0, 0))).toBe(true);
    m.aim(stand(0, 0), 0.2, 300);
    expect(m.jumped(stand(0, 0))).toBe(false);
    // Two frames at 20 m/s, turning at 4 radians a second.
    expect(m.jumped(stand(0.7, 0.14))).toBe(false);
    expect(m.jumped(stand(0, 3.1))).toBe(true);
    expect(m.jumped(stand(30, 0))).toBe(true);
  });
});
