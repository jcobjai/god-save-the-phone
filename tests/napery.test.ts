import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { chair, roundTable, tablecloth } from '../src/slice/napery';

// GFX-MAP, step 547: a restaurant's tablecloths were white boxes, its chairs five flat boards of one colour, in the commonest shop there is.
const flat = (): number => 1;
const points = (f: (k: Kit) => void): { p: THREE.Vector3[]; c: number[]; n: number } => {
  const k = new Kit();
  k.lean = true;
  f(k);
  const out = { p: [] as THREE.Vector3[], c: [] as number[], n: 0 };
  for (const g of k.pack(false)) {
    for (let i = 0; i < g.position.length; i += 3) {
      out.p.push(new THREE.Vector3(g.position[i]!, g.position[i + 1]!, g.position[i + 2]!));
      out.c.push(g.color[i]!);
    }
    out.n += g.position.length / 9;
  }
  return out;
};

describe('a table laid with a cloth (step 547)', () => {
  const { p, c, n } = points((k) => tablecloth(k, flat, 0, 0, 0.35, 0.75, 0xffffff));
  const low = (near: (q: THREE.Vector3) => boolean): number => Math.min(...p.filter(near).map((q) => q.y));
  it('hangs lowest at its corners and clear of the floor', () => {
    const corner = low((q) => Math.abs(q.x) > 0.33 && Math.abs(q.z) > 0.33);
    const middle = low((q) => Math.abs(q.x) < 0.02 && Math.abs(q.z) > 0.33);
    expect(middle - corner).toBeGreaterThan(0.1);
    expect(corner).toBeGreaterThan(0.2);
  });
  it('lies flat over the whole top, and is creased below it', () => {
    expect(Math.max(...p.map((q) => q.y))).toBeCloseTo(0.75);
    expect(new Set(c.filter((_, i) => p[i]!.y < 0.7).map((v) => v.toFixed(2))).size).toBeGreaterThan(3);
    expect(n).toBeLessThan(80);
  });
});

describe('a chair', () => {
  it('is one of four kinds, each with its own back, on the floor and no wider than a person', () => {
    const backs = [0, 1, 2, 3].map((kind) => {
      const { p, n } = points((k) => chair(k, flat, kind, 0x7a2f2a, 0x3a2416));
      expect(n).toBeLessThan(260);
      expect(Math.min(...p.map((q) => q.y))).toBeCloseTo(0, 1);
      expect(Math.max(...p.map((q) => q.y))).toBeGreaterThan(0.8);
      expect(Math.max(...p.map((q) => Math.abs(q.x)))).toBeLessThan(0.24);
      return p.filter((q) => q.y > 0.5).map((q) => `${q.x.toFixed(2)},${q.y.toFixed(2)}`).sort().join();
    });
    expect(new Set(backs).size).toBe(4);
  });
});

// Step 548: and a café's.
describe('a round table for two', () => {
  it('has a chair either side whose back is away from it', () => {
    for (const kind of [0, 1, 2, 3]) {
      const { p, n } = points((k) => roundTable(k, flat, 0, 0, 0x8a5a34, 0x22262a, kind));
      const backs = p.filter((q) => q.y > 0.76);
      expect(backs.some((q) => q.x > 0)).toBe(true);
      expect(backs.some((q) => q.x < 0)).toBe(true);
      expect(Math.min(...backs.map((q) => Math.abs(q.x)))).toBeGreaterThan(0.56);
      expect(n).toBeLessThan(640);
    }
  });
});

// Step 576: a café's table had nine corners and a stool six.
it('what is round and lies flat is round, and its under side, which nobody sees, is not made', () => {
  const ring = (k: Kit): THREE.BufferAttribute => (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('shop')![0]!.getAttribute('position') as THREE.BufferAttribute;
  const disc = (y: number, n: number, r = 0.3): THREE.BufferAttribute => {
    const k = new Kit();
    k.lean = true;
    k.tube('shop', 0, y, 0, r, r, 0.03, 0, n);
    return ring(k);
  };
  const sides = (p: THREE.BufferAttribute): number => new Set(Array.from({ length: p.count }, (_, i) => `${Math.round(p.getX(i) * 1e3) + 0} ${Math.round(p.getZ(i) * 1e3) + 0}`)).size - 1;
  expect(sides(disc(0.72, 22))).toBeGreaterThanOrEqual(14);
  expect(sides(disc(0, 14, 0.17))).toBeGreaterThanOrEqual(10);
  // Three triangles a side, not four; but four over one's head.
  expect(disc(0.72, 22).count / 3).toBe(sides(disc(0.72, 22)) * 3);
  expect(disc(2.4, 22).count / 3).toBe(sides(disc(2.4, 22)) * 4);
});
