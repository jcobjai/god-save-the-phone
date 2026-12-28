import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MOTION_BLUR } from '../src/config';
import { Motion } from '../src/gfx/motion';
import { defaultSettings } from '../src/ui/settings';

// GFX-MAP, step 191: at 12 m/s every stone going by was as sharp as at a standstill.
describe('what goes by fast is drawn out', () => {
  const camera = new THREE.PerspectiveCamera(65, 1.5, 0.2, 1000);
  /** Frames of `dt` s at `speed` m/s forward: how far a kerb stone to one side is drawn out, in shares of the screen. */
  const drawnOut = (m: Motion, speed: number, dt: number, frames = 5): number => {
    let out = 0;
    camera.position.set(0, 2.5, 0);
    for (let i = 0; i < frames; i++) {
      camera.position.z -= speed * dt;
      camera.updateMatrixWorld();
      m.tell(dt, 0, 0, camera.position.z - 7);
      m.take(camera);
      const at = new THREE.Vector3(3, 0, camera.position.z - 6);
      out = m.blur.value ? at.clone().project(camera).distanceTo(at.clone().applyMatrix4(m.before.value)) * 0.5 * m.blur.value : 0;
    }
    return out;
  };
  it('the faster the more, and nothing standing still', () => {
    expect(drawnOut(new Motion(), 0, 1 / 60)).toBeCloseTo(0, 6);
    const slow = drawnOut(new Motion(), 5, 1 / 60);
    const fast = drawnOut(new Motion(), 14, 1 / 60);
    expect(fast).toBeGreaterThan(slow * 2);
    expect(fast).toBeGreaterThan(0.005);
    expect(fast).toBeLessThan(0.05);
  });
  it('as much at 30 frames a second as at 120', () => {
    expect(drawnOut(new Motion(), 12, 1 / 30) / drawnOut(new Motion(), 12, 1 / 120)).toBeCloseTo(1, 0);
  });
  it('none on the frame of a jump, none while the game is held, none when it is turned off', () => {
    const m = new Motion();
    drawnOut(m, 12, 1 / 60);
    camera.position.x += 80;
    camera.updateMatrixWorld();
    m.tell(1 / 60, 0, 0, 0);
    m.take(camera);
    expect(m.blur.value).toBe(0);
    drawnOut(m, 12, 1 / 60);
    m.take(camera);
    expect(m.blur.value).toBe(0);
    m.on = false;
    expect(drawnOut(m, 12, 1 / 60)).toBe(0);
  });
  it('knows what goes by of itself: how far it went since the last frame, the nearest first come what may (step 211)', () => {
    const m = new Motion();
    camera.position.set(0, 2.5, 0);
    camera.updateMatrixWorld();
    m.tell(1 / 60, 0, 0, -7);
    m.take(camera);
    expect(m.going.count.value).toBe(0);
    m.tell(1 / 60, 0, 0, -7);
    // A cab alongside, heading north at 12 m/s; one parked; one out of sight; and more than there is room for.
    m.passes(3, -8, 0, 12, 4.6, 1.8);
    m.passes(-3, -8, 0, 0.2, 4.6, 1.8);
    m.passes(3, -200, 0, 12, 4.6, 1.8);
    expect(m.going.is).toBe(1);
    for (let i = 0; i < MOTION_BLUR.passing.most * 2; i++) m.passes(9 + i, -8, Math.PI / 2, 10, 4.2, 1.75);
    m.passes(-3, -9, Math.PI, 8, 4.2, 1.75);
    m.take(camera);
    expect(m.going.count.value).toBe(MOTION_BLUR.passing.most);
    const at = m.going.at.value.map((v) => v.toArray());
    const cab = at.findIndex((v) => v[0] === 3);
    expect(cab).toBeGreaterThanOrEqual(0);
    expect(at.some((v) => v[0] === -3 && v[1] === -9)).toBe(true);
    const by = m.going.by.value[cab]!;
    expect(by.x).toBeCloseTo(0, 6);
    expect(by.y).toBeCloseTo(-12 / 60, 6);
    expect(by.z).toBeGreaterThan(2.3);
    expect(by.w).toBeGreaterThan(0.9);
    // The next frame begins with none.
    m.tell(1 / 60, 0, 0, -7);
    m.take(camera);
    expect(m.going.count.value).toBe(0);
  });
  it('is on unless one turns it off', () => {
    expect(defaultSettings().motionBlur).toBe(true);
    expect(MOTION_BLUR.most).toBeLessThan(0.04);
  });
});
