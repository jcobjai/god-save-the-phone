import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LEAVES, doorLeaf } from '../src/slice/doorLeaf';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 373: a front door was a slab with four pads on it, a brass square and a number in calculator figures.
const made = (kind: number, n = 27): { m: string; b: THREE.Box3; t: number }[] => {
  const k = new Kit();
  k.lean = true;
  doorLeaf(k, kind, 0x1c2f4a, n, true);
  return [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute), t: g.getAttribute('position').count / 3 })));
};
describe.each(LEAVES.map((_, i) => [i] as const))('front door %i', (kind) => {
  const parts = made(kind);
  it('is a frame with panels sunk in it, all within the door', () => {
    const all = parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
    expect(all.min.x).toBeGreaterThan(-0.47);
    expect(all.max.x).toBeLessThan(0.47);
    expect(all.min.y).toBeGreaterThan(-1e-6);
    expect(all.max.y).toBeLessThan(2.16);
    expect(all.max.z).toBeLessThan(0.12);
    const wood = parts.filter((p) => p.m === 'gloss').map((p) => p.b.max.z);
    expect(Math.max(...wood) - Math.min(...wood)).toBeGreaterThan(0.008);
  });
  it('has its brass on wood, not across a panel: a knocker or a knob, a flap, a number', () => {
    const brass = parts.filter((p) => p.m === 'brass');
    expect(brass.length).toBeGreaterThan(4);
    const panels = LEAVES[kind]!.rows.flatMap(([y0, y1]) => [-1, 1].map((s) => new THREE.Box2(new THREE.Vector2(s < 0 ? -0.35 : 0.065, y0 + 0.01), new THREE.Vector2(s < 0 ? -0.065 : 0.35, y1 - 0.01))));
    for (const { b } of brass) {
      const c = b.getCenter(new THREE.Vector3());
      expect(panels.some((q) => q.containsPoint(new THREE.Vector2(c.x, c.y))), `${c.x.toFixed(2)} ${c.y.toFixed(2)}`).toBe(false);
    }
  });
  it('for few triangles', () => expect(parts.reduce((s, p) => s + p.t, 0)).toBeLessThan(1500));
});
it('every number reads as itself', () => {
  const shapes = Array.from({ length: 10 }, (_, d) => JSON.stringify(made(0, d).filter((p) => p.m === 'brass').map((p) => [...p.b.min.toArray(), ...p.b.max.toArray()].map((v) => v.toFixed(3)))));
  expect(new Set(shapes).size).toBe(10);
});

// Step 449: the glass of a door was one flat cream.
it('its glass is worked, one of three ways, and brighter where the hall lamp is', () => {
  const glass = (n: number): Map<string, number> => {
    const k = new Kit();
    doorLeaf(k, 2, 0x1c2f4a, n, true);
    const tones = new Map<string, number>();
    for (const g of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('roomLit')!) {
      const c = g.getAttribute('color');
      for (let v = 0; v < c.count; v++) tones.set([c.getX(v), c.getY(v), c.getZ(v)].map((q) => q.toFixed(3)).join(), g.getAttribute('position').getY(v));
    }
    return tones;
  };
  const three = [3, 4, 5].map(glass);
  for (const t of three) expect(t.size).toBeGreaterThan(8);
  expect(new Set(three.map((t) => [...t.keys()].sort().join('|'))).size).toBe(3);
});
