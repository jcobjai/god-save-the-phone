import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { type MergePlan, SWAPS, planFor } from '../src/slice/merge';

const std = (p: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.45, ...p });
const surface = (u: number, v: number) => {
  const t = () => {
    const x = new THREE.Texture();
    x.repeat.set(u, v);
    return x;
  };
  return { map: t(), normalMap: t(), roughnessMap: t() };
};

function library(): Map<string, THREE.Material> {
  const m = new Map<string, THREE.Material>();
  const metal = surface(1, 1);
  m.set('portland', std({ ...surface(1 / 2.4, 0.5), roughness: 1 }));
  m.set('iron', std({ ...metal, roughness: 1, metalness: 0.25 }));
  m.set('brass', std({ ...metal, roughness: 0.6, metalness: 0.9, envMapIntensity: 1 }));
  m.set('plastic', std({ roughness: 0.5 }));
  m.set('gloss', std({ roughness: 0.12, envMapIntensity: 0.8 }));
  m.set('taillamp', std({ roughness: 0.1, color: 0xc01820 }));
  m.set('mosaic', std({ map: new THREE.Texture(), roughness: 0.3 }));
  const sign = std({ map: new THREE.Texture(), emissive: 0xffffff, emissiveIntensity: 0.1 });
  m.set('sg:SIGN', sign);
  m.set('roadPaint', std({ roughness: 0.7, transparent: true, opacity: 0.86 }));
  m.set('paneGlass', new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.3, vertexColors: true }));
  for (const n of ['shop', 'room', 'lamp']) m.set(n, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  return m;
}

describe('which materials can share a draw (GFX-MAP)', () => {
  const m = library();
  const p = planFor(m, []);

  it('puts every plain textured surface and every plain untextured one into one material, each with its own numbers', () => {
    expect(p.plan.get('portland')).toEqual({ to: 'surf', data: [1, 1, 0, 0], repeat: [1 / 2.4, 0.5] });
    // Two materials on one set of textures share its layer.
    expect(p.plan.get('iron')).toEqual({ to: 'surf', data: [2, 1, 0.25, 0], repeat: [1, 1] });
    expect(p.plan.get('brass')).toEqual({ to: 'surf', data: [2, 0.6, 0.9, 0], repeat: [1, 1] });
    // No textures: the blank layer.
    expect(p.plan.get('plastic')).toEqual({ to: 'surf', data: [0, 0.5, 0, 0] });
    expect(p.plan.get('gloss')).toEqual({ to: 'surf', data: [0, 0.12, 0, 0] });
    expect(p.layers.length).toBe(2);
    expect(p.layers[0]!.map).toBe((m.get('portland') as THREE.MeshStandardMaterial).map);
    expect(p.layers[1]!.normalMap).toBe((m.get('iron') as THREE.MeshStandardMaterial).normalMap);
  });

  it('puts the unlit ones into another, numbered in the order they are listed', () => {
    expect(p.plan.get('shop')).toEqual({ to: 'unlit', data: [0, 0, 0, 0] });
    expect(p.plan.get('room')).toEqual({ to: 'unlit', data: [1, 0, 0, 0] });
    expect(p.plan.get('lamp')).toEqual({ to: 'unlit', data: [2, 0, 0, 0] });
    expect(p.unlit).toEqual(['shop', 'room', 'lamp']);
  });

  it('takes a material that is one picture and no more when it is named, flat and as rough as it was', () => {
    const q = planFor(m, ['mosaic']);
    expect(q.plan.get('mosaic')).toEqual({ to: 'surf', data: [3, 0.3, 0, 0], repeat: [1, 1] });
    expect(q.layers[2]).toEqual({ map: (m.get('mosaic') as THREE.MeshStandardMaterial).map, normalMap: null, roughnessMap: null });
    // Naming one that glows changes nothing.
    expect(planFor(m, ['sg:SIGN']).plan.has('sg:SIGN')).toBe(false);
  });

  it('leaves a picture finer than a layer in its own material: the ground is seen from a metre away', () => {
    const big = library();
    const s = big.get('portland') as THREE.MeshStandardMaterial;
    for (const t of [s.map!, s.normalMap!, s.roughnessMap!]) t.image = { width: 2048, height: 2048 };
    expect(planFor(big, [], 1024).plan.has('portland')).toBe(false);
    // A little wider than a layer is let in (brick, at one and a half).
    for (const t of [s.map!, s.normalMap!, s.roughnessMap!]) t.image = { width: 1536, height: 1024 };
    expect(planFor(big, [], 1024).plan.has('portland')).toBe(true);
  });

  it('swaps only lines that the stock shaders really have', () => {
    expect(SWAPS.length).toBeGreaterThan(3);
    for (const [chunk, find] of SWAPS) expect(THREE.ShaderChunk[chunk].includes(find), `${chunk}: ${find}`).toBe(true);
    // How much of the sky a surface shows is the scene's to say, as it is for the materials they replace.
    expect(SWAPS.some(([c]) => c.startsWith('envmap'))).toBe(false);
  });

  it('leaves alone anything that is more than that: a colour of its own, a glow, a single picture, see-through, a lacquer', () => {
    for (const n of ['taillamp', 'mosaic', 'sg:SIGN', 'roadPaint', 'paneGlass']) expect(p.plan.has(n), n).toBe(false);
  });
});

