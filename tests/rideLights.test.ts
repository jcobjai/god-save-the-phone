import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { rideLights } from '../src/slice/rides';

// GFX-MAP, step 64: a Patrol moped's lamps went out as it came near, and the player's own ride had dead glass for a headlamp.
describe('a ride is lit at night', () => {
  const base = new Map<string, THREE.Material>([['headlamp', new THREE.MeshStandardMaterial()], ['taillamp', new THREE.MeshStandardMaterial()], ['trim', new THREE.MeshStandardMaterial()]]);
  const mats = new Map(base);
  const { lights, plain } = rideLights(mats);
  it('front and back, coming up with the night as the cars\' do', () => {
    for (const n of ['headlamp', 'taillamp']) {
      expect(mats.get(n)!.userData.glows, n).toBeGreaterThan(0);
      expect(lights).toContain(mats.get(n));
    }
    expect(mats.get('trim')).toBe(base.get('trim'));
  });
  it('but not when it is left outside a shop', () => {
    for (const n of ['headlamp', 'taillamp']) expect(plain.get(mats.get(n)!), n).toBe(base.get(n));
  });
});
