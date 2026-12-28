import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { RIDES } from '../src/render/rides';
import { Kit, type Packed } from '../src/slice/kit';
import { chainLoop, plainer, turned } from '../src/slice/machinery';
import { SHAPES } from '../src/slice/playerRides';

const IDS = ['bicycle', 'scooter', 'ebike', 'motorbike'] as const;
const made = (build: (k: Kit) => void): Packed[] => {
  const k = new Kit();
  build(k);
  return k.pack(false);
};
const corners = (p: readonly Packed[]): THREE.Vector3[] => p.flatMap((o) => Array.from({ length: o.position.length / 3 }, (_, i) => new THREE.Vector3(o.position[i * 3], o.position[i * 3 + 1], o.position[i * 3 + 2])));
const tris = (p: readonly Packed[]): number => corners(p).length / 3;
const most = (n: readonly number[]): number => n.reduce((a, b) => Math.max(a, b), -Infinity);
const least = (n: readonly number[]): number => -most(n.map((q) => -q));
const near = (at: THREE.Vector3[], x: number, y: number, z: number): number => least(at.map((q) => Math.hypot(q.x - x, q.y - y, q.z - z)));

describe("the player's rides, remade (Leo, 24 Dec: the old model was still there)", () => {
  for (const id of IDS)
    describe(id, () => {
      const s = SHAPES[id];
      const ride = RIDES[id];
      const [frame, fork, wheel] = [made(s.frame), made(s.fork), made(s.wheel)];
      const crank = s.crank ? made(s.crank) : [];

      it('fits the rider as before: grips, saddle, axles and pedals are where they were', () => {
        for (const x of [-1, 1]) expect(near(corners(fork), x * ride.grip.x, ride.grip.y, ride.grip.z)).toBeLessThan(0.05);
        const r = most(corners(wheel).map((q) => Math.hypot(q.y, q.z)));
        expect(Math.abs(r - ride.wheelRadius)).toBeLessThan(0.006);
        // Something holds each axle.
        for (const [part, z] of [[fork, ride.axleZ], [frame, ride.rearZ]] as const) expect(Math.min(...[-1, 1].flatMap((x) => [0.05, 0.07, 0.1].map((w) => near(corners(part), x * w, ride.wheelRadius, z))))).toBeLessThan(0.035);
        if (ride.pedal) {
          expect(s.crankAt).toEqual([0, ride.pedal.y, ride.pedal.z]);
          for (const x of [-1, 1]) expect(near(corners(crank), x * ride.foot.x, 0, -x * ride.pedal.r)).toBeLessThan(0.06);
        }
      });

      it('is made of far more than tubes and blocks, and no more than a street can carry', () => {
        const all = tris(frame) + tris(fork) + 2 * tris(wheel) + tris(crank);
        expect(all).toBeGreaterThan(id === 'scooter' ? 14000 : 30000);
        expect(all).toBeLessThan(140000);
        for (const p of [frame, fork, wheel, crank]) expect(corners(p).every((q) => Number.isFinite(q.x + q.y + q.z))).toBe(true);
      });

      it('knows which way every face looks (one that does not comes out as a white glare)', () => {
        for (const p of [frame, fork, wheel, crank]) for (const o of p) {
          let bad = 0;
          for (let i = 0; i < o.normal.length; i += 3) if (Math.hypot(o.normal[i]!, o.normal[i + 1]!, o.normal[i + 2]!) < 0.9) bad++;
          expect(bad, o.name).toBe(0);
        }
      });

      it('has a plainer form for whoever leaves one at the kerb: the same size, under half the corners', () => {
        const plain = [s.frame, s.fork].map((f) => made((k) => plainer(() => f(k))));
        expect(tris(plain.flat())).toBeLessThan(0.5 * (tris(frame) + tris(fork)));
        const size = (p: readonly Packed[]): number[] => { const at = corners(p); return [most(at.map((q) => q.x)), most(at.map((q) => q.y)), most(at.map((q) => q.z)), least(at.map((q) => q.z))]; };
        size(plain[0]!).forEach((q, i) => expect(q).toBeCloseTo(size(frame)[i]!, 1));
        // ... and what is ridden is untouched by it.
        expect(tris(made(s.fork))).toBe(tris(fork));
      });

      it('has nothing under the road', () => {
        for (const p of [frame, fork]) expect(least(corners(p).map((q) => q.y))).toBeGreaterThan(-0.005);
      });

      it('has a red lamp behind, for braking, and a white one before', () => {
        expect(frame.some((p) => p.name === 'taillamp')).toBe(true);
        expect(fork.some((p) => p.name === 'headlamp')).toBe(true);
      });
    });

  it('the electric bicycle is a machine of its own, not the bicycle painted red', () => {
    const [a, b] = [made(SHAPES.bicycle.frame), made(SHAPES.ebike.frame)].map((p) => corners(p.filter((o) => o.name === 'ridePaint')).length);
    expect(Math.abs(a! - b!)).toBeGreaterThan(500);
    expect(made(SHAPES.bicycle.fork).some((p) => p.name === 'cane')).toBe(true);
    expect(made(SHAPES.ebike.fork).some((p) => p.name === 'cane')).toBe(false);
  });
});

describe('machinery', () => {
  it('a turned thing faces outwards all round', () => {
    const k = new Kit();
    turned(k, 'alloy', [0, 0, 0], [1, 0, 0], [[0, 0], [0.1, 0], [0.1, 0.2], [0, 0.2]], 0xffffff, 24);
    const g = k.pack(false)[0]!;
    const at = (a: ArrayLike<number>, i: number): THREE.Vector3 => new THREE.Vector3(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]);
    for (let i = 0; i < g.position.length / 3; i += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => at(g.position, i + q));
      const face = b!.clone().sub(a!).cross(c!.clone().sub(a!));
      if (face.length() < 1e-9) continue;
      const mid = a!.clone().add(b!).add(c!).divideScalar(3).sub(new THREE.Vector3(0.1, 0, 0));
      expect(face.dot(mid)).toBeGreaterThan(0);
      expect(face.dot(at(g.normal, i))).toBeGreaterThan(0);
    }
  });

  it('a chain runs round both wheels in links of one length', () => {
    const at = chainLoop([0.31, 0.04, 0.09], [0.34, 0.52, 0.037], 0.0127);
    expect(at.length).toBeGreaterThan(90);
    const step = at.map((p, i) => Math.hypot(p[0] - at[(i + 1) % at.length]![0], p[1] - at[(i + 1) % at.length]![1]));
    expect(Math.max(...step) - Math.min(...step)).toBeLessThan(0.002);
  });
});
