import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CLOTH, bookRow, bookcase, volumes } from '../src/slice/bookcase';
import { Kit } from '../src/slice/kit';
import { room } from './lib/rooms';

// GFX-MAP, step 553: the shelves of every bookshop (128 fronts on the two maps) were toy bricks in eight strong colours, one hand apart.
describe('a shelf of books', () => {
  const rows = Array.from({ length: 40 }, (_, i) => volumes(i * 71, 3, 0.32));
  it('is full, its books side by side and under the next shelf', () => {
    for (const row of rows) {
      let taken = 0;
      row.forEach((b, i) => {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + b.w).toBeLessThanOrEqual(3);
        expect(b.y + b.h).toBeLessThan(0.32);
        const next = row[i + 1];
        if (next && next.y === 0 && b.y === 0) expect(next.x).toBeGreaterThanOrEqual(b.x + b.w - 1e-9);
        if (b.y === 0) taken += b.w;
      });
      expect(taken / 3).toBeGreaterThan(0.8);
    }
  });
  it('has sets of one height and colour, some piles, some that lean, and most with something on the back', () => {
    const all = rows.flat();
    expect(rows.some((r) => r.some((b, i) => i > 1 && [r[i - 1]!, r[i - 2]!].every((o) => o.color === b.color && o.h === b.h && o.y === 0)))).toBe(true);
    expect(all.some((b) => b.y > 0)).toBe(true);
    expect(all.some((b) => b.lean > 0.05)).toBe(true);
    expect(all.filter((b) => b.mark).length / all.length).toBeGreaterThan(0.6);
    expect(new Set(all.map((b) => b.color)).size).toBeGreaterThan(20);
    // Cloth and paper: none as strong as a toy.
    for (const c of CLOTH) {
      const s = { h: 0, s: 0, l: 0 };
      new THREE.Color().setHex(c, THREE.LinearSRGBColorSpace).getHSL(s);
      expect(s.s * (1 - Math.abs(2 * s.l - 1)), c.toString(16)).toBeLessThan(0.45);
    }
  });
  it('stands in a dark case on the back wall, and is a few blocks from across the street', () => {
    const q = room(8, 4.2);
    const k = new Kit();
    k.lean = true;
    bookcase(k, q);
    const soup = (l: THREE.BufferGeometry[]): number => l.reduce((n, g) => n + g.getAttribute('position').count / 3, 0);
    const near = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat();
    expect(soup(near)).toBeLessThan(11000);
    for (const g of near) {
      g.computeBoundingBox();
      expect(g.boundingBox!.min.z).toBeGreaterThan(-4.2);
      expect(g.boundingBox!.max.z).toBeLessThan(-3.8);
      expect(g.boundingBox!.min.x).toBeGreaterThan(q.x0);
      expect(g.boundingBox!.max.x).toBeLessThan(q.x1);
    }
  });
  it('is the same row in a box out in the street, every face turned outwards', () => {
    const k = new Kit();
    bookRow(k, 'card', 5, 1.2, 0.36, 0.2);
    const l = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('card')!;
    let front = 0;
    for (const g of l) {
      const [p, n] = [g.getAttribute('position'), g.getAttribute('normal')];
      for (let i = 0; i < p.count; i += 3) {
        if (n.getZ(i) > 0.9) front++;
        expect(n.getZ(i)).toBeGreaterThan(-0.01);
        expect(n.getY(i)).toBeGreaterThan(-0.35);
      }
    }
    expect(front).toBeGreaterThan(40);
  });
});
