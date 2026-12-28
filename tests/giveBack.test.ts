import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { giveBack } from '../src/core/giveBack';
import { lean } from '../src/render/lean';
import type { Packed } from '../src/slice/kit';
import { madeOver, slim } from '../src/slice/slim';

const quad = (): THREE.BufferGeometry => new THREE.PlaneGeometry(1, 1).toNonIndexed();
const places = (g: THREE.BufferGeometry): ArrayLike<number> => (g.getAttribute('position') as THREE.BufferAttribute).array;

describe('room given back at once (MOBILE, D-055)', () => {
  it('empties what has a buffer to itself, and never what shares one', () => {
    const own = new Float32Array(1000);
    const both = new ArrayBuffer(800);
    const [a, b] = [new Float32Array(both, 0, 100), new Float32Array(both, 400, 100)];
    giveBack(own, a, null, undefined);
    expect(own.length).toBe(0);
    expect([a.length, b.length]).toEqual([100, 100]);
  });

  it('gives back what a thing was made of, once it is made smaller', () => {
    const g = quad();
    const was = places(g);
    const root = new THREE.Group().add(new THREE.Mesh(g));
    lean(root);
    expect(was.length).toBe(0);
    expect(g.getAttribute('position').count).toBe(4);
    expect(g.index?.count).toBe(6);
  });

  it('gives back what was made over, but not what the new one took over', () => {
    const p: Packed = { name: 'x', position: new Float32Array(9), normal: new Float32Array(9), uv: new Float32Array(6), color: new Float32Array(9), surf: null, sphere: [0, 0, 0, 1] };
    const { normal, color } = p;
    const out = madeOver(p, slim);
    expect([normal.length, color.length]).toEqual([0, 0]);
    expect([out.position.length, out.uv.length, out.normal.length, out.color.length]).toEqual([9, 6, 12, 12]);
  });

  it('leaves alone what something else in the street is still drawn from', () => {
    const [one, two] = [quad(), new THREE.BufferGeometry()];
    two.setAttribute('position', one.getAttribute('position'));
    const street = new THREE.Scene();
    const mine = new THREE.Group().add(new THREE.Mesh(two));
    street.add(new THREE.Mesh(one), mine);
    lean(mine);
    expect(places(one).length).toBe(18);
  });

  it('leaves all of it when told that it is shared', () => {
    const g = quad();
    const was = places(g);
    lean(new THREE.Group().add(new THREE.Mesh(g)), true);
    expect(was.length).toBe(18);
  });
});
