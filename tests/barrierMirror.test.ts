import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Gfx, shadowProxies } from '../src/gfx/gfx';
import { Barriers } from '../src/render/Barriers';

// GFX-MAP, step 157: the bright orange barriers round the map were the one big thing on the road that it did not show.
describe('the closure barriers in the wet road', () => {
  const b = new Barriers();
  const meshes = b.root.children as THREE.InstancedMesh[];
  const plain = meshes[0]!.geometry;
  const [geometry, material] = [new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()];
  it('are the plain ones while the mirror is drawn, and the fine ones the rest of the time', () => {
    b.fine(geometry, material);
    b.plain(true);
    expect(meshes.every((m) => m.geometry === plain && m.material !== material)).toBe(true);
    b.plain(false);
    expect(meshes.every((m) => m.geometry === geometry && m.material === material)).toBe(true);
  });
  it('and the mirror does not leave them out', () => {
    const scene = new THREE.Scene();
    const city = new THREE.Group();
    const sun = new THREE.DirectionalLight();
    scene.add(city, sun, b.root);
    const gfx = new Gfx({ renderer: {} as THREE.WebGLRenderer, scene, camera: new THREE.PerspectiveCamera(), sun, city }, shadowProxies(city)) as unknown as { hide: (part: number) => void; show: () => void };
    gfx.hide(1);
    expect(b.root.visible).toBe(true);
    gfx.show();
  });
});
