import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX, type VehicleId } from '../src/config';
import { RIDE_MODELS, stopLamp } from '../src/slice/rides';

const any = { get: () => new THREE.MeshBasicMaterial(), has: () => true } as unknown as ReadonlyMap<string, THREE.Material>;
const lens = (f: THREE.Group): THREE.Mesh => f.children.find((o) => o.name === 'slice_taillamp') as THREE.Mesh;
const colours = (m: THREE.Mesh): number[][] => {
  const c = (m.geometry as THREE.BufferGeometry).getAttribute('color') as THREE.BufferAttribute;
  return Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)]);
};

// GFX-MAP, step 69: the lens on the player's own ride, which the camera is always behind, did not light when they braked.
describe('a bicycle\'s reflector', () => {
  it('gives no light of its own', () => {
    const { frame } = RIDE_MODELS.bicycle(any);
    const pos = lens(frame).geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) expect(pos.getY(i)).toBeGreaterThan(0.6);
  });
});

describe('the player\'s own tail lamp lights when they brake', () => {
  for (const id of ['bicycle', 'scooter', 'ebike', 'motorbike'] as VehicleId[])
    it(`${id}: the red only, and back again`, () => {
      const { frame } = RIDE_MODELS[id](any);
      const before = colours(lens(frame));
      const shared = lens(frame).geometry;
      const lamp = stopLamp(frame);
      lamp(false);
      expect(lens(frame).geometry).toBe(shared);
      lamp(true);
      // Others (a row outside a shop) are made from the same shape: theirs stays as it was.
      expect(lens(frame).geometry).not.toBe(shared);
      let lit = 0;
      colours(lens(frame)).forEach((c, i) => {
        const was = before[i]!;
        const red = was[0]! > 3 * was[1]! && was[0]! > 3 * was[2]!;
        if (red) lit++;
        GFX.brake.lens.forEach((k, j) => expect(c[j]).toBeCloseTo(was[j]! * (red ? k : 1), 4));
      });
      expect(lit).toBeGreaterThan(0);
      lamp(false);
      colours(lens(frame)).forEach((c, i) => c.forEach((v, j) => expect(v).toBeCloseTo(before[i]![j]!, 5)));
    });
});
