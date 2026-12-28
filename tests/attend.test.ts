import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { JOINT } from '../src/people/skeleton';
import { Rig, stand } from '../src/people/People';
import { attend, heed, idle } from '../src/slice/keepers';
import { inHand } from '../src/slice/held';
import { pedOutfit } from '../src/render/wardrobe';

// GFX-MAP, step 113: they drank from an empty hand, and looked at nothing when a phone went beside them.
const place = (x: number, z: number, yaw: number): number[] => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0.12, z).toArray();

describe('those in the shops and at the tables look when something happens', () => {
  it('towards it, as far as a neck and a waist go', () => {
    for (const [x, z, sign] of [[-5, -1, 1], [5, -1, -1], [-1, 6, 1], [1, 6, -1]] as const) {
      const p = attend({ ...idle(3, false, true, 5) }, place(0, 0, 0), x, z, 1);
      // Facing -z; turning left (towards -x) is positive.
      expect(Math.sign(p.turn + p.twist), `${x},${z}`).toBe(sign);
      expect(Math.abs(p.turn)).toBeLessThanOrEqual(1.1);
      expect(Math.abs(p.twist)).toBeLessThanOrEqual(0.6);
    }
    const p = attend({ ...idle(3, false, true, 5) }, place(2, 3, 0.7), 2 - Math.sin(1.2) * 4, 3 - Math.cos(1.2) * 4, 1);
    expect(p.turn + p.twist).toBeCloseTo(0.5, 2);
    const was = idle(3, false, true, 5).turn;
    expect(attend({ ...idle(3, false, true, 5) }, place(0, 0, 0), 5, 0, 0).turn).toBeCloseTo(was, 6);
  });
  it('not all at once, for a few seconds, and only those near', () => {
    const C = GFX.keepers.heed;
    const from = [0, 1, 2, 3, 4, 5].map((i) => [...Array(100).keys()].find((k) => heed(i, k / 20, 3, true) > 0.5)! / 20);
    expect(new Set(from).size).toBeGreaterThan(3);
    for (const t of from) expect(t).toBeLessThan(1.2);
    for (let i = 0; i < 8; i++) {
      expect(heed(i, -1, 3, true)).toBe(0);
      expect(heed(i, 7, 3, true)).toBe(0);
      expect(heed(i, 1.5, C.out + 1, true)).toBe(0);
      expect(heed(i, 1.5, C.glass + 1, false)).toBe(0);
      for (let k = 0; k < 200; k++) expect(Math.abs(heed(i, (k + 1) / 30, 3, true) - heed(i, k / 30, 3, true))).toBeLessThan(0.2);
    }
  });
});

describe('what they drink from', () => {
  const rig = new Rig();
  const o = pedOutfit(404);
  const v = new THREE.Vector3();
  const base = new THREE.Matrix4().fromArray(place(4, -2, 0.8));
  it('stays in the hand, upright until they drink, and gets to the mouth', () => {
    for (const [sit, has] of [[true, 'cup'], [false, 'pint']] as const) {
      let nearest = 9;
      let tipped = 0;
      for (let k = 0; k < 60 * 14; k++) {
        const p = idle(2, false, sit, k / 60, has);
        stand(rig, base, o, p);
        const m = inHand(rig, base, p.tip);
        const at = new THREE.Vector3().setFromMatrixPosition(m);
        expect(at.distanceTo(v.setFromMatrixPosition(rig.at[JOINT.handR]!))).toBeLessThan(0.14);
        const up = new THREE.Vector3(0, 1, 0).transformDirection(m).y;
        expect(up).toBeGreaterThan(0.4);
        if (p.tip < 0.01) expect(up).toBeGreaterThan(0.99);
        tipped = Math.max(tipped, p.tip);
        nearest = Math.min(nearest, at.distanceTo(v.set(0, 0.1, -0.1).applyMatrix4(rig.at[JOINT.head]!)));
      }
      expect(tipped, has).toBeGreaterThan(0.4);
      expect(nearest, has).toBeLessThan(0.16);
    }
  });
});
