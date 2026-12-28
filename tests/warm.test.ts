import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { swatches, warm } from '../src/gfx/warm';

const tri = (): THREE.BufferGeometry => new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));

function world(): { scene: THREE.Scene; hiddenGroup: THREE.Group; inside: THREE.Mesh; culled: THREE.Mesh; lamp: THREE.PointLight; under: THREE.Mesh } {
  const scene = new THREE.Scene();
  const hiddenGroup = new THREE.Group();
  hiddenGroup.visible = false;
  const inside = new THREE.Mesh(tri(), new THREE.MeshBasicMaterial());
  hiddenGroup.add(inside);
  const culled = new THREE.Mesh(tri(), new THREE.MeshBasicMaterial());
  culled.visible = false;
  const lamp = new THREE.PointLight(0xffffff, 0);
  lamp.visible = false;
  const under = new THREE.Mesh(tri(), new THREE.MeshBasicMaterial());
  under.visible = false;
  lamp.add(under);
  scene.add(hiddenGroup, culled, lamp);
  return { scene, hiddenGroup, inside, culled, lamp, under };
}

describe('warming the shaders behind the loading screen', () => {
  it('draws with everything shown and nothing left out for being out of view, then puts it all back', async () => {
    const w = world();
    let seen = 0;
    await warm(w.scene, 3, () => {
      seen++;
      expect(w.hiddenGroup.visible).toBe(true);
      expect(w.inside.frustumCulled).toBe(false);
      expect(w.culled.visible).toBe(true);
      expect(w.culled.frustumCulled).toBe(false);
    });
    expect(seen).toBe(3);
    expect(w.hiddenGroup.visible).toBe(false);
    expect(w.culled.visible).toBe(false);
    expect(w.culled.frustumCulled).toBe(true);
    expect(w.inside.frustumCulled).toBe(true);
    expect(w.inside.visible).toBe(true);
  });

  it('leaves the lights as they are: how many are lit is part of every shader', async () => {
    const w = world();
    await warm(w.scene, 1, () => {
      expect(w.lamp.visible).toBe(false);
      expect(w.under.visible).toBe(false);
    });
    expect(w.lamp.visible).toBe(false);
  });

  it('puts everything back when the drawing fails', async () => {
    const w = world();
    await expect(warm(w.scene, 2, () => { throw new Error('lost'); })).rejects.toThrow('lost');
    expect(w.culled.visible).toBe(false);
    expect(w.culled.frustumCulled).toBe(true);
    expect(w.hiddenGroup.visible).toBe(false);
  });

  it('shows everything again each frame, and leaves standing what the frame itself decided', async () => {
    const w = world();
    let frames = 0;
    let set = 0;
    // The frame's own setting up hides one thing every frame, and another in the first frame only (as code does that writes on a change).
    await warm(w.scene, 2, () => { frames++; expect(set).toBe(frames); expect(w.inside.visible).toBe(true); expect(w.culled.visible).toBe(true); }, () => { set++; w.inside.visible = false; if (set === 1) w.hiddenGroup.visible = true; });
    expect(frames).toBe(2);
    expect(w.inside.visible).toBe(false);
    expect(w.hiddenGroup.visible).toBe(true);
    expect(w.culled.visible).toBe(false);
    expect(w.inside.frustumCulled).toBe(true);
  });

  it('leaves hidden what has nothing in it yet to draw', async () => {
    const w = world();
    const empty = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    empty.visible = false;
    const full = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)), new THREE.MeshBasicMaterial());
    full.visible = false;
    w.scene.add(empty, full);
    await warm(w.scene, 1, () => {
      expect(empty.visible).toBe(false);
      expect(full.visible).toBe(true);
    });
  });

  it('makes one piece of every street material, as a street block has it', async () => {
    const mats = new Map<string, THREE.Material>([
      ['brick', new THREE.MeshStandardMaterial()],
      ['glass', new THREE.MeshPhysicalMaterial({ transparent: true })],
      ['neon', new THREE.MeshBasicMaterial()],
    ]);
    const g = swatches(mats);
    expect(g.children.map((o) => o.name).sort()).toEqual(['slice_brick', 'slice_glass', 'slice_neon']);
    for (const o of g.children as THREE.Mesh[]) {
      expect(o.material).toBe(mats.get(o.name.slice(6)));
      expect(o.receiveShadow).toBe(true);
      expect(o.geometry.getAttribute('aDissolve')).toBeDefined();
      for (const a of ['position', 'normal', 'uv', 'color']) expect(o.geometry.getAttribute(a)).toBeDefined();
    }
    const cast = Object.fromEntries((g.children as THREE.Mesh[]).map((o) => [o.name, o.castShadow]));
    expect(cast).toEqual({ slice_brick: true, slice_glass: false, slice_neon: false });
  });

  // Step 202: a surface that is always drawn from the stack never needs its own three pictures on the graphics card.
  it('and none of what the merge draws with something else', async () => {
    const mats = new Map<string, THREE.Material>([
      ['brick', new THREE.MeshStandardMaterial()],
      ['surf', new THREE.MeshStandardMaterial()],
      ['glass', new THREE.MeshPhysicalMaterial({ transparent: true })],
    ]);
    expect(swatches(mats, new Map([['brick', { to: 'surf', data: [1, 1, 0, 0] as const }]])).children.map((o) => o.name).sort()).toEqual(['slice_glass', 'slice_surf']);
  });
});
