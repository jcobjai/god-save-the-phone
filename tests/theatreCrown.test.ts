import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { CROWN, crownEdge, theatreCrown } from '../src/slice/theatreCrown';

// GFX-MAP, step 696: a theatre's roof was any other house's.
const made = (w: number, i: number, n: number, lean: boolean) => {
  const k = new Kit();
  k.lean = lean;
  theatreCrown(k, w, 12, { i, n, show: 1, out: 1.8 }, 'portland', 0xffffff);
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, g, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
};
const tris = (l: ReturnType<typeof made>) => l.reduce((t, p) => t + (p.g.index?.count ?? p.g.getAttribute('position').count) / 3, 0);

it('stands over each front that has a bill, on the parapet, inside its own front', () => {
  for (const w of [5, 8, 12]) for (const lean of [false, true]) {
    const all = made(w, 1, 4, lean).reduce((b, p) => b.union(p.b), new THREE.Box3());
    expect(all.min.x).toBeGreaterThan(0);
    expect(all.max.x).toBeLessThan(w);
    expect(all.min.y).toBeGreaterThanOrEqual(11.99);
    expect(all.max.y).toBeLessThan(12 + CROWN.high + 0.3);
    expect(all.max.z).toBeLessThan(0.35);
  }
  expect(made(8, 0, 4, false)).toHaveLength(0);
  expect(made(8, 0, 1, false).length).toBeGreaterThan(5);
  expect(made(3, 0, 1, false)).toHaveLength(0);
});
it('is the same on both sides, highest in the middle, and few in triangles', () => {
  const e = crownEdge(6, 6);
  for (const [i, [x, y]] of e.entries()) expect([e[e.length - 1 - i]![0], e[e.length - 1 - i]![1]]).toEqual([x === 0 ? 0 : -x, y]);
  expect(Math.max(...e.map((p) => p[1]))).toBe(e[(e.length - 1) / 2]![1]);
  expect(tris(made(8, 1, 4, false))).toBeLessThan(2600);
  expect(tris(made(8, 1, 4, true))).toBeLessThan(900);
});
