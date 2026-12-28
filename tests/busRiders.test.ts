import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TRAFFIC_MODEL } from '../src/config';
import { Fleet } from '../src/render/Fleet';
import { BUS_WINDOWS, busSeats, ridersOf, seatOf } from '../src/slice/fleet';

// GFX-MAP, step 234: a bus had a driver and nobody else aboard.
describe('who is on the bus', () => {
  const { length, width } = TRAFFIC_MODEL.kinds.bus;
  it('has seats on both decks, inside it, and none on top of another', () => {
    const seats = busSeats();
    expect(new Set(seats.map((s) => s.hip)).size).toBe(2);
    for (const s of seats) {
      expect(Math.abs(s.x) + 0.25).toBeLessThan(width / 2);
      expect(Math.abs(s.z) + 0.3).toBeLessThan(length / 2);
    }
    for (const a of seats) for (const b of seats) if (a !== b && a.hip === b.hip) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6);
  });
  it('whoever sits there, the driver too, has their face at a window and their head under the ceiling', () => {
    const tall = [0.93, 1.05]; // of a figure, as pedOutfit makes them
    for (const s of [...busSeats(), seatOf('bus')]) {
      const deck = BUS_WINDOWS[s.hip < 2.4 ? 0 : 1];
      for (const t of tall) {
        const face = s.hip + 0.66 * t;
        expect(face).toBeGreaterThan(deck.from + 0.15);
        expect(face).toBeLessThan(deck.to - 0.1);
        expect(s.hip + 0.84 * t).toBeLessThan(deck.ceiling);
      }
    }
  });
  it('some of them taken, on both decks, never more than there is room to draw; not the same on every bus, always the same on one', () => {
    const seen = new Set<string>();
    let upstairs = 0;
    for (let n = 0; n < 20; n++) {
      const who = ridersOf('bus', n);
      expect(who.length).toBeGreaterThan(0);
      expect(who.length).toBeLessThanOrEqual(TRAFFIC_MODEL.riders.most);
      expect(ridersOf('bus', n)).toEqual(who);
      seen.add(who.map((s) => s.i).join());
      if (who.some((s) => s.hip > 2.5) && who.some((s) => s.hip < 2.5)) upstairs++;
    }
    expect(seen.size).toBeGreaterThan(15);
    expect(upstairs).toBeGreaterThan(12);
    expect(ridersOf('car', 3)).toEqual([]);
  });
  it('each is put in their own seat of a detailed bus, wherever it stands', () => {
    const f = new Fleet(2);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.2, 2000);
    camera.position.set(0, 2, 20);
    f.fine = { reach: 38, band: 4, begin: () => {}, put: () => {}, putMoped: () => false, hasMoped: false, seat: () => ({ x: 0, z: 0, hip: 0 }), riders: () => [{ i: 5, x: 0.5, z: 2, hip: 3 }], end: () => {} };
    const got: [string, number, THREE.Vector3, number][] = [];
    f.rider = (id, i, base, hip) => void got.push([id, i, new THREE.Vector3().setFromMatrixPosition(base), hip]);
    f.begin(camera);
    f.add('c7', 'bus', 1, 0, 0, Math.PI, 0xff0000);
    f.end();
    expect(got).toHaveLength(1);
    expect(got[0]!.slice(0, 2)).toEqual(['c7', 5]);
    expect(got[0]![2].x).toBeCloseTo(0.5, 3);
    expect(got[0]![2].z).toBeCloseTo(-2, 3);
    expect(got[0]![3]).toBe(3);
  });
});
