import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { withPeopleStreets } from '../src/map/peopleStreet';
import type { CollisionData } from '../src/map/types';
import { yardProps } from '../src/map/yards';
import { idle } from '../src/slice/keepers';
import { benches } from '../src/slice/terrace';
import { NAV } from './harness';

// GFX-MAP, step 207: every bench on the map was empty.
const nav = withPeopleStreets(NAV);
const props = [...nav.props, ...yardProps(nav, (JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData).walls, () => false)].filter((p) => p.type === 'bench');
const people = benches(props, NAV.kerbHeight);
const at = (q: { at: number[] }): THREE.Vector3 => new THREE.Vector3(q.at[12], q.at[13], q.at[14]);
const on = props.map((p) => people.filter((q) => Math.hypot(at(q).x - p.x, at(q).z - p.z) < 0.8));

describe('people on the benches', () => {
  it('on some of them, one or two, the same every time', () => {
    expect(props.length).toBeGreaterThan(60);
    for (const k of [0, 1, 2]) expect(on.filter((v) => v.length === k).length, `${k}`).toBeGreaterThan(props.length * 0.12);
    expect(Math.max(...on.map((v) => v.length))).toBe(2);
    expect(benches(props, NAV.kerbHeight)).toEqual(people);
  });
  it('sit on the slats between the arms, their backs to its back, with room between two', () => {
    props.forEach((p, i) => {
      const h = p.h ?? 0;
      for (const q of on[i]!) {
        expect(q.sit && q.out).toBe(true);
        expect(at(q).y).toBeCloseTo(p.y ?? NAV.kerbHeight, 5);
        const [dx, dz] = [at(q).x - p.x, at(q).z - p.z];
        expect(Math.abs(dx * Math.cos(h) + dz * Math.sin(h))).toBeLessThan(0.5);
        expect(Math.abs(-dx * Math.sin(h) + dz * Math.cos(h))).toBeLessThan(0.12);
        const ahead = new THREE.Vector3(0, 0, -1).transformDirection(new THREE.Matrix4().fromArray(q.at));
        expect(ahead.dot(new THREE.Vector3(Math.sin(h), 0, -Math.cos(h)))).toBeGreaterThan(0.95);
      }
      if (on[i]!.length === 2) expect(at(on[i]![0]!).distanceTo(at(on[i]![1]!))).toBeGreaterThan(0.6);
    });
  });
  it('those with nothing to drink have their hands in their lap', () => {
    expect(people.some((q) => q.has) && people.some((q) => !q.has)).toBe(true);
    for (const q of people) expect(q.lap === true).toBe(!q.has);
    for (let t = 0; t < 40; t += 0.25) {
      const p = idle(3, false, true, t, undefined, true);
      expect(p.sit).toBe(true);
      expect(Math.max(p.armL, p.armR)).toBeLessThan(0.55);
    }
  });
});
