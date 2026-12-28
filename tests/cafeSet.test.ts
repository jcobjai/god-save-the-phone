import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { cafeSet } from '../src/slice/street';

// GFX-MAP, step 614: a pavement table had one plain cup for two chairs, and a blank card for a menu.
it('a table outside a café is laid for two: a cup with milk on it at each side, a spoon, a menu one could read', () => {
  const k = new Kit();
  cafeSet(k, 0, 0, 0, 0, new Rng(5));
  const parts = k.pack(false);
  const tris = parts.reduce((n, p) => n + p.position.length / 9, 0);
  expect(tris).toBeLessThan(4600);
  /** Where on the table something of a material and lightness lies. */
  const at = (name: string, is: (r: number, g: number, b: number) => boolean): THREE.Vector3[] => {
    const p = parts.find((q) => q.name === name)!;
    return Array.from({ length: p.position.length / 3 }, (_, i) => i).filter((i) => is(p.color[i * 3]!, p.color[i * 3 + 1]!, p.color[i * 3 + 2]!)).map((i) => new THREE.Vector3(p.position[i * 3]!, p.position[i * 3 + 1]!, p.position[i * 3 + 2]!));
  };
  const milk = at('trim', (r, _, b) => r > 0.5 && b < r * 0.7);
  expect(milk.some((v) => v.x > 0.08)).toBe(true);
  expect(milk.some((v) => v.x < -0.08)).toBe(true);
  for (const v of milk) expect(Math.hypot(v.x, v.z)).toBeLessThan(0.3);
  expect(at('card', (r) => r > 0.6).length).toBeGreaterThan(12);
  // What is written stands outside the fold, not inside it.
  const [ink, board] = [at('card', (r) => r > 0.6), at('card', (r) => r < 0.1)];
  for (const e of [1, -1]) {
    const low = (l: THREE.Vector3[]): number => Math.max(...l.filter((v) => v.y < 0.79).map((v) => (v.z + 0.17) * e));
    expect(low(ink)).toBeGreaterThan(low(board) - 0.006);
  }
  // Nothing hangs over the edge, nor through the marble.
  for (const p of parts.filter((q) => ['porcelain', 'card', 'plastic', 'glassware'].includes(q.name))) for (let i = 0; i < p.position.length; i += 3) {
    expect(Math.hypot(p.position[i]!, p.position[i + 2]!)).toBeLessThan(0.32);
    expect(p.position[i + 1]!).toBeGreaterThan(0.749);
  }
});
