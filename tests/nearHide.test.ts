import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Gfx, shadowProxies } from '../src/gfx/gfx';
import { nearHide } from '../src/render/nearHide';

// GFX-MAP, step 156: the wet ground showed no lamp, tree or sign within 39 m: the far ones stand down there, and the mirror leaves out the near ones.
describe('the far props stand down round the camera', () => {
  it('but not in the mirror', () => {
    const n = nearHide();
    n.set(10, 20, 30, 39, 47);
    expect([n.at.value.toArray(), n.fade.value.toArray()]).toEqual([[10, 20, 30], [39, 47]]);
    n.whole(true);
    expect([n.at.value.z, n.fade.value.y]).toEqual([0, 0]);
    // Moved meanwhile, and back.
    n.set(11, 20, 29, 39, 47);
    expect(n.at.value.z).toBe(0);
    n.whole(false);
    expect([n.at.value.toArray(), n.fade.value.toArray()]).toEqual([[11, 20, 29], [39, 47]]);
  });
  it('and the picture says when the mirror is drawn, once on and once off for each part', () => {
    const city = new THREE.Group();
    const scene = new THREE.Scene();
    const sun = new THREE.DirectionalLight();
    scene.add(city, sun);
    const gfx = new Gfx({ renderer: {} as THREE.WebGLRenderer, scene, camera: new THREE.PerspectiveCamera(), sun, city }, shadowProxies(city));
    const said = vi.fn();
    gfx.onMirror = said;
    const parts = gfx as unknown as { hide: (part: number) => void; show: () => void };
    parts.hide(1);
    parts.show();
    expect(said.mock.calls).toEqual([[true], [false]]);
  });
});