describe('a kit built to a plan', () => {
  const mats = new Map<string, THREE.Material>([...library(), ['surf', std()], ['unlit', new THREE.MeshBasicMaterial()]]);
  const plan: MergePlan = new Map([
    ['portland', { to: 'surf', data: [1, 1, 0, 0.45], repeat: [0.5, 0.25] }],
    ['iron', { to: 'surf', data: [2, 1, 0.25, 0.45], repeat: [1, 1] }],
    ['plastic', { to: 'surf', data: [0, 0.5, 0, 0.45] }],
    ['room', { to: 'unlit', data: [1, 0, 0, 0] }],
    ['lamp', { to: 'unlit', data: [2, 0, 0, 0] }],
  ]);
  const kit = (): Kit => {
    const k = new Kit();
    k.box('portland', 0, 0, 0, 4, 3, 0.3);
    k.box('iron', 1, 0, 1, 0.1, 1, 0.1);
    k.box('plastic', 2, 0, 1, 0.3, 0.3, 0.3);
    k.sheet('room', 0, 1, 0.2, 1, 1);
    k.sheet('lamp', 0, 2, 0.2, 0.2, 0.2);
    k.sheet('paneGlass', 0, 1, 0.21, 1, 1);
    return k;
  };
  const tris = (o: THREE.Object3D): number => (o as THREE.Mesh).geometry.getAttribute('position').count / 3;

  it('without a plan is a mesh a material, as before', () => {
    const g = kit().build(mats);
    expect(g.children.map((o) => o.name).sort()).toEqual(['slice_iron', 'slice_lamp', 'slice_paneGlass', 'slice_plastic', 'slice_portland', 'slice_room']);
    for (const o of g.children) expect((o as THREE.Mesh).geometry.getAttribute('aSurf')).toBeUndefined();
  });

  it('with one is a mesh for the surfaces, one for the unlit, and the rest as they were, with every triangle still there', () => {
    const plain = kit().build(mats);
    const g = kit().build(mats, plan);
    expect(g.children.map((o) => o.name).sort()).toEqual(['slice_paneGlass', 'slice_surf', 'slice_unlit']);
    expect(g.children.reduce((a, o) => a + tris(o), 0)).toBe(plain.children.reduce((a, o) => a + tris(o), 0));
    const surf = g.getObjectByName('slice_surf') as THREE.Mesh;
    expect(surf.material).toBe(mats.get('surf'));
    expect(surf.castShadow).toBe(true);
    expect((g.getObjectByName('slice_unlit') as THREE.Mesh).castShadow).toBe(false);
    expect((g.getObjectByName('slice_paneGlass') as THREE.Mesh).geometry.getAttribute('aSurf')).toBeUndefined();
  });

  it('gives each vertex the numbers of the material it was made in', () => {
    const g = kit().build(mats, plan);
    const a = (g.getObjectByName('slice_surf') as THREE.Mesh).geometry.getAttribute('aSurf');
    expect(a.itemSize).toBe(4);
    const seen = new Map<number, number[]>();
    for (let i = 0; i < a.count; i++) seen.set(a.getX(i), [a.getX(i), a.getY(i), a.getZ(i), +a.getW(i).toFixed(2)]);
    expect([...seen.keys()].sort()).toEqual([0, 1, 2]);
    expect(seen.get(1)).toEqual([1, 1, 0, 0.45]);
    expect(seen.get(2)).toEqual([2, 1, 0.25, 0.45]);
    expect(seen.get(0)).toEqual([0, 0.5, 0, 0.45]);
    const u = (g.getObjectByName('slice_unlit') as THREE.Mesh).geometry.getAttribute('aSurf');
    expect(new Set(Array.from({ length: u.count }, (_, i) => u.getX(i)))).toEqual(new Set([1, 2]));
  });

  it('measures the picture in the geometry, since one material cannot repeat each of them differently', () => {
    const one = (p?: MergePlan): THREE.BufferAttribute => {
      const k = new Kit();
      k.box('portland', 0, 0, 0, 4, 3, 0.3);
      return (k.build(mats, p).children[0] as THREE.Mesh).geometry.getAttribute('uv') as THREE.BufferAttribute;
    };
    const before = one();
    const after = one(plan);
    let moved = 0;
    for (let i = 0; i < before.count; i++) {
      expect(after.getX(i)).toBeCloseTo(before.getX(i) * 0.5, 5);
      expect(after.getY(i)).toBeCloseTo(before.getY(i) * 0.25, 5);
      if (before.getX(i) !== 0 || before.getY(i) !== 0) moved++;
    }
    expect(moved).toBeGreaterThan(0);
  });

  it('does the same for the lighter form', () => {
    const k = kit();
    const l = new Kit();
    l.lite = { size: 0.1, span: 0.05, sides: 6, dense: 400, denseUnder: 0.5 };
    l.box('portland', 0, 0, 0, 4, 3, 0.3);
    l.box('plastic', 2, 0, 1, 0.3, 0.3, 0.3);
    l.sheet('room', 0, 1, 0.2, 1, 1);
    expect(l.buildLite(mats, plan).children.map((o) => o.name).sort()).toEqual(['slice_surf', 'slice_unlit']);
    expect(k.buildLite(mats, plan).children.length).toBe(0);
  });
});

