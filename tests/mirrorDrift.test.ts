import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX, SIM } from '../src/config';
import { Mirror, seenInWet } from '../src/gfx/mirror';

// Leo, 24 December 2026: "地面reflection 都有啲跳". The picture in the wet road is made every other frame; it was laid on the
// ground where it had been made, so what it shows rode along with the paving for a frame and jumped back the next.
describe('what the wet ground shows stays put between two pictures of it', () => {
  const view = (z: number, yaw = 0): THREE.PerspectiveCamera => {
    const c = new THREE.PerspectiveCamera(66, 1.6, 0.2, 900);
    c.position.set(0, 3.3, z);
    c.lookAt(Math.sin(yaw) * 10, 1.4, z - Math.cos(yaw) * 10);
    c.updateMatrixWorld();
    return c;
  };
  /** Where a thing at `o` is read from in the picture, by the ground that shows it to `eye`, against where it is in it. */
  const off = (m: Mirror, eye: THREE.Vector3, o: THREE.Vector3, how: 'laid' | 'carried'): number => {
    // The spot on the ground that mirrors it.
    const u = eye.y / (eye.y + o.y);
    const g = new THREE.Vector3(eye.x + (o.x - eye.x) * u, 0, eye.z + (o.z - eye.z) * u);
    const uv = (p: THREE.Vector3): THREE.Vector2 => { const v = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(m.matrix); return new THREE.Vector2(v.x / v.w, v.y / v.w); };
    return uv(how === 'laid' ? g : seenInWet(eye, g, new THREE.Vector3())).distanceTo(uv(o));
  };
  const things = [[-6, 4, -14], [6, 7, -20], [-9, 10, -30], [4, 2.5, -10], [10, 14, -45], [0, 6, -60]].map((p) => new THREE.Vector3(...(p as [number, number, number])));

  it('exactly, while the camera is still', () => {
    const m = new Mirror();
    const c = view(0);
    m.aim(c, 0.16, 260);
    m.swap();
    for (const o of things) expect(off(m, c.position, o, 'carried')).toBeLessThan(1e-5);
  });

  it('and to a third of what it was as it is ridden along, at a run and in a turn', () => {
    const m = new Mirror();
    m.aim(view(0), 0.16, 260);
    m.swap();
    // Two frames on, at 14 m/s.
    for (const yaw of [0, 0.05]) {
      const c = view((-14 * 2) / SIM.hz, yaw);
      const sum = (how: 'laid' | 'carried'): number => things.reduce((a, o) => a + off(m, c.position, o, how), 0);
      expect(sum('carried')).toBeLessThan(sum('laid') / 3);
    }
    expect(GFX.wet.carry).toBeGreaterThan(5);
  });
});
