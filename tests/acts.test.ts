import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { goldBody, silverBody } from '../src/slice/acts';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 328: the two living statues of the piazza were cones, tubes and a ball for a head.
const made = (fill: (k: Kit) => void): { g: THREE.Group; box: THREE.Box3; tris: number } => {
  const k = new Kit();
  fill(k);
  const parts = k.pack(false);
  const g = k.build(new Map(parts.map((p) => [p.name, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
  g.updateMatrixWorld(true);
  return { g, box: new THREE.Box3().setFromObject(g), tris: parts.reduce((n, p) => n + p.position.length / 9, 0) };
};
/** How far out something is before her or him (towards +z) at a height, `x` to the side. */
const front = (g: THREE.Object3D, x: number, y: number): number => new THREE.Raycaster(new THREE.Vector3(x, y, 3), new THREE.Vector3(0, 0, -1)).intersectObject(g)[0]?.point.z ?? -9;

describe('the living statues', () => {
  it('are the size of people, at a fair price', () => {
    const [a, b] = [made(goldBody), made(silverBody)];
    // Her phone is over her head; he sits, in a tall hat.
    expect(a.box.max.y).toBeGreaterThan(1.95);
    expect(a.box.max.y).toBeLessThan(2.25);
    expect(b.box.max.y).toBeGreaterThan(1.5);
    expect(b.box.max.y).toBeLessThan(1.8);
    for (const m of [a, b]) {
      expect(m.box.min.y).toBeGreaterThan(-0.05);
      expect(m.box.min.y).toBeLessThan(0.05);
      expect(Math.max(-m.box.min.x, m.box.max.x, -m.box.min.z, m.box.max.z)).toBeLessThan(0.75);
      expect(m.tris).toBeLessThan(45000);
    }
  });
  it('her gown hangs in folds', () => {
    const { g } = made(goldBody);
    const line = Array.from({ length: 31 }, (_, i) => front(g, -0.15 + i * 0.01, 0.2));
    let turns = 0;
    for (let i = 2; i < line.length; i++) if (Math.sign(line[i]! - line[i - 1]!) !== Math.sign(line[i - 1]! - line[i - 2]!)) turns++;
    expect(turns).toBeGreaterThan(3);
  });
  it('they have faces: a nose out before the cheeks', () => {
    for (const [m, y] of [[made(goldBody), 1.485 + 0.13 + 0.09], [made(silverBody), 1.105 + 0.13 + 0.09]] as const) {
      const nose = Math.max(...[-0.01, 0, 0.01].flatMap((x) => [-0.02, 0, 0.02].map((d) => front(m.g, x, y + d))));
      expect(nose - front(m.g, 0.05, y)).toBeGreaterThan(0.03);
    }
  });
  it('he sits on nothing', () => {
    const { g } = made(silverBody);
    const hit = new THREE.Raycaster(new THREE.Vector3(0, 0.1, 0.1), new THREE.Vector3(0, 1, 0)).intersectObject(g)[0];
    expect(hit!.point.y).toBeGreaterThan(0.3);
  });
});
