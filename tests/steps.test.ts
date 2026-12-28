import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { BIKE, GFX, SIM, SOLIDS } from '../src/config';
import { bodyRect } from '../src/map/fitRect';
import { porticoDepth } from '../src/map/porticoLights';
import { ReachGrid } from '../src/map/reach';
import { churchFlights, porticoPosts, stepSlabs, stepTops, stepped, stepsAt } from '../src/map/steps';
import type { CollisionData } from '../src/map/types';
import { PhysicsWorld, RAPIER } from '../src/physics/PhysicsWorld';
import { Bike } from '../src/sim/Bike';
import { NEUTRAL_INPUT } from '../src/sim/bikeModel';
import { Kit } from '../src/slice/kit';
import { church } from '../src/slice/landmarks';
import { NAV } from './harness';

// GFX-MAP, step 724: the map was flat but for its kerbs. The church's portico is up three steps now, and one can ride in under it.
const collision = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const met = stepped(collision, NAV);
const [c, m] = ['church', 'market'].map((id) => NAV.landmarks!.find((l) => l.id === id)!);
const r = bodyRect(c!.ring!, [m!.x, m!.z]);
const at = (x: number, z: number): [number, number] => [r.c[0] + r.u[0] * x - r.u[1] * z, r.c[1] + r.u[1] * x + r.u[0] * z];
const F = churchFlights(r.L, r.W, NAV.kerbHeight);
const floor = F.portico.at(-1)!.y;
const front = r.L / 2;

