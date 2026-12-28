import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { bakery } from '../src/slice/bakery';
import { Faces } from '../src/slice/faces';
import { PASTRIES, croissant, doily, pastry, roll } from '../src/slice/pastries';
import { made, room } from './lib/rooms';

// GFX-MAP, step 705: what lay in a pastry shop's window was made of hexagons, on a bare white block.
const one = (put: (o: Faces) => void) => made((k) => { const o = new Faces(); put(o); o.put(k); }, room(5, 3));
describe('what a pastry shop has in its window', () => {
  it('is of four kinds, each on its tray, and light', () => {
    for (const what of PASTRIES) {
      const { parts, tris } = one((o) => pastry(o, what, 0, 0, 0, 3));
      const { b } = parts[0]!;
      expect(tris, what).toBeGreaterThan(30);
      expect(tris, what).toBeLessThan(90);
      expect(b.min.y, what).toBeGreaterThan(-0.001);
      expect(b.max.y, what).toBeLessThan(0.13);
      expect(Math.max(-b.min.x, b.max.x), what).toBeLessThan(0.06);
      expect(Math.max(-b.min.z, b.max.z), what).toBeLessThan(0.068);
    }
  });
  it('lies on a paper edge, and the whole window is not dearer than it may be', () => {
    const { parts } = one((o) => doily(o, 0, 2, 0.5, 0));
    expect(parts[0]!.b.max.x).toBeLessThanOrEqual(2.001);
    expect(parts[0]!.b.min.y).toBeGreaterThan(0.43);
    expect(made(bakery, { ...room(8, 4.2), look: 1 << 5 }).tris).toBeLessThan(15000);
  });
});
// Step 706.
describe('a croissant', () => {
  const { parts, tris } = one((o) => croissant(o, 0, 0, 0, 0.16, 0, 0xc98a42));
  const at = parts[0]!.g.getAttribute('position');
  it('is bent, thick in the middle and thin at its ends', () => {
    expect(tris).toBeLessThan(36);
    const high = (x0: number, x1: number): number => { let h = 0; for (let i = 0; i < at.count; i++) if (at.getX(i) >= x0 && at.getX(i) <= x1) h = Math.max(h, at.getY(i)); return h; };
    expect(high(-0.02, 0.02)).toBeGreaterThan(high(0.06, 0.1) * 1.6);
    const mid = new THREE.Vector3();
    let n = 0;
    for (let i = 0; i < at.count; i++) if (Math.abs(at.getX(i)) > 0.06) { mid.add(new THREE.Vector3().fromBufferAttribute(at, i)); n++; }
    expect(Math.abs(mid.z / n)).toBeGreaterThan(0.015);
  });
  it('has no dearer a roll beside it', () => {
    expect(one((o) => roll(o, 0, 0, 0, 0.06, 0.045, 0xc98a42, 1)).tris).toBeLessThan(28);
  });
});
