import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { finishMaterial, joinFinishes } from '../src/slice/finishes';
import { Held } from '../src/slice/held';

const box = (m: THREE.Material): THREE.Mesh => {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.getAttribute('position').count * 3).fill(0.5), 3));
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  return o;
};

describe('fewer draws (step 635; Leo, 24 Dec: "多咗lag")', () => {
  it('makes one mesh of everything of a plain finish, and each corner keeps its own', () => {
    const chrome = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.13, envMapIntensity: 1.25 });
    const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, color: new THREE.Color(0.5, 1, 1), roughness: 0.86 });
    const lamp = new THREE.MeshStandardMaterial({ emissive: 0xffffff });
    const paint = new THREE.MeshPhysicalMaterial({});
    const own = new THREE.MeshStandardMaterial({});
    const words = new THREE.MeshStandardMaterial({ map: new THREE.Texture() });
    const glass = new THREE.MeshStandardMaterial({ transparent: true });
    const g = new THREE.Group();
    for (const m of [chrome, rubber, lamp, paint, own, words, glass]) g.add(box(m));
    const finish = finishMaterial();
    joinFinishes(g, finish, new Set([own]));
    expect(g.children.length).toBe(6);
    const one = g.children.find((o) => (o as THREE.Mesh).material === finish) as THREE.Mesh;
    expect(one.castShadow).toBe(true);
    const a = one.geometry.getAttribute('aFinish');
    const c = one.geometry.getAttribute('color');
    const [n, close] = [a.count / 2, (x: number, y: number) => expect(x).toBeCloseTo(y, 5)];
    close(a.getX(0), 0.13); close(a.getY(0), 1); close(a.getZ(0), 1.25);
    close(a.getX(n), 0.86); close(a.getY(n), 0); close(a.getZ(n), 1);
    close(c.getX(n), 0.25); close(c.getY(n), 0.5);
  });

  it('never draws a thing that nobody holds', () => {
    const held = new Held(4);
    const seen = (): number => held.root.children.filter((o) => o.visible).length;
    expect(seen()).toBe(0);
    held.add('pint', new THREE.Matrix4(), 1);
    expect(seen()).toBe(1);
    held.clear();
    expect(seen()).toBe(0);
  });
});
