import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SWEEPERS } from '../src/config';
import { Walls, toSeg } from '../src/map/backStreets';
import { withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { Held, broomIn, shovel } from '../src/slice/held';
import { sweeperSpots, sweepersAt, sweeping } from '../src/slice/sweepers';
import { NAV } from './harness';

// GFX-MAP, step 390: litter everywhere, and nobody whose job it was.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const nav = withTables(NAV, COLLISION);
const spots = sweeperSpots(nav, COLLISION.walls);
const pose = () => ({ armL: 0, armR: 0, elbow: 0, elbowL: 0, lean: 0, turn: 0, twist: 0, sit: false, tip: 0 });

describe('street sweepers', () => {
  it('are here and there along the kerb, well apart, the same every time', () => {
    expect(spots.length).toBeGreaterThan(8);
    expect(spots.length).toBeLessThan(95);
    for (const p of spots) for (const q of spots) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(SWEEPERS.apart);
    expect(sweeperSpots(nav, COLLISION.walls)).toEqual(spots);
  });
  it('stand on the pavement, they and their barrow, out of everybody\'s way', () => {
    const walls = new Walls(COLLISION.walls);
    for (const p of spots) for (const back of [0, SWEEPERS.barrow]) {
      const [x, z] = [p.x - Math.sin(p.h!) * back, p.z + Math.cos(p.h!) * back];
      expect(walls.gap(x, z, 3), `${p.x},${p.z}`).toBeGreaterThan(SWEEPERS.wall);
      for (const q of nav.props) expect(Math.hypot(x - q.x, z - q.z)).toBeGreaterThanOrEqual(SWEEPERS.clear);
      for (const e of nav.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) expect(toSeg(x, z, e.points[i]![0]!, e.points[i]![1]!, e.points[i + 1]![0]!, e.points[i + 1]![1]!), `${p.x},${p.z} ${e.name}`).toBeGreaterThan(e.width / 2 + 0.3);
    }
  });
  it('sweep to and fro without a jump, both hands to it', () => {
    const l = Array.from({ length: 400 }, (_, k) => ({ ...sweeping(3, k * 0.05, pose()) }));
    const twist = l.map((p) => p.twist);
    expect(Math.max(...twist) - Math.min(...twist)).toBeGreaterThan(0.3);
    for (const p of l) expect(Math.min(p.armL, p.elbowL)).toBeGreaterThan(0.3);
    for (let k = 1; k < l.length; k++) for (const f of ['armR', 'armL', 'elbow', 'twist', 'lean', 'turn'] as const) expect(Math.abs(l[k]![f] - l[k - 1]![f]), f).toBeLessThan(0.2);
  });
  it('hold a broom whose head is on the ground and whose shaft goes through the hand', () => {
    const base = new THREE.Matrix4().makeRotationY(1.1).setPosition(40, 0.14, -7);
    const hand = new THREE.Vector3(0.2, 0.95, -0.35).applyMatrix4(base);
    const m = broomIn(hand, base, 0.2);
    const foot = new THREE.Vector3().setFromMatrixPosition(m);
    expect(foot.y - 0.14).toBeGreaterThanOrEqual(0);
    expect(foot.y - 0.14).toBeLessThan(0.1);
    const up = new THREE.Vector3().setFromMatrixColumn(m, 1);
    expect(up.length()).toBeCloseTo(1, 5);
    expect(hand.clone().sub(foot).cross(up).length()).toBeLessThan(1e-6);
    expect(m.determinant()).toBeCloseTo(1, 5);
  });
  it('are given a broom and a barrow', () => {
    for (const q of sweepersAt(spots, 0.14)) expect([q.has, q.out]).toEqual(['broom', true]);
    const names: string[] = [];
    new Held(2).root.traverse((o) => {
      names.push(o.name);
      if (o instanceof THREE.Mesh) expect(o.geometry?.getAttribute('position').count, o.name).toBeGreaterThan(20);
    });
    expect(names).toEqual(expect.arrayContaining(['held_broom', 'held_barrow']));
  });
  it('have a shovel that is a shovel: a pan with sides, narrower at the shaft, worn bright at its mouth (step 558)', () => {
    const parts = shovel();
    const box = (g: THREE.BufferGeometry) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute);
    const all = parts.reduce((b, g) => b.union(box(g)), new THREE.Box3());
    // Not one flat card: it was 12 mm deep.
    expect(all.max.z - all.min.z).toBeGreaterThan(0.05);
    const pan = parts[0]!.getAttribute('position');
    const wide = (lo: number, hi: number) => Math.max(...Array.from({ length: pan.count }, (_, i) => (pan.getY(i) >= lo && pan.getY(i) <= hi ? Math.abs(pan.getX(i)) : 0)));
    expect(wide(0, 0.02)).toBeLessThan(wide(0.1, 0.4) * 0.5);
    expect(new Set(parts.map((g) => [0, 1, 2].map((c) => g.getAttribute('color').getComponent(0, c).toFixed(3)).join())).size).toBeGreaterThanOrEqual(3);
  });
});
