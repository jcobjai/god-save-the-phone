import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { Rng } from '../src/core/rng';
import { GFX } from '../src/config';
import { hallWall } from '../src/slice/hallWall';
import { Kit } from '../src/slice/kit';
import { lodgeFace, range } from '../src/slice/market';

// GFX-MAP, step 524: from inside, the market hall was four bare slabs under a glass roof.
const [w, n, top] = [3.4, 6, 8.6];
const lean = (build: (k: Kit) => void): Kit => {
  const k = new Kit();
  k.lean = true;
  build(k);
  return k;
};

describe('the walls inside the market hall', () => {
  const k = lean((k) => hallWall(k, 0, w, n, top, new Rng(1)));
  const g = k.build(new Map([...new Set(k.pack(false).map((p) => p.name))].map((m) => [m, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })])));
  g.updateMatrixWorld(true);
  const ray = new THREE.Raycaster();
  const along = (y: number): { name: string; z: number }[] => {
    const l = [];
    for (let x = 0.4; x < w * n - 0.3; x += 0.37) {
      ray.set(new THREE.Vector3(x, y, 2), new THREE.Vector3(0, 0, -1));
      const h = ray.intersectObjects(g.children)[0];
      l.push({ name: h?.object.name.slice(6) ?? '', z: h?.point.z ?? -99 });
    }
    return l;
  };
  it('have doors and windows below and sashes above', () => {
    const share = (y: number): number => { const l = along(y); return l.filter((h) => ['paneGlass', 'paint'].includes(h.name)).length / l.length; };
    expect(share(2)).toBeGreaterThan(0.4);
    expect(share(6.4)).toBeGreaterThan(0.25);
  });
  it('keep out of the way of who rides along them, and let nobody look through', () => {
    for (const y of [0.4, 1.2, 3.3, 5, 7.9]) for (const h of along(y)) {
      expect(h.z).toBeLessThan(0.3);
      expect(h.z).toBeGreaterThan(-0.6);
    }
  });
  it('are the backs of its ranges, and stay clear of the shops in them', () => {
    const deep = 6.4;
    const back = (k: Kit): number => k.pack(false).filter((p) => p.name === 'paneGlass').reduce((c, p) => { for (let i = 2; i < p.position.length; i += 9) if (p.position[i]! < -deep + 0.4) c++; return c; }, 0);
    const r = lean((k) => range(k, 10, w, Array.from({ length: n }, () => ({ sign: 'sg:X', goods: 'gifts' as const })), top, deep, 0x204030, 0xc0a040, new Rng(1)));
    expect(back(r)).toBeGreaterThan(50);
    for (const p of k.pack(false)) for (let i = 0; i < p.position.length; i += 3) {
      expect(p.position[i + 2]! < -2.1).toBe(false);
      expect(p.position[i]! < -0.01 || p.position[i]! > w * n + 0.01).toBe(false);
    }
  });
});

// Step 528: by night a corner lodge was a tall white box with a row of toy bricks on its floor.
describe('the store in a corner lodge', () => {
  const k = lean((k) => lodgeFace(k, 9, 0.6, 10.2, new Rng(1)));
  const shop = k.pack(false).find((p) => p.name === 'shop')!;
  it('has something on its shelves most of the way up', () => {
    const { store, over, sill } = GFX.market.lodge;
    const rows = new Set<number>();
    for (let i = 0; i < shop.position.length; i += 3) {
      const [x, y, z] = [shop.position[i]!, shop.position[i + 1]!, shop.position[i + 2]!];
      expect(Math.abs(x)).toBeLessThan(store.wide / 2 + 0.01);
      expect(z).toBeGreaterThan(-store.deep - 0.01);
      if (z < -store.deep + 0.5 && Math.abs(x) < store.wide / 2 - 0.1) rows.add(Math.floor(y));
    }
    for (let y = sill; y < over - 2; y++) expect(rows.has(y), `${y}`).toBe(true);
    expect(shop.position.length / 9).toBeLessThan(3200);
  });
});
