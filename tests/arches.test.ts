import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { type WindowStyle, sash, surround } from '../src/slice/facade';
import { doorcase } from '../src/slice/house';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 380: stones and bricks over doors and windows were square blocks set round a curve, with wedges of nothing between.
const names = ['stuccoWhite', 'rubbed', 'portland'];
function covered(build: (k: Kit) => void, over: number): { at: (x: number, y: number) => boolean; tris: number } {
  const k = new Kit();
  k.lean = true;
  build(k);
  const mats = new Map(names.map((n) => [n, new THREE.MeshStandardMaterial({ name: n })] as const));
  const list: THREE.Triangle[] = [];
  k.build(mats).traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const p = m.geometry.getAttribute('position');
    const ix = m.geometry.index;
    const v = (i: number): THREE.Vector3 => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(i) : i);
    for (let i = 0; i < (ix ? ix.count : p.count); i += 3) list.push(new THREE.Triangle(v(i), v(i + 1), v(i + 2)));
  });
  const n = new THREE.Vector3();
  const face = list.filter((t) => Math.abs(t.getNormal(n).z) > 0.9 && Math.min(t.a.z, t.b.z, t.c.z) > over);
  return { tris: list.length, at: (x, y) => face.some((t) => new THREE.Triangle(t.a.clone().setZ(0), t.b.clone().setZ(0), t.c.clone().setZ(0)).containsPoint(new THREE.Vector3(x, y, 0))) };
}

describe('arches', () => {
  it('of stone over a door are whole all round', () => {
    const a = covered((k) => doorcase(k, 0, 2, 'stuccoWhite', 0xffffff), 0.02);
    let [seen, all] = [0, 0];
    for (let i = 1.37; i < 179; i++)
      for (const r of [0.54, 0.62, 0.7]) {
        all++;
        if (a.at(Math.cos((i * Math.PI) / 180) * r, 2.5 + Math.sin((i * Math.PI) / 180) * r)) seen++;
      }
    expect(seen).toBe(all);
    expect(a.tris).toBeLessThan(500);
  });
  it('of brick over a window have mortar between the bricks, and not the wall', () => {
    for (const dress of ['flat', 'arch'] as const) {
      const o = { x: 0, y: 1, w: 1.1, h: 2 };
      const a = covered((k) => surround(k, o, { dress, stone: 'portland', stoneColor: 0xffffff } as WindowStyle), 0.004);
      let miss = 0;
      for (let x = 0.03; x < 1.07; x += 0.0031) if (!a.at(x, 3.24)) miss++;
      expect(miss).toBe(0);
    }
  });
  // Step 508: its joints are 5 mm wide, less than a pixel from across the road: white ones were rows of dashes there, that crawled as one rode by.
  it('of brick has joints near enough the bricks in colour not to break up', () => {
    for (const arch of [undefined, 0x8a6a44]) {
      const k = new Kit();
      k.lean = true;
      surround(k, { x: 0, y: 1, w: 1.1, h: 2 }, { dress: 'flat', stone: 'portland', stoneColor: 0xffffff, arch } as WindowStyle);
      const light = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('rubbed')!.map((g) => ({ z: g.getAttribute('position').getZ(0), n: g.getAttribute('position').getZ(2), l: g.getAttribute('color').getX(0) * 0.3 + g.getAttribute('color').getY(0) * 0.6 + g.getAttribute('color').getZ(0) * 0.1 }));
      const joint = light.find((p) => Math.abs(p.z - 0.011) < 1e-4)!.l;
      const bricks = light.filter((p) => Math.abs(p.z - 0.016) < 1e-4 && Math.abs(p.n - 0.016) < 1e-4).map((p) => p.l);
      const mean = bricks.reduce((a, b) => a + b, 0) / bricks.length;
      expect(joint).toBeGreaterThan(mean * 1.2);
      expect(joint).toBeLessThan(mean * 2.6);
    }
  });
});

// Step 508: from the pavement one looked up between the two halves of a sash window, a bright crack across every one of them.
describe('a sash window', () => {
  it('has its two rails lapped where they meet', () => {
    const k = new Kit();
    k.lean = true;
    const o = { x: 0, y: 1, w: 1.1, h: 2 };
    // (One that is shut.)
    sash(k, o, { dress: 'plain', panes: [3, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff } as WindowStyle, Object.assign(new Rng(1), { next: () => 0.9 }));
    const rails = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('paint')!.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)).filter((b) => b.max.x - b.min.x > 0.9 && b.max.y - b.min.y > 0.04 && b.min.y > 1.8 && b.max.y < 2.2).sort((a, b) => a.min.z - b.min.z);
    expect(rails).toHaveLength(2);
    // The outer comes down over the inner.
    expect(rails[1]!.min.y).toBeLessThan(rails[0]!.max.y - 0.02);
  });
});
