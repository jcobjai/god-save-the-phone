import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mergeStill } from '../src/slice/still';

describe('things that never move are drawn as one mesh a material (GFX-MAP, step 26)', () => {
  const a = new THREE.MeshStandardMaterial();
  const b = new THREE.MeshStandardMaterial();
  const build = (): THREE.Group => {
    const root = new THREE.Group();
    const inner = new THREE.Group();
    inner.position.set(10, 0, 0);
    inner.rotation.y = Math.PI / 2;
    root.add(inner);
    for (const [m, x, shadow] of [[a, 0, true], [a, 2, true], [b, 4, true], [b, 6, false], [a, 8, true]] as const) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m);
      mesh.position.x = x;
      mesh.castShadow = shadow;
      inner.add(mesh);
    }
    return root;
  };

  it('makes one mesh for each material and shadow setting, with every triangle kept', () => {
    const out = mergeStill(build());
    expect(out.length).toBe(3);
    const tris = out.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
    expect(tris).toBe(5 * 12);
    expect(out.filter((m) => m.material === a).length).toBe(1);
    expect(out.filter((m) => !m.castShadow).length).toBe(1);
  });

  it('leaves each part where it stood', () => {
    const [first] = mergeStill(build()).filter((m) => m.material === a);
    first!.geometry.computeBoundingBox();
    const box = first!.geometry.boundingBox!;
    // The inner group is at x = 10 turned a quarter: its x axis runs along -z, so boxes at 0, 2 and 8 reach z = -8.5.
    expect(box.min.x).toBeCloseTo(9.5, 4);
    expect(box.max.x).toBeCloseTo(10.5, 4);
    expect(box.min.z).toBeCloseTo(-8.5, 4);
    expect(box.max.z).toBeCloseTo(0.5, 4);
  });
});
