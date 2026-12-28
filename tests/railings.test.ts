import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { RAIL, railEnd, railPanel, railProps } from '../src/slice/railings';

/** Panels as the bake writes them: a quad each, standing on y 0.14. */
const baked = (panels: readonly (readonly [number, number, number, number])[]): THREE.Group => {
  const [at, index]: [number[], number[]] = [[], []];
  for (const [x0, z0, x1, z1] of panels) {
    const n = at.length / 3;
    at.push(x0, 0.14, z0, x1, 0.14, z1, x1, 1.39, z1, x0, 1.39, z0);
    index.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const m = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setIndex(index));
  m.name = 'cut_0_0';
  const other = new THREE.Mesh(new THREE.BoxGeometry());
  other.name = 'bld_0_0';
  return new THREE.Group().add(m, other);
};

// GFX-MAP, step 492: the railings round every square and churchyard were flat pictures of slats, wherever one rode past them.
describe('railings round the gardens', () => {
  const all = railProps(baked([[0, 0, 2.4, 0], [2.4, 0, 4.6, 0], [4.6, 0, 4.6, 2.3], [10, 5, 10, 7.4]]));
  it('stand where the map has them, as long as they are there', () => {
    const rails = all.filter((p) => p.type === 'rail');
    expect(rails).toHaveLength(4);
    expect(rails[1]).toMatchObject({ x: 3.5, z: 0, y: 0.14 });
    expect(rails[1]!.wide).toBeCloseTo(2.2 / RAIL.long, 3);
    // Its own +x is along it: (cos h, sin h).
    for (const [i, [dx, dz]] of ([[1, 0], [1, 0], [0, 1], [0, 1]] as const).entries()) {
      expect(Math.cos(rails[i]!.h!)).toBeCloseTo(dx, 4);
      expect(Math.sin(rails[i]!.h!)).toBeCloseTo(dz, 4);
    }
  });
  it('with a post at the end of each run, where no other begins', () => {
    const ends = all.filter((p) => p.type === 'rail_end');
    expect(ends.map((p) => [p.x, p.z])).toEqual([[4.6, 2.3], [10, 7.4]]);
  });
  it('are round bars with points on two rails between stouter posts, and cheap', () => {
    const k = new Kit();
    k.lean = true;
    railPanel(k);
    const parts = k.pack(false);
    const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
    for (const p of parts) p.position.forEach((v, i) => ([lo[i % 3]!, hi[i % 3]!] = [Math.min(lo[i % 3]!, v), Math.max(hi[i % 3]!, v)]));
    expect(lo[1]).toBeCloseTo(0, 2);
    expect(hi[1]).toBeGreaterThan(1.15);
    expect(hi[1]).toBeLessThan(1.4);
    expect(hi[0]! - lo[0]!).toBeLessThan(RAIL.long + 0.12);
    // Something to it from the side, not a sheet.
    expect(hi[2]! - lo[2]!).toBeGreaterThan(0.1);
    const tris = parts.reduce((n, p) => n + p.position.length / 9, 0);
    expect(tris).toBeGreaterThan(200);
    expect(tris).toBeLessThan(560);
    const e = new Kit();
    e.lean = true;
    railEnd(e);
    expect(e.pack(false).reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(140);
  });
});
