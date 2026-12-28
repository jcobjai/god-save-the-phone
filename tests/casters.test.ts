import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Gfx, shadowProxies } from '../src/gfx/gfx';

// GFX-MAP, step 150: the blocks that are only there to throw a shadow were gone over in the picture too, 8 million points of it, to draw nothing.
describe('the blocks that only throw a shadow', () => {
  const city = new THREE.Group();
  const block = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 10), new THREE.MeshBasicMaterial());
  block.name = 'bld_0_0';
  city.add(block);
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight();
  scene.add(city, sun);
  const hour = { mix: 1, exposure: 1, air: new THREE.Color() };
  const casters = shadowProxies(city);
  const gfx = new Gfx({ renderer: {} as THREE.WebGLRenderer, scene, camera: new THREE.PerspectiveCamera(), sun, city }, casters);
  it('are there while the shadows are drawn, and at no other time', () => {
    gfx.update(1, hour);
    expect(casters.visible).toBe(false);
    gfx.shadows(true);
    expect(casters.visible).toBe(true);
    gfx.shadows(false);
    expect(casters.visible).toBe(false);
  });
  // Step 303: what the wet road shows of a wall in the shade was as bright as a wall in the sun.
  it('and the ones the wet road shows are in the shade where the city is', () => {
    const shown = (casters.userData.standIns as THREE.Group).children as THREE.Mesh[];
    expect(shown.length).toBe(1);
    expect(shown.every((m) => m.receiveShadow)).toBe(true);
  });
  it('and not even then in the old picture', () => {
    gfx.update(0, hour);
    gfx.shadows(true);
    expect(casters.visible).toBe(false);
  });
});

// Step 444: a wall with the sun behind it is its own caster, and what the shadow gives away against stripes (`GFX.shadow.bias`)
// let a hand's breadth of low sun in under it, along the foot of every wall in the evening.
it('the baked walls cast from as much nearer the sun as the shadow gives away', () => {
  const city = new THREE.Group();
  const wall = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  wall.name = 'bld_0';
  city.add(wall);
  const cast = shadowProxies(city).children.find((o) => o instanceof THREE.Mesh) as THREE.Mesh;
  const depth = cast.customDepthMaterial as THREE.Material;
  expect(depth).toBeInstanceOf(THREE.MeshDepthMaterial);
  const shader = { vertexShader: THREE.ShaderLib.depth.vertexShader, fragmentShader: '', uniforms: {} };
  depth.onBeforeCompile(shader as never, null as never);
  // (And a window's depth, for its sill. Depth runs from -1 to 1 there, and from 0 to 1 where the two are compared.)
  expect(shader.vertexShader).toContain(`gl_Position.z += ${(2 * (GFX.shadow.bias - GFX.shadow.sill / GFX.shadow.far)).toFixed(6)};`);
});
