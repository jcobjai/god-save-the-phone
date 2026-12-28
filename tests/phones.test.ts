import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PED_MODEL } from '../src/config';
import { BODY } from '../src/render/bodyKit';
import { reachArm } from '../src/render/reach';

const V = (a: readonly number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
const H = PED_MODEL.phoneHold;

describe('how a phone is held', () => {
  it('the palm goes exactly where it is sent, on any build, with both bones their own length', () => {
    const upper = new THREE.Matrix4();
    const fore = new THREE.Matrix4();
    for (const build of [0.88, 1, 1.15])
      for (const h of Object.values(H)) {
        const ear = h === H.ear;
        const shoulder = new THREE.Vector3(BODY.shoulderHalf * build, BODY.shoulder, 0);
        const palm = V(h.palm).add(new THREE.Vector3(0, ear ? BODY.head : 0, 0));
        const l2 = BODY.foreArm + BODY.grip;
        reachArm(shoulder, palm, V(h.pole), BODY.upperArm, l2, upper, fore);
        const elbow = new THREE.Vector3(0, -BODY.upperArm, 0).applyMatrix4(upper);
        expect(elbow.distanceTo(new THREE.Vector3().setFromMatrixPosition(fore))).toBeLessThan(1e-4);
        expect(new THREE.Vector3(0, -l2, 0).applyMatrix4(fore).distanceTo(palm)).toBeLessThan(1e-4);
        // Not a salute: the elbow stays about the shoulder or below.
        expect(elbow.y).toBeLessThan(BODY.shoulder + 0.08);
      }
  });
  it('is in the hand, and close to the person', () => {
    for (const h of Object.values(H)) {
      expect(V(h.phone).distanceTo(V(h.palm))).toBeLessThan(0.12);
      expect(-h.phone[2]).toBeLessThan(0.32); // never out at arm's length
    }
    // Against the side of the head (about 0.1 m wide), between ear and mouth.
    expect(H.ear.phone[0]).toBeGreaterThan(0.11);
    expect(H.ear.phone[0]).toBeLessThan(0.15);
    // Below the chin to read; up at the eyes to film.
    expect(H.screen.phone[1]).toBeLessThan(BODY.head - 0.1);
    expect(H.film.phone[1]).toBeGreaterThan(BODY.head);
  });
  it('both ways of using one are common', () => {
    expect(PED_MODEL.phoneCallers).toBeGreaterThanOrEqual(3);
    expect(PED_MODEL.phoneCallers).toBeLessThanOrEqual(6);
  });
});
