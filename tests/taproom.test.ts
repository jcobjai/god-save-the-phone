import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { type Room, nightBar, pub, spots } from '../src/slice/taproom';

// GFX-MAP, step 104: a pub was a counter and a shelf in a bare room, a bar the same in purple with five people in a row.
const room = (w: number, depth: number, door = 0.5, look = 9): Room => {
  const [x0, x1, dw] = [0.2, w - 0.2, 1.05];
  const d0 = Math.max(x0, Math.min(x1 - dw, x0 + (x1 - x0) * door - dw / 2));
  return { x0, x1, d0, d1: d0 + dw, depth, shade: () => 1, look };
};
const sizes = [3, 4.5, 5.8, 7.5, 10, 14].flatMap((w) => [1.4, 2.2, 3, 4.2].flatMap((d) => [0.2, 0.5, 0.8].map((q) => room(w, d, q))));

describe('places in the window', () => {
  it('are clear of the door, the walls and each other', () => {
    for (const q of sizes) {
      const at = spots(q, 1.5, 0.6);
      at.forEach((x, i) => {
        expect(x - 0.6).toBeGreaterThanOrEqual(q.x0 - 1e-6);
        expect(x + 0.6).toBeLessThanOrEqual(q.x1 + 1e-6);
        expect(x + 0.6 <= q.d0 + 1e-6 || x - 0.6 >= q.d1 - 1e-6).toBe(true);
        if (i) expect(x - at[i - 1]!).toBeGreaterThanOrEqual(1.5 - 1e-6);
      });
    }
    expect(spots(room(7.5, 4.2), 1.5, 0.6).length).toBeGreaterThanOrEqual(4);
  });
});

for (const [name, build] of [['pub', pub], ['bar', nightBar]] as const)
  describe(`a ${name}`, () => {
    const made = (q: Room) => {
      const k = new Kit();
      k.lean = true;
      build(k, q);
      const parts = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([m, l]) => l.map((g) => ({ m, g, b: new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute) })));
      return { k, parts };
    };
    it('stays inside its room, whatever its size', () => {
      for (const q of sizes)
        for (const { b, m } of made(q).parts) {
          expect(b.min.x, `${m} ${JSON.stringify(q)}`).toBeGreaterThanOrEqual(q.x0 - 0.02);
          expect(b.max.x, m).toBeLessThanOrEqual(q.x1 + 0.02);
          expect(b.min.z, m).toBeGreaterThanOrEqual(-q.depth - 0.02);
          expect(b.max.z, m).toBeLessThanOrEqual(0);
          expect(b.max.y, m).toBeLessThanOrEqual(3.12);
        }
    });
    it('leaves the way in free', () => {
      for (const q of sizes)
        for (const { b, m } of made(q).parts)
          if (b.max.x > q.d0 + 0.1 && b.min.x < q.d1 - 0.1 && b.min.y < 1.9) expect(b.max.z, `${m} ${JSON.stringify(q)}`).toBeLessThanOrEqual(-0.9);
    });
    it('has somebody serving and somebody served, and not everybody there is', () => {
      for (const w of [4.5, 7.5, 12]) {
        const { k, parts } = made(room(w, 4.2));
        expect(k.people.filter((p) => p.apron !== 0)).toHaveLength(1);
        expect(k.people.length).toBeGreaterThanOrEqual(3);
        expect(k.people.length).toBeLessThanOrEqual(6);
        expect(parts.reduce((n, p) => n + p.g.getAttribute('position').count / 3, 0) / w).toBeLessThan(3400);
      }
    });
    it('has something to be seen over a high sill all across it', () => {
      for (const w of [4.5, 7.5, 12]) {
        const q = room(w, 4.2);
        const cells = new Set<number>();
        for (const { b } of made(q).parts) if (b.max.y > 1.1 && b.min.y < 2.4 && b.max.x - b.min.x < 1.6) for (let i = Math.floor((b.min.x / w) * 12); i <= (b.max.x / w) * 12; i++) cells.add(i);
        expect(cells.size).toBeGreaterThanOrEqual(11);
      }
    });
  });
