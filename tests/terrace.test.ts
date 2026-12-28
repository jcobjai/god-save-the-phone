import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TABLES } from '../src/config';
import { tableProps } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { seat } from '../src/slice/keepers';
import { terrace } from '../src/slice/terrace';
import { NAV } from './harness';

// GFX-MAP, step 112: the tables stood empty.
const props = tableProps(NAV, (JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData).walls);
const people = terrace(props, NAV.kerbHeight);
const at = (q: { at: number[] }): THREE.Vector3 => new THREE.Vector3(q.at[12], q.at[13], q.at[14]);

describe('people at the tables outside', () => {
  it('at some of them, one or two, the same every time', () => {
    const n = props.map((p) => people.filter((q) => Math.hypot(at(q).x - p.x, at(q).z - p.z) < 0.8).length);
    expect(Math.max(...n)).toBe(2);
    for (const k of [0, 1, 2]) expect(n.filter((v) => v === k).length).toBeGreaterThan(props.length * 0.15);
    expect(terrace(props, NAV.kerbHeight)).toEqual(people);
  });
  it('sit on the chairs of a table and stand at a barrel, looking at each other over it, on the pavement', () => {
    for (const q of people) {
      const p = props.reduce((a, b) => (Math.hypot(at(q).x - a.x, at(q).z - a.z) < Math.hypot(at(q).x - b.x, at(q).z - b.z) ? a : b));
      expect(q.sit).toBe(p.type === 'table');
      expect(at(q).y).toBeCloseTo(NAV.kerbHeight, 5);
      expect(q.out).toBe(true);
      const ahead = new THREE.Vector3(0, 0, -1).transformDirection(new THREE.Matrix4().fromArray(q.at));
      const to = new THREE.Vector3(p.x - at(q).x, 0, p.z - at(q).z);
      expect(to.length()).toBeGreaterThan(0.5);
      expect(ahead.dot(to.normalize())).toBeGreaterThan(0.85);
      // Along the shop, so not out where people walk.
      expect(Math.abs(to.dot(new THREE.Vector3(Math.sin(p.h!), 0, -Math.cos(p.h!))))).toBeLessThan(0.1);
    }
  });
  it('are there before somebody as near behind the glass', () => {
    const q = people[0]!;
    const inside = { ...q, out: undefined, at: q.at.slice() };
    expect(seat([inside, q], [null], at(q).x + 5, at(q).z, 34, 3)[0]).toBe(q);
    expect(TABLES.taken.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
  });
  it('and whoever would not be in a pub is not put at its barrels either (step 615)', () => {
    const some = terrace([...Array(40).keys()].flatMap((i) => [{ type: 'barrel', x: i * 3.7, z: 5, h: 0 }, { type: 'table', x: i * 3.7, z: 50, h: 0 }]), 0.14);
    expect(some.some((q) => q.sit) && some.some((q) => !q.sit)).toBe(true);
    for (const q of some) expect(q.wary === true).toBe(!q.sit);
  });
});
