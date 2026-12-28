import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { porticoLights } from '../src/map/porticoLights';
import { lightBelow } from '../src/render/Dressing';
import { Kit } from '../src/slice/kit';
import { church } from '../src/slice/landmarks';

// GFX-MAP, step 205: the way into St Paul's is at its west end, which was a brick wall 25 m wide with nothing on it.
describe('the church on the piazza', () => {
  const L = 46;
  const W = 24;
  const k = new Kit();
  church(k, new Map(['lmk:clock', 'lmk:leadSq', 'lmk:leadSqLit'].map((n) => [n, new THREE.MeshBasicMaterial()])), L, W);
  const names = new Set(k.pack(false).map((p) => p.name));
  const g = k.build(new Map([...names].map((n) => [n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
  const first = (from: [number, number, number], way: [number, number, number]): string => new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way)).intersectObjects(g.children)[0]?.object.name.slice(6) ?? '';

  it('has a door in the middle of its west end, and a window each side and over it', () => {
    const at = (y: number, z: number): string => first([-L / 2 - 8, y, z], [1, 0, 0]);
    expect(at(2, 0.5)).toBe('paint');
    const glass = (y: number): number => { let n = 0; for (let z = -W / 2; z < W / 2; z += 0.25) if (at(y, z).startsWith('lmk:lead')) n++; return n; };
    expect(glass(6.1)).toBeGreaterThan(8);
    expect(glass(9.6)).toBeGreaterThan(2);
  });
  it('is nowhere blank for more than a few metres, there or under the portico', () => {
    for (const [x, way] of [[-L / 2 - 8, 1], [L / 2 - 1.5, -1]] as const) {
      let run = 0;
      let most = 0;
      for (let z = -W / 2 + 0.6; z < W / 2 - 0.6; z += 0.1) {
        run = first([x, 5.2, z], [way, 0, 0]) === 'brickRed' ? run + 0.1 : 0;
        most = Math.max(most, run);
      }
      expect(most).toBeLessThan(5);
    }
  });
  // Step 327: its beam floated two metres before its columns, and the great eaves it is known for were not there.
  const hit = (from: [number, number, number], way: [number, number, number]): { name: string; at: THREE.Vector3 } | null => {
    const h = new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way)).intersectObjects(g.children)[0];
    return h ? { name: h.object.name.slice(6), at: h.point } : null;
  };
  it('has its beam over its columns, and under a ceiling of timber', () => {
    const beam = hit([L / 2 + 9, 9.2, W / 6], [-1, 0, 0])!;
    expect(beam.name).toBe('portland');
    expect(beam.at.x).toBeLessThan(L / 2 + 0.15);
    expect(hit([L / 2 - 3, 6, 0.7], [0, 1, 0])!.name).toBe('timber');
  });
  it('has eaves on a row of great brackets, and a gable that stands back under them', () => {
    let rows = 0;
    let on = false;
    for (let z = -W / 2; z < W / 2; z += 0.05) {
      const h = hit([L / 2 + 9, 10.65, z], [-1, 0, 0]);
      const now = h?.name === 'timber' && h.at.x > L / 2 + 0.8;
      if (now && !on) rows++;
      on = now;
    }
    expect(rows).toBeGreaterThan(12);
    const eaves = hit([L / 2 + 9, 11.25, 0.7], [-1, 0, 0])!.at.x;
    expect(eaves - hit([L / 2 + 9, 13, 4], [-1, 0, 0])!.at.x).toBeGreaterThan(0.6);
  });
  it('has two lanterns that light the ground under it', () => {
    const ring = [-L / 2, -W / 2, L / 2, -W / 2, L / 2, W / 2, -L / 2, W / 2];
    const lights = porticoLights({ landmarks: [{ id: 'church', x: 0, z: 0, ring }, { id: 'market', x: 90, z: 0 }] } as never);
    expect(lights).toHaveLength(2);
    for (const l of lights) {
      // Where the church has them: right over the light, its lamp.
      expect(hit([l.x, 1, l.z], [0, 1, 0])!.at.y).toBeCloseTo(l.y! - 0.3, 1);
      expect(lightBelow(l.type, undefined, l.x, l.z, 0)!.r).toBeGreaterThan(5);
    }
  });
});