describe('the steps of the church', () => {
  it('are no higher each than a kerb, or hardly', () => {
    for (const f of [F.portico, F.door]) f.reduce((was, t) => (expect(t.y - was).toBeGreaterThan(0.1), expect(t.y - was).toBeLessThan(0.17), t.y), NAV.kerbHeight);
    const on = stepsAt(NAV);
    expect(on(...at(front - 3, 0))).toBeCloseTo(floor);
    expect(on(...at(front + GFX.steps.portico.out + 0.1, 0))).toBeCloseTo(floor - GFX.steps.portico.rise);
    expect(on(...at(front + 4, 0))).toBe(0);
    expect(stepSlabs(NAV)).toHaveLength(6);
  });
  it('are drawn where they are solid', () => {
    const k = new Kit();
    church(k, new Map(['lmk:clock', 'lmk:leadSq', 'lmk:leadSqLit'].map((n) => [n, new THREE.MeshBasicMaterial()])), r.L, r.W, r.wings);
    const names = k.pack(false).map((p) => p.name);
    const g = k.build(new Map(names.map((n) => [n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
    const top = (x: number, z: number): number => new THREE.Raycaster(new THREE.Vector3(x, 1.6, z), new THREE.Vector3(0, -1, 0)).intersectObjects(g.children)[0]?.point.y ?? 0;
    for (const [x, z] of [[front - 3, 0], [front + 0.2, 1], [front + 0.6, -1], [front + 1, 2], [front - 3, r.W / 2 + 0.5], [front - 3, -r.W / 2 - 0.9], [-front - 0.7, 0], [-front - 1.4, 0.4], [-front - 1.8, -0.4], [front + 1.6, 0]] as const)
      expect(top(x, z), `${x} ${z}`).toBeCloseTo(stepsAt(NAV)(...at(x, z)), 1);
    // What stands on it is solid: a pier, a column, each its own.
    const { piers, columns } = porticoPosts(r.L, r.W);
    const across = (x: number, z: number, dx: number, dz: number): number => new THREE.Raycaster(new THREE.Vector3(x + dx * 3, floor + 1, z + dz * 3), new THREE.Vector3(-dx, 0, -dz)).intersectObjects(g.children)[0]!.point.distanceTo(new THREE.Vector3(x, floor + 1, z));
    for (const [x, z, , hz] of piers.filter((p) => p[0] > front - 1)) expect(Math.abs(across(x, z, 0, Math.sign(z)) - hz)).toBeLessThan(0.15);
    for (const [x, z, q] of columns) expect(Math.abs(across(x, z, 1, 0) - q)).toBeLessThan(0.25);
  });
  it('can be ridden round, in between the columns and out at the side, and cut nothing off', () => {
    const [was, is] = [new ReachGrid(NAV, collision), new ReachGrid(NAV, met)];
    expect(was.has(...at(front - 3, 0))).toBe(false);
    for (const z of [0, r.W / 3, -r.W / 3]) for (const x of [front - 3, front - 0.6, front + 1]) expect(is.has(...at(x, z)), `${x} ${z}`).toBe(true);
    for (const s of [-1, 1]) expect(is.has(...at(front - 3.4, s * (r.W / 2 + 0.2)))).toBe(true);
    let lost = 0;
    for (let i = 0; i < was.cells.length; i++) if (was.cells[i] === 2 && is.cells[i] !== 2) lost++;
    expect(lost).toBeLessThan(12);
    // Not into the church itself.
    expect(is.has(...at(front - porticoDepth(r.L) - 3, 0))).toBe(false);
  });
  it('have nobody walking through them, and nothing stood in them', () => {
    const on = stepsAt(NAV);
    for (const e of NAV.pavements.edges)
      for (let i = 0; i + 1 < e.points.length; i++) {
        const [a, b] = [e.points[i]!, e.points[i + 1]!];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let s = 0; s <= len; s += 0.4) for (const side of [-1.6, 0, 1.6]) {
          const [x, z] = [a[0] + ((b[0] - a[0]) * s) / len - ((b[1] - a[1]) / len) * side, a[1] + ((b[1] - a[1]) * s) / len + ((b[0] - a[0]) / len) * side];
          expect(on(x, z), `${x.toFixed(1)} ${z.toFixed(1)}`).toBe(0);
        }
      }
    for (const p of NAV.props) expect(on(p.x, p.z), p.type).toBe(0);
    for (const [x, z] of (NAV.tactile ?? []).map((t) => [(t as unknown as { x: number }).x ?? 0, (t as unknown as { z: number }).z ?? 0] as const)) expect(on(x, z)).toBe(0);
  });
});

describe('the bike on them', () => {
  let physics: PhysicsWorld;
  beforeAll(async () => {
    physics = await PhysicsWorld.create(1 / SIM.hz);
    const G = (BIKE.groundGroup << 16) | 0xffff;
    physics.world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, NAV.kerbHeight - 1, 0).setCollisionGroups(G));
    const tops = new Float32Array(stepTops(NAV));
    physics.world.createCollider(RAPIER.ColliderDesc.trimesh(tops, new Uint32Array(tops.length / 3).map((_, i) => i)).setCollisionGroups(G));
    for (const w of met.walls.filter((q) => ['church', 'pier', 'column'].includes(q.hand ?? ''))) {
      const [v, idx]: [number[], number[]] = [[], []];
      for (let i = 0; i < w.ring.length; i += 2) {
        const [ax, az, bx, bz] = [w.ring[i]!, w.ring[i + 1]!, w.ring[(i + 2) % w.ring.length]!, w.ring[(i + 3) % w.ring.length]!];
        const n = v.length / 3;
        v.push(ax, 0, az, bx, 0, bz, bx, 8, bz, ax, 8, az);
        idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      }
      const d = RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(idx));
      physics.world.createCollider(w.hand === 'column' ? d.setCollisionGroups((SOLIDS.group << 16) | 0xffff) : d);
    }
    physics.step();
  });
  const B = { minX: -5000, maxX: 5000, minZ: -5000, maxZ: 5000 };
  const heading = (dx: number, dz: number): number => {
    const [ax, az] = at(0, 0);
    const [bx, bz] = at(dx, dz);
    return Math.atan2(bx - ax, -(bz - az));
  };
  const ride = (from: readonly [number, number], way: readonly [number, number], seconds: number): { bike: Bike; ys: number[] } => {
    const [x, z] = at(...from);
    const bike = new Bike(physics, B, { x, z, heading: heading(...way) });
    const ys: number[] = [];
    for (let i = 0; i < seconds * SIM.hz; i++) {
      bike.step({ ...NEUTRAL_INPUT, throttle: 1 }, 1 / SIM.hz);
      physics.step();
      ys.push(bike.curr.y);
    }
    return { bike, ys };
  };
  it('goes up them between the columns, a step at a time, and stops at the wall', () => {
    const { bike, ys } = ride([front + 9, 0], [-1, 0], 4);
    expect(bike.curr.y).toBeCloseTo(floor, 2);
    for (let i = 1; i < ys.length; i++) expect(Math.abs(ys[i]! - ys[i - 1]!)).toBeLessThan(0.17);
    expect(bike.resets).toBe(0);
    bike.dispose();
  });
  it('goes through from one side to the other, up and down again', () => {
    const { bike, ys } = ride([front - 3.2, -r.W / 2 - 9], [0, 1], 6);
    expect(Math.max(...ys)).toBeCloseTo(floor, 2);
    expect(bike.curr.y).toBeCloseTo(NAV.kerbHeight, 2);
    const [dx, dz] = [bike.curr.x - r.c[0], bike.curr.z - r.c[1]];
    expect(dz * r.u[0] - dx * r.u[1]).toBeGreaterThan(r.W / 2 + 3);
    bike.dispose();
  });
  it('is held off by a column and by a pier', () => {
    for (const z of [r.W / 6, r.W / 2 - 0.6]) {
      const { bike } = ride([front + 9, z], [-1, 0], 1.6);
      const out = (bike.curr.x - r.c[0]) * r.u[0] + (bike.curr.z - r.c[1]) * r.u[1];
      const side = (bike.curr.z - r.c[1]) * r.u[0] - (bike.curr.x - r.c[0]) * r.u[1];
      expect(out > front - 0.3 || Math.abs(side - z) > 0.7).toBe(true);
      bike.dispose();
    }
  });
});
