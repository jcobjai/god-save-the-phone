import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SCREEN_LIGHT, dyed, dyedWhole, heldLight, holdScreen } from '../src/people/shade';
import { sum } from './sums';

// GFX-MAP, step 189: somebody reading a phone in a dark street had a dark face.
describe('a phone by night lights whoever holds it', () => {
  const light = sum(['far2', 'face', 'ahead'], SCREEN_LIGHT.replace('max(', 'Math.max('));
  it('most close to, on what faces it and is before the screen', () => {
    expect(light(0.25 ** 2, 1, 1)).toBeGreaterThan(0.25);
    expect(light(0.25 ** 2, 1, 1)).toBeLessThan(1.2);
    expect(light(1, 1, 1)).toBeLessThan(0.1);
    expect(light(0.25 ** 2, 0, 1)).toBeLessThan(light(0.25 ** 2, 1, 1) * 0.25);
    expect(light(0.25 ** 2, 1, -1)).toBe(0);
    expect(light(0.0001, 1, 1)).toBeLessThan(5);
  });
  it('is one thing for all somebody is made of, out by day and out when it is put away', () => {
    const held = heldLight();
    const all = [dyed({ stuff: 'skin', tint: 0xffffff }), dyedWhole([{ stuff: 'skin', tint: 0xffffff }])];
    for (const m of all) Object.assign(m.userData.u, held);
    const at = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(3, 1.4, 5);
    holdScreen(held, at, new THREE.Color(0x8fdcff), 1);
    for (const m of all) {
      expect(m.userData.u.uScreen.value.toArray()).toEqual([3, 1.4, 5, 1]);
      expect(m.userData.u.uScreenWay.value.x).toBeCloseTo(1, 5);
    }
    // Pale: a screen is mostly white, whatever it is worth.
    const c = held.uScreenTint.value;
    expect(Math.min(c.r, c.g, c.b) / Math.max(c.r, c.g, c.b)).toBeGreaterThan(0.5);
    holdScreen(held, at, new THREE.Color(0x8fdcff), 0);
    expect(all[0]!.userData.u.uScreen.value.w).toBe(0);
  });
});
