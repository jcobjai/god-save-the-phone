import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { MarkerView } from '../src/render/MarkerView';

// GFX-MAP, step 168: the place to ride to was fenced with a band of twelve flat yellow boards, there one frame and gone the next.
const meshes = (m: MarkerView): THREE.Mesh[] => m.root.children as THREE.Mesh[];
const strength = (m: MarkerView): number => Math.max(...meshes(m).map((q) => (q.material as THREE.MeshBasicMaterial).opacity));
const points = (q: THREE.Mesh): { x: number; y: number; z: number; a: number }[] => {
  const [p, c] = [q.geometry.getAttribute('position'), q.geometry.getAttribute('color')];
  return Array.from({ length: p.count }, (_, i) => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), a: c.getW(i) }));
};

describe('the mark on the ground', () => {
  it('is round, as wide as the place it marks, and has no hard edge', () => {
    const m = new MarkerView(4, 0xffc62e);
    const ring = meshes(m).find((q) => q.name === 'ring')!;
    const at = points(ring).filter((p) => p.a > 0.5).map((p) => Math.hypot(p.x, p.z));
    expect(Math.min(...at)).toBeGreaterThan(3.6);
    expect(Math.max(...at)).toBeLessThan(4.2);
    expect(new Set(points(ring).map((p) => Math.round(Math.atan2(p.z, p.x) * 100))).size).toBeGreaterThan(48);
    for (const q of meshes(m)) {
      const all = points(q);
      const out = (p: { x: number; y: number; z: number }): number => (q.name === 'ring' ? Math.hypot(p.x, p.z) : p.y);
      const far = Math.max(...all.map(out));
      for (const p of all.filter((o) => out(o) > far - 1e-3)) expect(p.a, q.name).toBe(0);
    }
  });
  it('comes and goes by degrees', () => {
    const m = new MarkerView(4, 0xffc62e);
    m.update(1 / 60, true);
    expect(m.root.visible).toBe(true);
    const first = strength(m);
    expect(first).toBeLessThan(0.2);
    for (let i = 0; i < 60; i++) m.update(1 / 60, true);
    const full = strength(m);
    expect(full).toBeGreaterThan(0.6);
    m.update(1 / 60, false);
    expect(m.root.visible).toBe(true);
    expect(strength(m)).toBeLessThan(full);
    for (let i = 0; i < 60; i++) m.update(1 / 60, false);
    expect(m.root.visible).toBe(false);
  });
});
