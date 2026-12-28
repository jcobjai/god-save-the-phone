import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BUSKERS } from '../src/config';
import { Walls, toSeg } from '../src/map/backStreets';
import { withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { buskersAt, playing, squeezed } from '../src/slice/buskers';
import { Sides } from '../src/slice/sides';
import { Held } from '../src/slice/held';
import { NAV } from './harness';

// GFX-MAP, step 405: nobody in the whole of the West End was playing anything.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const nav = withTables(NAV, COLLISION);
const acts = buskersAt(nav, COLLISION.walls, []);
const pose = () => ({ armL: 0, armR: 0, elbow: 0, elbowL: 0, lean: 0, turn: 0, twist: 0, sit: false, tip: 0 });
const at = (m: readonly number[]): [number, number] => [m[12]!, m[14]!];

describe('buskers', () => {
  it('are here and there, well apart, the same every time', () => {
    expect(acts.length).toBeGreaterThan(5);
    expect(acts.length).toBeLessThan(65);
    for (const a of acts) for (const b of acts) if (a !== b) expect(Math.hypot(a.spot.x - b.spot.x, a.spot.z - b.spot.z)).toBeGreaterThanOrEqual(BUSKERS.apart);
    expect(buskersAt(nav, COLLISION.walls, [])).toEqual(acts);
  });
  it('have their back to a wall, and neither they nor who listens is in the road or in a wall', () => {
    const walls = new Walls(COLLISION.walls);
    const houses = new Sides(COLLISION.walls.filter((w) => w.y0 < 1).map((w) => w.ring), []);
    for (const a of acts) {
      expect(walls.gap(a.spot.x, a.spot.z, 2)).toBeLessThan(BUSKERS.off + 0.05);
      for (const p of a.people) {
        const [x, z] = at(p.at);
        expect(walls.gap(x, z, 2), `${x},${z}`).toBeGreaterThan(0.4);
        expect(houses.inside(x, z), `${x},${z}`).toBe(false);
        for (const e of nav.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) expect(toSeg(x, z, e.points[i]![0]!, e.points[i]![1]!, e.points[i + 1]![0]!, e.points[i + 1]![1]!), `${x},${z}`).toBeGreaterThan(e.width / 2 + 0.3);
        for (const q of nav.props) expect(Math.hypot(x - q.x, z - q.z)).toBeGreaterThan(0.6);
      }
    }
  });
  it('one plays, and whoever has stopped looks at them', () => {
    expect(acts.some((a) => a.people.length > 1)).toBe(true);
    for (const { spot, people } of acts) {
      expect(people.filter((p) => p.has === 'accordion').length).toBe(1);
      for (const p of people.slice(1)) {
        const [x, z] = at(p.at);
        const d = Math.hypot(spot.x - x, spot.z - z);
        expect(d).toBeGreaterThan(1.4);
        // They face their own -z.
        expect((-p.at[8]! * (spot.x - x) - p.at[10]! * (spot.z - z)) / d).toBeGreaterThan(0.9);
      }
    }
  });
  it('play with both hands, swaying, without a jump', () => {
    const l = Array.from({ length: 400 }, (_, k) => ({ ...playing(3, k * 0.05, pose()) }));
    for (const p of l) expect(Math.min(p.armL, p.armR)).toBeGreaterThan(0.2);
    for (const p of l) expect(Math.min(p.elbow, p.elbowL)).toBeGreaterThan(1);
    for (let k = 1; k < l.length; k++) for (const f of ['armR', 'armL', 'elbow', 'elbowL', 'twist', 'lean', 'turn'] as const) expect(Math.abs(l[k]![f] - l[k - 1]![f]), f).toBeLessThan(0.15);
  });
  it('and what they play is before the chest, between the hands', () => {
    const base = new THREE.Matrix4().makeRotationY(1.1).setPosition(40, 0.14, -7);
    const hand = new THREE.Vector3(0.2, 1.1, -0.36).applyMatrix4(base);
    const m = squeezed(hand, base, 0, 1);
    const mid = new THREE.Vector3().setFromMatrixPosition(m).applyMatrix4(base.clone().invert());
    expect(Math.abs(mid.x)).toBeLessThan(0.05);
    expect(mid.y).toBeGreaterThan(0.95);
    expect(mid.y).toBeLessThan(1.3);
    expect(mid.z).toBeLessThan(-0.2);
    const names: string[] = [];
    new Held(2).root.traverse((o) => void names.push(o.name));
    expect(names).toEqual(expect.arrayContaining(['held_accordion', 'held_case']));
  });
});
