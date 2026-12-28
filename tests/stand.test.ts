import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RIDER_STOP } from '../src/config';
import { BikeView } from '../src/render/BikeView';
import { blankPose } from '../src/render/Figures';
import { Stand, armsTo, plantLeg } from '../src/render/stand';
import { BODY } from '../src/render/bodyKit';

// GFX-MAP, step 215: at a standstill everybody on two wheels sat with both feet up, balanced on nothing.
describe('a foot on the ground', () => {
  it('goes down as the ride stops and comes up as it goes, neither at once', () => {
    const s = new Stand();
    s.step(1 / 60, 8);
    expect(s.down).toBe(0);
    let most = 0;
    for (let i = 0; i < 60; i++) {
      const was = s.down;
      s.step(1 / 60, 0);
      most = Math.max(most, s.down - was);
    }
    expect(s.down).toBe(1);
    expect(most).toBeLessThan(0.2);
    // Creeping does not make it dither.
    s.step(1 / 60, (RIDER_STOP.from + RIDER_STOP.to) / 2);
    expect(s.down).toBe(1);
    for (let i = 0; i < 60; i++) s.step(1 / 60, 4);
    expect(s.down).toBe(0);
  });
  it('reaches the ground from any seat, once the rider is off it', () => {
    for (const hip of [0.85, 0.86, 1.02, 1.1]) {
      const p = plantLeg(hip, 1);
      const foot = p.hip - Math.cos(p.out) * (BODY.thigh + BODY.shin);
      expect(foot, `${hip}`).toBeGreaterThan(-0.02);
      expect(foot, `${hip}`).toBeLessThan(0.03);
      expect(plantLeg(hip, 0).hip).toBe(hip);
    }
  });
  it('leaves the hands on the bars', () => {
    const pose = { ...blankPose(), hip: 0.8, lean: 0.2 };
    armsTo(pose, 0, 1, { y: 1.0, z: -0.45 });
    const at = (a: number, len: number): [number, number] => [Math.sin(a - pose.lean) * len, -Math.cos(a - pose.lean) * len];
    const [ux, uy] = at(pose.armL, BODY.upperArm);
    const [fx, fy] = at(pose.armL + pose.elbowL, BODY.foreArm);
    expect(-0.5 * Math.sin(0.2) - ux - fx).toBeCloseTo(-0.45, 2);
    expect(0.8 + 0.5 * Math.cos(0.2) + uy + fy).toBeCloseTo(1.0, 2);
    expect(pose.elbowL).toBeGreaterThan(0);
    expect(pose.armR).toBe(pose.armL);
  });
  it("is the player's left one, beside the bike, and the other stays on the pedal", () => {
    const v = new BikeView('ebike');
    const snap = { x: 0, y: 0, z: 0, heading: 0, lean: 0, steer: 0, odometer: 0 };
    const soles = (): THREE.Vector3[] => {
      v.root.updateMatrixWorld(true);
      return v.feet();
    };
    let o = 0;
    for (let i = 0; i < 60; i++) v.update({ ...snap, odometer: (o += 0.1) }, 1 / 60, i === 0);
    const [ridingL] = soles();
    expect(ridingL!.y).toBeGreaterThan(0.1);
    for (let i = 0; i < 90; i++) v.update({ ...snap, odometer: o }, 1 / 60, false);
    const [l, r] = soles();
    expect(l!.y).toBeGreaterThan(-0.02);
    expect(l!.y).toBeLessThan(0.05);
    expect(l!.x).toBeLessThan(-0.18);
    expect(r!.y).toBeGreaterThan(0.1);
  });
});
