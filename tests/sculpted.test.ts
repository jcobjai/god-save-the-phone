import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CREATORS, TRAFFIC_MODEL } from '../src/config';
import { Fleet } from '../src/render/Fleet';
import { BUILDS, GLASS, kindOf, PAINT, roadWheel } from '../src/render/vehicles';
import { sculpture, seatsTaken, vehicleLights } from '../src/slice/fleet';
import { readBike, readSculpted, readSprayer } from '../src/slice/sculpted';

const dir = `${__dirname}/../public/assets/vehicles/`;
const raw = gunzipSync(readFileSync(`${dir}fleet.bin`));
const head = JSON.parse(readFileSync(`${dir}fleet.json`, 'utf8'));
const blob = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer;
const fleet = readSculpted(head, blob);
const tris = (g: THREE.BufferGeometry): number => g.index!.count / 3;
const KINDS = BUILDS;
const wheel = (b: (typeof BUILDS)[number]) => TRAFFIC_MODEL.kinds[kindOf(b)].wheel;

describe('sculpted vehicles (VEHICLES-REAL)', () => {
  it('are all there is on the road, inside their polygon bands', () => {
    expect([...fleet.keys()].sort()).toEqual([...BUILDS].sort());
    for (const b of KINDS) {
      const s = fleet.get(b)!;
      const wheels = (4 * roadWheel(wheel(b).rim).getAttribute('position').count) / 3;
      expect([...s.fine.values()].reduce((n, g) => n + tris(g), 0), b).toBeLessThan(b === 'bus' ? 45_000 : 33_000);
      expect(tris(s.near) + wheels, b).toBeLessThanOrEqual(['bus', 'truck', 'patrol'].includes(b) ? 4200 : 3000);
      // The Patrol's squares are cut into its paint, and there are never many of its cars.
      expect(tris(s.far), b).toBeLessThanOrEqual(b === 'patrol' ? 1200 : 800);
    }
  });

  it('fit the size the rules use, at every distance, with no broken corners', () => {
    for (const b of KINDS) {
      const s = fleet.get(b)!;
      const k = TRAFFIC_MODEL.kinds[kindOf(b)];
      for (const [name, g] of [...s.fine, ['near', s.near], ['far', s.far]] as [string, THREE.BufferGeometry][]) {
        const p = g.getAttribute('position').array as Float32Array;
        const n = g.getAttribute('normal').array as Float32Array;
        let bad = 0;
        for (let i = 0; i < n.length; i += 3) {
          const l = Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!);
          if (!(Math.abs(l - 1) < 1e-3) || !Number.isFinite(p[i]! + p[i + 1]! + p[i + 2]!)) bad++;
        }
        expect(bad, `${b} ${name}`).toBe(0);
        let most = 0;
        for (const i of g.index!.array) most = Math.max(most, i);
        expect(most, `${b} ${name}`).toBeLessThan(p.length / 3);
      }
      const paint = new THREE.Box3().setFromBufferAttribute(s.fine.get('fleetPaint')!.getAttribute('position') as THREE.BufferAttribute);
      for (const g of [s.near, s.far]) {
        const box = new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
        expect(box.max.z - box.min.z, b).toBeLessThan(k.length + 0.3);
        expect(box.max.z - box.min.z, b).toBeGreaterThan(k.length - 0.15);
        expect(box.max.x, b).toBeLessThan(k.width / 2 + 0.45);
        expect(box.max.y, b).toBeLessThan(k.height + TRAFFIC_MODEL.clearance + 0.35);
        // The same outline as the detailed one, so nothing jumps as one gives way to the other.
        expect(Math.abs(box.min.z - paint.min.z), b).toBeLessThan(0.12);
        expect(Math.abs(box.max.z - paint.max.z), b).toBeLessThan(0.12);
        const flags = new Set<number>();
        const tile = g.getAttribute('aTile');
        for (let i = 0; i < tile.count; i++) flags.add(tile.getY(i));
        expect(flags.has(PAINT) && flags.has(GLASS), b).toBe(true);
      }
    }
  });

  it('seat the driver on the right, behind the front axle, and stand the wheels inside the body', () => {
    for (const b of KINDS) {
      const s = fleet.get(b)!;
      const k = TRAFFIC_MODEL.kinds[kindOf(b)];
      expect(s.seat.x, b).toBeGreaterThan(0.3);
      expect(s.seat.z, b).toBeLessThan(0.1);
      expect(s.track + TRAFFIC_MODEL.wheelHalf, b).toBeLessThanOrEqual(k.width / 2 + 0.02);
      expect(s.plates.some(([n]) => n === 'front') && s.plates.some(([n]) => n === 'back'), b).toBe(true);
    }
  });

  it('take the place of the plain models, with the wheels where the detailed ones are', () => {
    const f = new Fleet(2);
    f.use(fleet);
    const camera = new THREE.PerspectiveCamera(60, 1.6, 0.2, 2000);
    camera.position.set(0, 2, 20);
    f.begin(camera);
    f.add('b', 'bus', 0, 0, 0, 0, 0xffffff);
    f.end();
    const mesh = (n: string): THREE.InstancedMesh => f.root.children.find((c) => c.name === n) as THREE.InstancedMesh;
    expect(mesh('fleet_bus_near').geometry).toBe(fleet.get('bus')!.near);
    const m = new THREE.Matrix4();
    mesh('fleet_wheel_steel').getMatrixAt(0, m);
    const r = TRAFFIC_MODEL.kinds.bus.wheel.radius;
    // Its outer face is where the detailed wheel's is.
    expect(m.elements[12]! + r * 0.31).toBeCloseTo(fleet.get('bus')!.track + TRAFFIC_MODEL.wheelHalf, 5);
  });

  it('have seats on both decks of the bus for people to be in, heads under the ceiling, none on another (merged with GFX-MAP, step 234)', () => {
    const { riders } = fleet.get('bus')!;
    expect(riders.length).toBeGreaterThan(20);
    for (const s of riders) {
      expect(Math.abs(s.x) + 0.25).toBeLessThan(1.25);
      const low = s.hip < 2.4;
      expect(s.hip + 0.84 * 1.05).toBeLessThan(low ? 2.29 : 3.97);
      for (const o of riders) if (o !== s && Math.abs(o.hip - s.hip) < 1) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThan(0.6);
    }
    for (let n = 0; n < 10; n++) {
      const who = seatsTaken(riders, n);
      expect(who.length).toBeGreaterThan(0);
      expect(who.length).toBeLessThanOrEqual(TRAFFIC_MODEL.riders.most);
      expect(seatsTaken(riders, n)).toEqual(who);
    }
    expect(fleet.get('cab')!.riders).toEqual([]);
  });

  it('have the lamps the night lights: head, tail and, in the bus, the windows', () => {
    const mats = new Map<string, THREE.Material>(['amber', 'beaconBlue', 'beaconRed', 'cabinLight', 'carGlass', 'chrome', 'fleetPaint', 'glassware', 'headlamp', 'hire', 'mirror', 'trim', 'busAd', 'plateAR', 'plateBR', 'plateCR', 'plateAF', 'plateBF', 'plateCF'].map((n) => [n, new THREE.MeshStandardMaterial()]));
    vehicleLights(mats);
    for (const b of KINDS) {
      const parts = new Map(sculpture(b, fleet.get(b)!, mats).children.map((m) => [m.name, m as THREE.Mesh]));
      const front = parts.get('slice_frontlamp')!.geometry;
      for (const i of front.index!.array) expect(front.getAttribute('position').getZ(i)).toBeLessThan(0);
      const lens = parts.get('slice_taillamp')!.geometry.getAttribute('color');
      expect(lens.getX(0)).toBeGreaterThan(lens.getY(0) * 5);
      expect(parts.has('slice_busGlow')).toBe(b === 'bus');
    }
  });

  it('come with the Patrol motorbike and Ned\'s hand sprayer', () => {
    const bike = readBike(head, blob);
    const box = (gs: Iterable<THREE.BufferGeometry>): THREE.Box3 => {
      const b = new THREE.Box3();
      for (const g of gs) b.union(new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute));
      return b;
    };
    const sum = (gs: Iterable<THREE.BufferGeometry>): number => [...gs].reduce((n, g) => n + tris(g), 0);
    expect(sum(bike.fine.values())).toBeLessThan(36_000);
    expect(sum(bike.wheel.values())).toBeLessThan(4000);
    expect(tris(bike.near)).toBeLessThan(4600);
    expect(tris(bike.far)).toBeLessThan(1300);
    // Wheels are about their own middles, and stand on the ground at each end.
    const w = box(bike.wheel.values());
    expect(Math.abs(w.max.y + w.min.y)).toBeLessThan(0.02);
    expect(w.max.y).toBeCloseTo(bike.radius, 1);
    expect(bike.axles[0]).toBeLessThan(-0.6);
    expect(bike.axles[1]).toBeGreaterThan(0.6);
    // One outline at every distance.
    const [a, b] = [box(bike.fine.values()), box([bike.near])];
    expect(Math.abs(a.min.z - b.min.z)).toBeLessThan(0.12);
    expect(Math.abs(a.max.z - b.max.z)).toBeLessThan(0.12);
    expect(bike.fine.has('beaconBlue')).toBe(true);
    const s = box([readSprayer(head, blob)]);
    expect(s.max.y - s.min.y).toBeGreaterThan(0.25);
    expect(s.max.y - s.min.y).toBeLessThan(0.4);
    expect(-s.min.z).toBeCloseTo(CREATORS.mark.nozzle.along, 1);
  });
});