describe('a layer with no picture of some kind (GFX-MAP)', () => {
  it('is blank in every layer, not only the first: a sign has no normal or roughness picture and must not read as a mirror', async () => {
    const { blankStack } = await import('../src/slice/merge');
    const rough = blankStack(2, 3, [255, 255, 255], true);
    expect([...rough]).toEqual(new Array(12).fill(255));
    const normal = blankStack(1, 3, [128, 128, 255], false);
    expect([...normal]).toEqual([128, 128, 255, 255, 128, 128, 255, 255, 128, 128, 255, 255]);
  });
});

// Step 216: far off, a street of shops cost a draw for each block's shop windows and another for its door stickers.
describe('glass, seen from far off', () => {
  const mats = library();
  mats.set('glass', new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.26, vertexColors: true }));
  const { plan } = planFor(mats, []);
  const k = new Kit();
  k.lite = GFX.fronts;
  k.sheet('glass', 0, 0, 0, 2, 2);
  k.sheet('paneGlass', 0, 4, 0, 1, 1);
  it('is one draw in the lite form, the shop windows marked; two in the full one', () => {
    expect(k.build(mats, plan).children.map((o) => o.name).sort()).toEqual(['slice_glass', 'slice_paneGlass']);
    const lite = k.buildLite(mats, plan).children as THREE.Mesh[];
    expect(lite.map((o) => o.name)).toEqual(['slice_paneGlass']);
    const g = lite[0]!.geometry;
    for (let i = 0; i < g.getAttribute('position').count; i++) expect(g.getAttribute('uv').getX(i) > 4, `${i}`).toBe(g.getAttribute('position').getY(i) < 3);
  });
  it('leaves the full form its own numbers', () => {
    const g = (k.build(mats, plan).children.find((o) => o.name === 'slice_glass') as THREE.Mesh).geometry;
    expect(g.getAttribute('uv').getX(0)).toBeLessThanOrEqual(1);
  });
});
