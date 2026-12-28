import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DISSOLVE } from '../src/config';
import { away, withPutAway } from '../src/map/putAway';
import type { NavData, NavProp } from '../src/map/types';
import { Impacts } from '../src/sim/impacts';
import { shutterOf } from '../src/slice/shutter';
import { FineProps } from '../src/slice/props';

// GFX-MAP, step 539: a shop's board, its tables and its fruit stayed out all night before its shutter.
const names = Array.from({ length: 200 }, (_, i) => `NAME ${i}`);
const shuts = names.find((n) => shutterOf({ id: 't_books', sign: `sg:${n}` }))!;
const stays = names.find((n) => !shutterOf({ id: 't_books', sign: `sg:${n}` }))!;
const nav = {
  shops: [[0, 0, 6, 0, 'books', shuts], [20, 0, 26, 0, 'books', stays]],
  props: [{ type: 'aboard', x: 3, z: 1.6, s: 3 }, { type: 'stand_books', x: 2, z: 0.5 }, { type: 'lamp', x: 4, z: 2 }, { type: 'aboard', x: 23, z: 1.6, s: 3 }],
} as unknown as NavData;
describe('what a shop has out is taken in when it shuts (step 539)', () => {
  it('its own, and nothing else', () => {
    expect(withPutAway(nav).props.map((p) => p.day === true)).toEqual([true, true, false, false]);
  });
  it('and is not there to be ridden into then', () => {
    const at = { x: 3, y: 0, z: 1.6, speed: 12, lost: 0, edge: 0, shops: false } as Parameters<Impacts['step']>[1];
    const hit = (shut: boolean): number => {
      const i = new Impacts(withPutAway(nav), []);
      i.shut = shut;
      i.step(1 / 60, at);
      return i.keep;
    };
    expect(hit(false)).toBeLessThan(1);
    expect(hit(true)).toBe(1);
  });
  it('gives way over a moment, near and far together, and is back in the morning', () => {
    const mats = new Map<string, THREE.Material>();
    const materials = { get: (n: string) => mats.get(n) ?? mats.set(n, new THREE.MeshStandardMaterial()).get(n), has: () => true, set: (n: string, m: THREE.Material) => mats.set(n, m), keys: () => mats.keys() } as unknown as Map<string, THREE.Material>;
    const props = new FineProps(withPutAway(nav).props as NavProp[], 0.14, materials, () => {});
    const count = (key: string): number => (props.root.children.find((o) => o.name.startsWith(`prop_${key}_`)) as THREE.InstancedMesh).count;
    const eye = new THREE.Vector3(10, 2, 5);
    const go = (shut: boolean, now: number): void => { props.away(shut, now); props.update(eye); };
    go(false, 10);
    expect([count('aboard3'), count('stand_books'), away.value]).toEqual([2, 1, 0]);
    go(true, 20);
    expect(count('aboard3')).toBe(2);
    go(true, 20 + DISSOLVE.town / 2);
    expect(away.value).toBeCloseTo(0.5);
    go(true, 21 + DISSOLVE.town);
    expect([count('aboard3'), count('stand_books'), away.value]).toEqual([1, 0, 1]);
    go(false, 40);
    expect(count('aboard3')).toBe(2);
    go(false, 41 + DISSOLVE.town);
    expect(away.value).toBe(0);
  });
  // Step 540: three kinds of board in view were nine draws in the picture and nine more in the shadows.
  it('boards of every kind share one frame, and what is chalked on them throws no shadow', () => {
    const mats = new Map<string, THREE.Material>();
    const materials = { get: (n: string) => mats.get(n) ?? mats.set(n, new THREE.MeshStandardMaterial()).get(n), has: () => true, set: (n: string, m: THREE.Material) => mats.set(n, m), keys: () => mats.keys() } as unknown as Map<string, THREE.Material>;
    const p = new FineProps([3, 5, 9].map((q) => ({ type: 'aboard', x: q, z: 1, s: q })), 0.14, materials, () => {});
    p.update(new THREE.Vector3(5, 2, 4));
    const seen = p.root.children.filter((o) => o.visible) as THREE.InstancedMesh[];
    expect(seen).toHaveLength(5);
    expect(seen.filter((m) => m.castShadow).map((m) => m.count)).toEqual([3, 3]);
  });
});
