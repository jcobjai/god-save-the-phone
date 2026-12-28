import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DAYNIGHT, EFFECTS, type VehicleId } from '../src/config';
import { MovingCoronas } from '../src/render/Effects';
import { RIDES, lampAt } from '../src/render/rides';
import { Kit } from '../src/slice/kit';
import { SHAPES } from '../src/slice/playerRides';

/** Stands in for every material: the shapes are what is looked at. */
const any = { get: () => new THREE.MeshBasicMaterial(), has: () => true } as unknown as ReadonlyMap<string, THREE.Material>;
/** The rides as they are ridden (made over in step 632). */
const made = (f: (k: Kit) => void): THREE.Group => {
  const k = new Kit();
  f(k);
  return k.build(any);
};
const ride = (id: VehicleId): { frame: THREE.Group; fork: THREE.Group } => ({ frame: made(SHAPES[id].frame), fork: made(SHAPES[id].fork) });
const middle = (g: THREE.Group, name: string): THREE.Vector3 => {
  const m = g.children.find((o) => o.name === `slice_${name}`) as THREE.Mesh;
  return new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position') as THREE.BufferAttribute).getCenter(new THREE.Vector3());
};

// GFX-MAP, step 66: the glow of the player's lamps was put where a moped has them, whatever they rode: on a bicycle a red
// ball hung in the air behind the back wheel.
describe('the glow of a ride\'s lamps is at its lamps', () => {
  for (const id of ['bicycle', 'scooter', 'ebike', 'motorbike'] as VehicleId[])
    it(id, () => {
      const p = ride(id);
      const { tail, head } = RIDES[id].lamps;
      const lens = middle(p.frame, 'taillamp');
      expect(Math.abs(tail[1] - lens.z)).toBeLessThan(0.06);
      expect(Math.abs(tail[0] - lens.y)).toBeLessThan(id === 'ebike' || id === 'bicycle' ? 0.06 : 0.08);
      const front = middle(p.fork, 'headlamp');
      expect(Math.abs(head[1] - (front.z + RIDES[id].forkZ))).toBeLessThan(0.1);
      expect(Math.abs(head[0] - front.y)).toBeLessThan(0.12);
    });
  it('and the light it throws starts ahead of all of it, so no basket is burnt white', () => {
    for (const id of ['bicycle', 'scooter', 'ebike', 'motorbike'] as VehicleId[]) {
      const nose = new THREE.Box3().setFromObject(ride(id).fork).min.z + RIDES[id].forkZ;
      expect(DAYNIGHT.headlight.ahead, id).toBeGreaterThan(-nose + 0.1);
    }
  });
  it('lights the road some way ahead, not a burnt patch under the front wheel (step 165)', () => {
    // What a spot light leaves on flat ground `d` m on from it, as three works it out.
    const H = DAYNIGHT.headlight;
    const on = (d: number): number => {
      const [ax, ay] = [14 - H.ahead, H.aim - H.height];
      const l = Math.hypot(d, H.height);
      const cos = (d * ax - H.height * ay) / (l * Math.hypot(ax, ay));
      const [c0, c1] = [Math.cos(H.angle), Math.cos(H.angle * (1 - H.penumbra))];
      const t = Math.min(1, Math.max(0, (cos - c0) / (c1 - c0)));
      return (H.intensity * t * t * (3 - 2 * t) * Math.max(0, 1 - (l / H.distance) ** 4) ** 2 * (H.height / l)) / l ** H.decay;
    };
    const most = Array.from({ length: 60 }, (_, i) => 0.5 + i * 0.25).reduce((a, b) => (on(a) > on(b) ? a : b));
    expect(most).toBeGreaterThan(3);
    // Pale paint in it stays under white (it was 19), and ten metres on there is still something to see by.
    expect(on(most)).toBeLessThan(5);
    expect(on(10)).toBeGreaterThan(on(most) * 0.15);
  });
  it('and no bigger than such a lamp makes: a bicycle\'s is not a car\'s (step 73)', () => {
    for (const id of ['bicycle', 'scooter', 'ebike'] as VehicleId[]) expect(RIDES[id].lamps.glow, id).toBeLessThanOrEqual(0.5);
    expect(RIDES.motorbike.lamps.glow).toBeGreaterThan(RIDES.bicycle.lamps.glow);
    const c = new MovingCoronas(4);
    c.begin();
    c.tail(0, 1, 0, 0, 1, false, 0.5);
    expect((c.points.geometry.getAttribute('aSize') as THREE.BufferAttribute).getX(0)).toBeCloseTo(EFFECTS.corona.tail / 2, 5);
  });
  it('and goes with the ride as it turns and leans', () => {
    const out = { x: 0, y: 0, z: 0 };
    lampAt(out, 10, 1, 20, 0, 0, [0.7, 0.8]);
    expect([out.x, out.y, out.z].map((v) => +v.toFixed(3))).toEqual([10, 1.7, 20.8]); // facing north, the tail is south
    lampAt(out, 10, 1, 20, Math.PI / 2, 0, [0.7, 0.8]);
    expect([out.x, out.z].map((v) => +v.toFixed(3))).toEqual([9.2, 20]);
    lampAt(out, 0, 0, 0, 0, 0.5, [0.7, 0.8]); // leaning right, facing north: to the east and lower
    expect(out.x).toBeCloseTo(0.7 * Math.sin(0.5), 5);
    expect(out.y).toBeCloseTo(0.7 * Math.cos(0.5), 5);
  });
});
