import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { HOUSE_FLAG } from '../src/config';
import type { NavData } from '../src/map/types';
import { flagPlaces, houseFlag } from '../src/slice/houseFlags';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 379: the flags on houses were stiff plain boards, baked.
const nav = (s: string): NavData => JSON.parse(readFileSync(`public/assets/map/${s}nav.json`, 'utf8')) as NavData;
describe('flags on houses', () => {
  it('have their places in the map, each looking out from its wall, high up', () => {
    for (const s of ['']) {
      const l = nav(s).flags!;
      expect(l.length).toBeGreaterThan(3);
      for (const [, y, , nx, nz] of l) {
        expect(Math.hypot(nx, nz)).toBeCloseTo(1, 1);
        expect(y).toBeGreaterThan(8);
      }
    }
  });
  it('are not on a house that is scaffolded', () => {
    const n = { kerbHeight: 0.14, flags: [[5, 12, 0, 0, 1], [25, 12, 0, 0, 1]], scaffolds: [{ a: [0, 0], b: [10, 0], h: 16 }] } as unknown as NavData;
    expect(flagPlaces(n).map((f) => f[0])).toEqual([25]);
  });
  it('are cloth: hung in pleats from the pole, still along it and loose below, clear of the wall', () => {
    const k = new Kit();
    houseFlag(k, 0);
    const mats = new Map(['valance', 'iron', 'brass', 'paint'].map((n) => { const m = new THREE.MeshStandardMaterial(); m.name = n; return [n, m] as const; }));
    const g = k.build(mats);
    let [x0, x1, z0, still, loose, tris] = [9, -9, 9, 0, 0, 0];
    g.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      tris += m.geometry.getAttribute('position').count / 3;
      if (m.material !== mats.get('valance')) return;
      const [p, uv] = [m.geometry.getAttribute('position'), m.geometry.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) {
        x0 = Math.min(x0, p.getX(i));
        x1 = Math.max(x1, p.getX(i));
        z0 = Math.min(z0, p.getZ(i));
        if (Math.abs(uv.getY(i)) < 1e-4) still++;
        if (uv.getY(i) > 0.4) loose++;
        expect(uv.getY(i)).toBeLessThanOrEqual(HOUSE_FLAG.deep * HOUSE_FLAG.loose + 1e-4);
      }
    });
    expect(x1 - x0).toBeGreaterThan(0.2);
    expect(z0).toBeGreaterThan(0.6);
    expect(still).toBeGreaterThan(20);
    expect(loose).toBeGreaterThan(20);
    expect(tris).toBeLessThan(2600);
  });
});
