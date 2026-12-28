import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { opera } from '../src/slice/opera';

// GFX-MAP, step 499: the opera house's portico on Bow Street is mapped as six posts and a gable, and each was baked as a
// house of its own: red, white and brown brick chimneys, and a strip of red brick wall hanging in the sky.
describe('the opera house on Bow Street', () => {
  const [L, W] = [26.1, 5.6];
  const k = new Kit();
  opera(k, L, W, { dim: 'dim', lit: 'lit' });
  const names = new Set(k.pack(false).map((p) => p.name));
  const g = k.build(new Map([...names].map((n) => [n, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
  const O = GFX.opera;
  const hit = (from: [number, number, number], way: [number, number, number]): { name: string; at: THREE.Vector3 } | undefined =>
    new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...way).normalize()).intersectObjects(g.children).map((h) => ({ name: h.object.name.slice(6), at: h.point }))[0];
  it('is all of one stone: no brick in it', () => {
    expect([...names].filter((n) => /brick/i.test(n))).toEqual([]);
  });
  it('has six columns, clear of each other, from the terrace to the beam', () => {
    for (const y of [O.foot + 2.5, O.beam - 1.6]) {
      let n = 0;
      let on = false;
      for (let x = -L / 2 + 0.05; x < L / 2; x += 0.04) {
        const at = hit([x, y, 20], [0, 0, -1]);
        const now = !!at && at.at.z > 0.4;
        if (now && !on) n++;
        on = now;
      }
      expect(n, String(y)).toBe(6);
    }
  });
  it('holds its gable up: what is over the columns stands on them, and there is no sky under it', () => {
    for (let x = -L / 2 + 1; x < L / 2 - 1; x += 0.7) {
      expect(hit([x, O.beam + 0.4, 20], [0, 0, -1])!.name, String(x)).toBe('portland');
      // Up from the terrace: a ceiling, from the wall behind to the columns.
      expect(hit([x, O.beam - 2, -W / 2 + 1.4], [0, 1, 0]), String(x)).toBeDefined();
    }
    expect(hit([0, O.ridge - 0.6, 20], [0, 0, -1])).toBeDefined();
    expect(hit([L / 2 - 1.5, O.ridge - 0.6, 20], [0, 0, -1])).toBeUndefined();
  });
  it('has a great window between each pair of them', () => {
    for (let i = 0; i < 5; i++) expect(['dim', 'lit'], String(i)).toContain(hit([(i - 2) * ((L - 3) / 5) + 0.3, O.foot + 4, 20], [0, 0, -1])!.name);
  });
  it('keeps to its own ground, but for the cornice', () => {
    const b = new THREE.Box3().setFromObject(g);
    expect(b.min.y).toBeGreaterThan(O.on - 0.4);
    expect(hit([0.4, (O.on + O.foot) / 2, 20], [0, 0, -1])!.name).toBe('portland');
    expect(b.max.z).toBeLessThan(W / 2 + 0.9);
    expect(Math.max(-b.min.x, b.max.x)).toBeLessThan(L / 2 + 0.9);
  });
});
