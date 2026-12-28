import { describe, expect, it } from 'vitest';
import { BLOW, CARRY, CHASE_CAM } from '../src/config';
import { momentScale } from '../src/core/moment';
import { BikeView } from '../src/render/BikeView';
import { Jolt } from '../src/render/jolt';
import { tumble } from '../src/render/tumble';
import type { RiderJoints } from '../src/render/BikeView';
import { sent } from '../src/sim/versus';
import * as THREE from 'three';

const HOWS = ['side', 'head', 'wheelie', 'turn'] as const;

// Leo, 28 December 2026: "做stunt action 攻擊對手無打擊感" (D-058).
describe('one rider hitting another is felt', () => {
  it('all but stops the world for an instant, longest for the hardest to bring off, and never for long', () => {
    const lost = (how: (typeof HOWS)[number]): number => {
      let s = 0;
      for (let t = 0; t < 1; t += 0.001) s += (1 - momentScale(t, BLOW[how])) * 0.001;
      return s;
    };
    expect(momentScale(0.02, BLOW.turn)).toBeLessThan(0.05);
    expect(lost('side')).toBeLessThan(lost('wheelie'));
    expect(lost('wheelie')).toBeLessThan(lost('turn'));
    expect(lost('turn')).toBeLessThan(0.25);
  });

  it('shakes the picture more than a wall does, and is over in half a second', () => {
    const run = (j: Jolt, s: number): number => {
      let most = 0;
      for (let i = 0; i < s * 120; i++) {
        j.update(1 / 120);
        most = Math.max(most, Math.abs(j.pitch), Math.abs(j.yaw), Math.abs(j.roll));
      }
      return most;
    };
    const j = new Jolt();
    j.shock(BLOW.turn.shock);
    const most = run(j, 0.3);
    expect(most).toBeGreaterThan(CHASE_CAM.jolt.most * 0.6);
    expect(most).toBeLessThanOrEqual(CHASE_CAM.shock.most);
    run(j, 0.3);
    expect(run(j, 0.2)).toBe(0);
  });

  it('sends them on the way they were hit, and away', () => {
    const way = sent({ curr: { x: 0, z: 0 }, motion: { vx: 0, vz: -8 } }, { curr: { x: 1, z: -1 } });
    expect(Math.hypot(way.x, way.z)).toBeCloseTo(1);
    expect(way.x).toBeGreaterThan(0);
    expect(way.z).toBeLessThan(0);
    // Dead ahead: out of the way, not on down the road under the wheels.
    const on = sent({ curr: { x: 0, z: 0 }, motion: { vx: 0, vz: -8 } }, { curr: { x: 0, z: -2 } });
    expect(Math.acos(-on.z)).toBeCloseTo(BLOW.aside);
    // On the very same spot, and standing: still somewhere, or nowhere, but never not a number.
    expect(sent({ curr: { x: 0, z: 0 }, motion: { vx: 0, vz: 0 } }, { curr: { x: 0, z: 0 } })).toEqual({ x: 0, z: 0 });
  });

  it('has the rider off, on the ground, and back in the saddle before they can ride again', () => {
    const at = (t: number) => tumble(t, 0.9, 1)!;
    expect(at(0)).toMatchObject({ out: 0, over: 0, loose: 0, back: 0 });
    expect(at(0).up).toBeCloseTo(0.9);
    expect(Math.max(...[0.1, 0.15, 0.2].map((t) => at(t).up))).toBeGreaterThan(1);
    expect(at(0.8).up).toBeCloseTo(BLOW.thrown.low);
    expect(at(0.8).out).toBeCloseTo(1);
    expect(at(BLOW.thrown.up - 1e-6).back).toBeCloseTo(1);
    expect(BLOW.thrown.up).toBeLessThan(CARRY.knockTime);
    expect(tumble(BLOW.thrown.up, 0.9)).toBeNull();
    expect(tumble(-1, 0.9)).toBeNull();
    for (let t = 0; t < BLOW.thrown.up; t += 0.02) expect(at(t).up).toBeGreaterThan(0.1);
  });

  it('is drawn: well clear of the bike the way they were thrown, then where they were', () => {
    const v = new BikeView();
    let hips = new THREE.Vector3();
    v.fine = { pose: (j: RiderJoints) => (hips = new THREE.Vector3().setFromMatrixPosition(j.hips)), tint: () => undefined, outfit: () => undefined };
    const s = { x: 5, y: 0, z: 7, heading: 0.4, lean: 0, steer: 0, odometer: 0 };
    v.update(s, 1 / 60, true);
    v.thrown(1, 0, BLOW.turn.far, BLOW.turn.high, 1);
    for (let i = 0; i < 48; i++) v.update(s, 1 / 60, false);
    expect(hips.x).toBeCloseTo(5 + BLOW.turn.far, 1);
    expect(hips.y).toBeCloseTo(BLOW.thrown.low, 1);
    for (let i = 0; i < 60; i++) v.update(s, 1 / 60, false);
    // As if nothing had happened: standing there, a foot down.
    const now = hips.clone();
    const other = new BikeView();
    other.fine = v.fine;
    for (let i = 0; i < 120; i++) other.update(s, 1 / 60, i === 0);
    expect(hips.distanceTo(now)).toBeLessThan(0.02);
  });
});
