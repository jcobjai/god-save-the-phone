import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { NavData, NavProp } from '../src/map/types';
import { undersides, withSoffitLights } from '../src/map/undersides';
import { Kit } from '../src/slice/kit';
import { soffit } from '../src/slice/soffit';

// GFX-MAP, step 342: storeys that stand out over the pavement had a black sheet for an underside.
type T = [number, number, number, number, number, number, number];
/** A flat face x0..x1 by z0..z1 seen from below at `y`, in two triangles. */
const flat = (x0: number, z0: number, x1: number, z1: number, y: number): T[] => [[x0, z0, x1, z0, x1, z1, y], [x0, z0, x1, z1, x0, z1, y]];
const open = (): boolean => true;

describe('the undersides of what stands out over the street', () => {
  it('are found whole, with their edges', () => {
    const [u, ...more] = undersides(flat(0, 0, 14, 5, 6), open);
    expect(more.length).toBe(0);
    expect(u!.y).toBe(6);
    expect(u!.tris.length).toBe(2);
    expect(u!.edges.length).toBe(4);
    expect(u!.edges.reduce((s, [a, b]) => s + Math.hypot(b[0] - a[0], b[1] - a[1]), 0)).toBeCloseTo(38, 5);
  });
  it('are not cornices, theatre canopies or ceilings over a building or a passage', () => {
    expect(undersides(flat(0, 0, 14, 0.6, 9), open)).toEqual([]);
    expect(undersides(flat(0, 0, 14, 2, 3.89), open)).toEqual([]);
    expect(undersides(flat(0, 0, 14, 5, 6), (x) => x < 0)).toEqual([]);
    expect(undersides(flat(0, 0, 14, 2, 6), open).length).toBe(1);
  });
  it('have lamps along them, inside', () => {
    const [u] = undersides(flat(0, 0, 14, 5, 6), open);
    expect(u!.lamps.length).toBeGreaterThan(1);
    for (const [x, z] of u!.lamps) expect(x > 1 && x < 13 && Math.abs(z - 2.5) < 0.6).toBe(true);
  });
  it('get boards, beams across and a band at the edge, all under the old sheet and over a rider', () => {
    const [u] = undersides(flat(0, 0, 14, 5, 6), open);
    const k = new Kit();
    k.lean = true;
    soffit(k, u!, [0, 0]);
    const parts = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.values()].flat();
    expect(parts.length).toBeGreaterThan(8);
    for (const g of parts) {
      g.computeBoundingBox();
      const b = g.boundingBox!;
      expect(b.max.y).toBeLessThan(6);
      expect(b.min.y).toBeGreaterThan(5.5);
      expect(b.min.x > -0.01 && b.max.x < 14.01 && b.min.z > -0.01 && b.max.z < 5.01).toBe(true);
    }
  });
  it('have their lamps among the props, and no tree through them', () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(flat(0, 0, 14, 5, 6).flatMap(([a, b, c, d, e, f, y]) => [a, y, b, c, y, d, e, y, f]), 3));
    const mesh = new THREE.Mesh(g);
    mesh.name = 'bld_00_00';
    const props: NavProp[] = [{ type: 'tree', x: 7, z: 2, h: 0 }, { type: 'tree', x: 7, z: 9, h: 0 }, { type: 'bench', x: 7, z: 2, h: 0 }];
    const out = withSoffitLights({ props } as unknown as NavData, [], new THREE.Group().add(mesh)).props;
    expect(out.filter((p) => p.type === 'tree').map((p) => p.z)).toEqual([9]);
    expect(out.filter((p) => p.type === 'bench').length).toBe(1);
    expect(out.filter((p) => p.type === 'passage_lamp').length).toBeGreaterThan(1);
  });
});
