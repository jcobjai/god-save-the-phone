import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RIDES } from '../src/render/rides';

const box = (o: THREE.BufferGeometry): THREE.Box3 => {
  o.computeBoundingBox();
  return o.boundingBox!;
};

// The detailed model (`src/slice/rides.ts`) paints its own textures and needs a page: it is looked at in the browser.
describe('the e-bike is an electric bicycle (VEH-EBIKE, D-029)', () => {
  it('is pedalled, and sat on as a bicycle is', () => {
    expect(RIDES.ebike.pedal).toBeDefined();
    expect(RIDES.ebike.wheelRadius).toBeCloseTo(RIDES.bicycle.wheelRadius, 2);
    expect(RIDES.ebike.hip.y).toBeGreaterThan(0.95);
  });

  it('is as narrow as a bicycle: no cowl, no leg shield', () => {
    const far = box(RIDES.ebike.frame());
    expect(far.max.x - far.min.x).toBeLessThan(0.3);
  });

  it('has no wicker basket on the front, as the detailed one has none', () => {
    // The basket is 60 or so corners of straw on the bicycle's fork; the e-bike's fork is that fork without them.
    const count = (g: THREE.BufferGeometry): number => g.getAttribute('position').count;
    expect(count(RIDES.bicycle.fork()) - count(RIDES.ebike.fork())).toBeGreaterThan(40);
  });

  it('is not the bicycle with another name: it carries a battery', () => {
    const count = (g: THREE.BufferGeometry): number => g.getAttribute('position').count;
    expect(count(RIDES.ebike.frame())).toBeGreaterThan(count(RIDES.bicycle.frame()));
  });
});

describe('the e-bike is pedalled at a rate a person could keep up (VEH-EBIKE)', () => {
  it('turns the cranks under 130 times a minute flat out, and the bicycle no faster than before', async () => {
    const { PEDAL_GEAR, VEHICLES, BIKE } = await import('../src/config');
    const rpm = (id: 'bicycle' | 'ebike'): number => {
      const top = (VEHICLES[id].tuning as { maxSpeed?: number }).maxSpeed ?? BIKE.maxSpeed;
      return ((RIDES[id].pedal!.gear * top) / (2 * Math.PI)) * 60;
    };
    expect(RIDES.bicycle.pedal!.gear).toBe(PEDAL_GEAR.bicycle);
    expect(PEDAL_GEAR.bicycle).toBe(1.4);
    expect(rpm('ebike')).toBeLessThan(130);
    expect(rpm('ebike')).toBeGreaterThan(70);
  });
});
