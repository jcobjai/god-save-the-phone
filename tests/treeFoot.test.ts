import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { onLawns } from '../src/map/treeRoom';
import type { NavData } from '../src/map/types';
import { TileSoup } from '../src/render/tileSoup';
import { farTree } from '../src/render/Dressing';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { FineProps } from '../src/slice/props';
import { tree, treeFoot } from '../src/slice/tree';

// GFX-MAP, step 287: every tree stood in a square iron plate, in the middle of a lawn as on a pavement.
describe('what is at the foot of a tree', () => {
  const mats = new Map<string, THREE.Material>();
  const materials = { get: (n: string) => mats.get(n) ?? mats.set(n, new THREE.MeshStandardMaterial()).get(n), has: () => true, set: (n: string, m: THREE.Material) => mats.set(n, m), keys: () => mats.keys() } as unknown as Map<string, THREE.Material>;
  const drawn = (soft?: true): Record<string, number> => {
    const p = new FineProps([{ type: 'tree', x: 0, z: 0, ...(soft ? { soft } : {}) }] as never, 0.14, materials, () => undefined);
    p.update(new THREE.Vector3(0, 2, 5));
    return Object.fromEntries((p.root.children as THREE.InstancedMesh[]).filter((m) => m.count > 0).map((m) => [m.name, m.count]));
  };
  it('is an iron grille on a pavement and earth on a lawn, and never both', () => {
    const [hard, soft] = [Object.keys(drawn()), Object.keys(drawn(true))];
    expect(hard.some((n) => n.startsWith('prop_tree_grille'))).toBe(true);
    expect(hard.some((n) => n.startsWith('prop_tree_earth'))).toBe(false);
    expect(soft.some((n) => n.startsWith('prop_tree_earth'))).toBe(true);
    expect(soft.some((n) => n.includes('iron'))).toBe(false);
  });
  it('is no part of the tree itself', () => {
    const k = new Kit();
    tree(k);
    expect(k.pack(false).map((m) => m.name)).not.toContain('iron');
  });
  it('lies flat, and is not dear', () => {
    for (const soft of [false, true]) {
      const k = new Kit();
      treeFoot(k, soft);
      const parts = k.pack(false);
      let n = 0;
      for (const m of parts) for (let i = 0; i < m.position.length; i += 3) {
        n++;
        expect(m.position[i + 1]).toBeLessThan(0.12);
        expect(Math.hypot(m.position[i]!, m.position[i + 2]!)).toBeLessThan(0.95);
      }
      expect(n / 3).toBeLessThan(700);
    }
  });
  it('on a lawn has no hard rim: grass stands over an uneven edge, and the earth is mottled (step 364)', () => {
    const k = new Kit();
    treeFoot(k, true);
    const parts = k.pack(false);
    const all = parts.flatMap((m) => Array.from({ length: m.position.length / 3 }, (_, i) => ({ m: m.name, x: m.position[i * 3]!, y: m.position[i * 3 + 1]!, z: m.position[i * 3 + 2]!, c: m.color[i * 3]! })));
    const rim = all.filter((p) => p.m === 'canvas' && p.y < 0.01).map((p) => Math.hypot(p.x, p.z));
    expect(Math.max(...rim) - Math.min(...rim.filter((r) => r > 0.4))).toBeGreaterThan(0.12);
    expect(all.filter((p) => p.y > 0.05 && Math.hypot(p.x, p.z) > 0.5).length).toBeGreaterThan(30);
    expect(new Set(all.filter((p) => p.m === 'canvas').map((p) => p.c.toFixed(3))).size).toBeGreaterThan(40);
  });
  it('is no orange under a lamp: bark and earth are near grey, and the earth is not one flat tone (step 325)', () => {
    const warm = (hex: number): number => ((c) => c.r / c.b)(new THREE.Color(hex));
    const { foot, kinds } = GFX.tree;
    for (const hex of [...foot.earth, foot.far]) expect(warm(hex)).toBeLessThan(2);
    for (const kind of kinds) expect(warm(kind.bark)).toBeLessThan(1.45);
    expect(new Set(foot.earth).size).toBeGreaterThan(2);
  });
  it('the map says which: by whether there is a lawn under it', () => {
    const nav = { props: [{ type: 'tree', x: 1, z: 0 }, { type: 'tree', x: -1, z: 0 }, { type: 'bin', x: 1, z: 0 }], roads: { edges: [{ points: [[-9, 5], [9, 5 + 18 * Math.tan(0.3)]] }, { points: [[-90, 50], [9, 50]] }] } } as unknown as NavData;
    // The grille lies square with the nearest road.
    expect(onLawns(nav, () => false).props[1]!.along).toBeCloseTo(Math.PI / 2 + 0.3, 5);
    expect(onLawns(nav, (x) => x > 0).props.map((p) => p.soft)).toEqual([true, undefined, undefined]);
  });
  it('and from far off the same', () => {
    const count = (soft?: boolean): string => {
      const s = new TileSoup();
      farTree(s, new TileSoup(), 7, undefined, soft);
      return JSON.stringify([...s.geometry().getAttribute('color').array].slice(0, 4000));
    };
    expect(count(true)).not.toBe(count(false));
  });
});
