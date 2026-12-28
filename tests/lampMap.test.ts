import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRESSING } from '../src/config';
import { buildDressing } from '../src/render/Dressing';
import { GROUND_SUM, LEFT_BY_PATCH, OVER_PATCH, WALL_FOOT, lampAt, lampLit, lampPicture, lampUniforms, notBurnt, washed, setLampPicture, takesLamps } from '../src/render/lampMap';
import { applyLook, wetStone } from '../src/render/look';
import { dyed, dyedWhole } from '../src/people/shade';
import type { ShopSpec } from '../src/slice/shops';
import { FineProps } from '../src/slice/props';
import { shopLights } from '../src/slice/spill';
import { NAV } from './harness';
import { sum } from './sums';

// GFX-MAP, step 129: at night the paving under a lamp was bright and whoever walked over it stayed a black shape.
const WHITE = [1, 1, 1];
const AMBER = [0.6, 0.3, 0.1];

describe('the light of the street lamps, for what moves under them', () => {
  const p = lampPicture([0, 0, 30, 4], [20, 12], [...WHITE, ...AMBER])!;
  it('is brightest under a lamp, dims away from it and is nought beyond its reach', () => {
    const along = [0, 3, 6, 10, 15].map((d) => lampAt(p, -d, 0)[0]);
    for (let i = 1; i < along.length; i++) expect(along[i]!).toBeLessThan(along[i - 1]!);
    expect(along[0]!).toBeGreaterThan(0.9);
    expect(lampAt(p, -21.5, 0)).toEqual([0, 0, 0]);
    expect(lampAt(p, 900, -900)).toEqual([0, 0, 0]);
  });
  it('in the colour of the lamp', () => {
    const [r, , b] = lampAt(p, 30, 4);
    expect(r).toBeGreaterThan(b * 3);
    const [wr, , wb] = lampAt(p, 0, 0);
    expect(wb).toBeCloseTo(wr, 1);
  });
  it('and is smooth: no step a walker would flicker over', () => {
    for (let x = -20; x < 40; x += 0.1) expect(Math.abs(lampAt(p, x, 0)[0] - lampAt(p, x + 0.1, 0)[0])).toBeLessThan(0.05);
  });
  it('has no picture where there are no lamps', () => {
    expect(lampPicture([], [], [])).toBeNull();
  });
  it('fits the whole map in a small picture', () => {
    const big = lampPicture([0, 0, 1500, 1500], [20, 20], [...WHITE, ...WHITE])!;
    expect(big.w * big.h).toBeLessThanOrEqual(DRESSING.lampLit.most ** 2);
    expect(lampAt(big, 0, 0)[0]).toBeGreaterThan(0.8);
  });
});

const compiled = (m: THREE.Material, lib: 'standard' | 'lambert'): { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string } => {
  const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib[lib].vertexShader, fragmentShader: THREE.ShaderLib[lib].fragmentShader };
  m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return s;
};
describe('who takes it', () => {
  const takes = (m: THREE.Material, lib: 'standard' | 'lambert'): boolean => {
    const s = compiled(m, lib);
    return s.vertexShader.includes('vLampLit = lampOnto') && /indirectDiffuse \+= notBurnt\(vLampLit/.test(s.fragmentShader) && s.uniforms.uLampMap === lampUniforms.uLampMap;
  };
  it('people, joined up or in parts, and the plain figures and vehicles further off', () => {
    expect(takes(dyed({ stuff: 'skin', tint: 0xffffff }), 'standard')).toBe(true);
    expect(takes(dyedWhole([{ stuff: 'skin', tint: 0xffffff }]), 'standard')).toBe(true);
    expect(takes(applyLook(new THREE.MeshLambertMaterial(), { tiled: true, figure: true }), 'lambert')).toBe(true);
    expect(takes(applyLook(new THREE.MeshLambertMaterial(), { tiled: true, vehicle: true }), 'lambert')).toBe(true);
  });
  it('not whoever stands inside a shop, nor the buildings', () => {
    expect(takes(dyed({ stuff: 'skin', tint: 0xffffff, fill: 0.4 }), 'standard')).toBe(false);
    expect(takes(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'lambert')).toBe(false);
  });
  it('once, however often it is asked for', () => {
    const m = new THREE.MeshStandardMaterial();
    lampLit(m);
    lampLit(m);
    expect(compiled(m, 'standard').vertexShader.split('uniform sampler2D uLampMap').length).toBe(2);
  });
  it('and only once the lamps are lit', () => {
    setLampPicture(lampPicture([0, 0], [20], WHITE));
    expect(lampUniforms.uLampOn.value).toBe(0);
  });
});

describe('a lit shop lights whoever is at its window', () => {
  const shop = { id: 't', paint: 0, accent: 0, sign: 'sg:PERCH', goods: 'coffee', door: 0.5, lights: 4, riser: 0.4 } as ShopSpec;
  // A front along +x, so the street is on its +z side.
  const lights = shopLights([10, 20], [18, 20], shop)!;
  const p = lampPicture(lights.at, lights.reach, lights.level)!;
  it('on the street side, all along the glass, and warm', () => {
    for (const x of [11.5, 14, 16.5]) expect(lampAt(p, x, 21.5)[0]).toBeGreaterThan(0.1);
    const [r, , b] = lampAt(p, 14, 21.5);
    expect(r).toBeGreaterThan(b);
    expect(lampAt(p, 14, 21)[0]).toBeGreaterThan(lampAt(p, 14, 24)[0] * 2);
    expect(lampAt(p, 14, 21.2)[0]).toBeGreaterThan(lampAt(p, 14, 18)[0]);
  });
  it('and a boarded one or a house does not', () => {
    expect(shopLights([10, 20], [18, 20], { ...shop, goods: 'boarded' })).toBeNull();
    expect(shopLights([10, 20], [18, 20], { ...shop, goods: 'none' })).toBeNull();
  });
});

// Step 130: the bench beside them, the bin and the tree over them were still black.
describe('what stands in the street takes it too', () => {
  const mats = new Map<string, THREE.Material>();
  const materials = { get: (n: string) => mats.get(n) ?? mats.set(n, new THREE.MeshStandardMaterial()).get(n), has: () => true, set: (n: string, m: THREE.Material) => mats.set(n, m), keys: () => mats.keys() } as unknown as Map<string, THREE.Material>;
  const p = new FineProps([{ type: 'bench', x: 0, z: 4 }, { type: 'tree', x: 4, z: 4 }, { type: 'subway', x: 9, z: 9 }] as never, 0.12, materials, () => undefined);
  const all = p.root.children as THREE.InstancedMesh[];
  it('benches, bins and trees near by, but nothing below the pavement', () => {
    for (const m of all.filter((o) => /bench|tree/.test(o.name))) expect(takesLamps(m.material as THREE.Material), m.name).toBe(true);
    for (const m of all) if ((m.material as THREE.Material).userData.below) expect(takesLamps(m.material as THREE.Material), m.name).toBe(false);
  });
  it('each at its foot as a wall does (step 497)', () => {
    const keys = all.filter((o) => takesLamps(o.material as THREE.Material)).map((o) => (o.material as THREE.Material).customProgramCacheKey());
    expect(keys.length).toBeGreaterThan(3);
    for (const k of keys) expect(k).toMatch(/lamp-prop/);
  });
  it('and their plain forms further off, so that none changes as it comes near', () => {
    const d = buildDressing(NAV);
    for (const o of d.root.children) if (/^(dress|dressn|leaf|leafn)_/.test(o.name)) expect(takesLamps((o as THREE.Mesh).material as THREE.Material), o.name).toBe(true);
  });
});

// Step 131: a lamp a few metres from a wall lit the paving at its foot and nothing of the wall.
describe('the walls by a lamp', () => {
  const wall = lampLit(new THREE.MeshStandardMaterial(), 'wall');
  const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  wall.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  it('take it point by point, since a wall has corners only at its ends', () => {
    expect(s.fragmentShader).toContain('texture2D(uLampMap');
    expect(s.vertexShader).not.toContain('texture2D(uLampMap');
    expect(wall.customProgramCacheKey()).not.toBe(lampLit(new THREE.MeshStandardMaterial()).customProgramCacheKey());
  });
  it('the street\'s own plain surfaces do', () => {
    const src = readFileSync('src/slice/merge.ts', 'utf8');
    expect(src).toMatch(/lampLit\(surf, 'wall'/);
  });
  it('and the plain walls beyond them, with their likeness in the wet road, so that none changes colour as it comes near (step 132)', () => {
    expect(readFileSync('src/map/CityMap.ts', 'utf8')).toMatch(/material = lampLit\(applyLook\(.*'wall'\)/);
    // (The likeness is drawn with the walls' own material.)
    expect(readFileSync('src/gfx/gfx.ts', 'utf8')).toMatch(/twin = new THREE\.Mesh\(full, o\.material\)/);
    const city = lampLit(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'wall');
    const c = { uniforms: {}, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    city.onBeforeCompile(c as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(c.fragmentShader).toMatch(/indirectDiffuse \+= .*lampOnto/);
  });
});

// Step 151: whatever lay flat was taken for the ground, which has its own patch of light: so awnings, right under the lamps, were a cold blue in an amber street.
describe('what lies flat but not on the ground', () => {
  const share = sum(['up', 'y'], GROUND_SUM);
  it('takes the lamps too: an awning, a sill, the top of a box', () => {
    for (const y of [1, 2.4, 3]) expect(share(1, y)).toBe(1);
  });
  it('the paving, the kerb and a doorstep are left to their patch, and walls are lit from the patch up', () => {
    for (const y of [0, 0.14, 0.3]) expect(share(1, y)).toBe(0);
    for (const y of [0.3, 0.5, 3]) expect(share(0, y)).toBe(1);
  });
  // Step 183: the patch lies at 0.2 m and brightens all that is seen through it: the face of a kerb had both lights, and burned white.
  it('whatever is under the patch, however it faces, has the patch only: the face of a kerb, the foot of a wall, a shoe', () => {
    for (const up of [0, 0.5, 1]) for (const y of [0, 0.07, 0.14]) expect(share(up, y)).toBe(0);
    const m = lampLit(new THREE.MeshStandardMaterial());
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(s.vertexShader).toContain(OVER_PATCH.replaceAll('y)', 'lampP.y)'));
  });
  // Step 464: made for ground right under a lamp, the patch drew a burning line, 6 cm and some pixels high, along the foot of every wall.
  it('a wall is lit the same down to the pavement: what the patch does to its foot is taken off first', () => {
    const foot = new Function('up', 'y', 'px', `const { step, smoothstep } = this; return ${WALL_FOOT.replace('abs(dFdy(y))', 'px')};`);
    const near = (up: number, y: number, px = 0): number => foot.call({ step: (e: number, v: number) => (v < e ? 0 : 1), smoothstep: (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); } }, up, y, px);
    for (const y of [0.16, 0.19]) expect(near(0, y)).toBe(1);
    // (The patch is drawn a few pixels nearer than it is.)
    expect(near(0, 0.24, 0.02)).toBe(1);
    expect(near(0, 0.24)).toBe(0);
    // Not the kerb's face, nor what lies flat.
    expect(near(0, 0.1)).toBe(0);
    expect(near(1, 0.17)).toBe(0);
    for (const s of [compiled(lampLit(new THREE.MeshStandardMaterial(), 'wall'), 'standard'), compiled(lampLit(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'wall'), 'lambert')])
      expect(s.fragmentShader).toMatch(/#include <normal_fragment_begin>[\s\S]*wallFoot = footOf[\s\S]*outgoingLight \/= lampPatch\(.*\);\s*#include <opaque_fragment>/);
  });
  // Step 497: a cabinet's plinth, a planter, the foot of a post still had that line.
  it('so is what stands about on the pavement, near by', () => {
    const s = compiled(lampLit(new THREE.MeshStandardMaterial(), 'prop'), 'standard').fragmentShader;
    expect(s).toMatch(/wallFoot = footOf[\s\S]*notBurnt\(vLampLit \* propShare\(vLampAt\.y\)[\s\S]*outgoingLight \/= lampPatch\(.*\);\s*#include <opaque_fragment>/);
    for (const kind of ['Spot', 'Point']) expect(s).toMatch(new RegExp(`get${kind}LightInfo\\([^)]*directLight \\);\\s*directLight\\.color \\*= lampRest`));
  });
  // The patch multiplies all that is drawn there, the light of the rider's own lamp too: thirteen times over, under a white one.
  it('the light of a lamp nearby on the ground is what it is under a street lamp and away from one', () => {
    // The rebuilt fronts' and paving's, and the baked city's, whose look has the stock lights written out by then.
    for (const s of [compiled(lampLit(new THREE.MeshStandardMaterial(), 'wall'), 'standard'), compiled(lampLit(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'wall'), 'lambert')])
      for (const kind of ['Spot', 'Point']) expect(s.fragmentShader).toMatch(new RegExp(`get${kind}LightInfo\\([^)]*directLight \\);\\s*directLight\\.color \\*= lampRest`));
    const left = sum(['y', 'pools'], LEFT_BY_PATCH);
    expect(left(0.1, 12)).toBeCloseTo(1 / 13);
    expect(left(0.1, 0)).toBe(1);
    expect(left(2, 12)).toBe(1);
  });
  it('and most of the same is kept off what a puddle shows: that is light already', () => {
    const stone = compiled(wetStone(new THREE.MeshStandardMaterial(), false), 'standard').fragmentShader;
    const city = compiled(lampLit(applyLook(new THREE.MeshLambertMaterial(), { tiled: true }), 'wall'), 'lambert').fragmentShader;
    for (const f of [stone, city]) expect(f).toMatch(/seen \*= pow\(lampRest\(vLampAt\.y\), 0\.\d+\);/);
  });
  it('light comes through cloth', () => {
    const m = lampLit(new THREE.MeshStandardMaterial(), 'wall', { round: 'myShare', much: 'myPart' });
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(s as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
    expect(s.fragmentShader).toContain('lampOnto(vLampAt, lampN, myShare)');
    expect(s.fragmentShader).toContain('myPart * lampOnto');
    expect(DRESSING.lampLit.cloth.round).toBeGreaterThan(DRESSING.lampLit.wallRound);
    expect(DRESSING.lampLit.cloth.much).toBeLessThan(DRESSING.lampLit.wall);
    expect(readFileSync('src/slice/merge.ts', 'utf8')).toMatch(/lampLit\(surf, 'wall', \{.*cloth\.round.*cloth\.much/);
  });
});

// Step 485: Endell Street at night: a white shirt or a table top under a lamp burned like a lamp itself.
describe('what is white under a lamp', () => {
  it('is lit up to a bound, in its own colour; what is dimmer is left as it was', () => {
    expect(notBurnt([0.3, 0.2, 0.1])).toEqual([0.3, 0.2, 0.1]);
    const most = DRESSING.lampLit.burn.from + DRESSING.lampLit.burn.room;
    const white = notBurnt([6, 5, 4]);
    expect(white[0]).toBeLessThan(most);
    expect(white[0]).toBeGreaterThan(notBurnt([2, 2, 2])[0]);
    expect(white[1] / white[0]).toBeCloseTo(5 / 6, 5);
  });
  it('in the shader of whatever moves or stands about', () => {
    const m = lampLit(new THREE.MeshStandardMaterial());
    const s = { uniforms: {}, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
    m.onBeforeCompile(s as never, null as never);
    expect(s.fragmentShader).toContain('reflectedLight.indirectDiffuse += notBurnt(vLampLit');
  });
});

// Step 520: Seven Dials 535,-110: the rendered wall beside a lamp was one white-gold sheet, its courses and its windows' surrounds gone.
describe('a pale wall beside a lamp', () => {
  it('is held to a bound too, a little over what stands before it, so that it is still the brightest where the lamp is', () => {
    const W = DRESSING.lampLit.burn.wall;
    expect(notBurnt([W.from * 0.9, 0.1, 0.1], W)[0]).toBeCloseTo(W.from * 0.9, 9);
    const [near, far] = [notBurnt([6, 5, 4], W), notBurnt([2, 1.7, 1.3], W)];
    expect(near[0]).toBeGreaterThan(far[0]);
    expect(near[0]).toBeLessThan(W.from + W.room);
    expect(near[2] / near[0]).toBeCloseTo(4 / 6, 5);
    const s = compiled(lampLit(new THREE.MeshStandardMaterial(), 'wall'), 'standard').fragmentShader;
    expect(s).toMatch(/indirectDiffuse \+= washed\(notBurnt\([^;]*lampOnto\(vLampAt/);
  });
});

// Step 584: Short's Gardens at night: a red brick wall beside a warm lamp was the orange of a warning cone, for red times amber leaves nothing else.
describe('a strong colour under a warm lamp', () => {
  const sat = (c: readonly number[]): number => 1 - Math.min(...c) / Math.max(...c);
  const luma = (c: readonly number[]): number => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
  it('is washed out a little where it is bright, no brighter for it', () => {
    const red = [0.6, 0.12, 0.02] as const;
    const out = washed(red);
    expect(sat(out)).toBeLessThan(sat(red) - 0.1);
    expect(luma(out)).toBeCloseTo(luma(red), 6);
    expect(out[0]).toBeGreaterThan(out[1]);
  });
  it('stone, and what is dim, keep theirs', () => {
    expect(washed([0.6, 0.42, 0.28])).toEqual([0.6, 0.42, 0.28]);
    expect(washed([0.02, 0.004, 0.001])).toEqual([0.02, 0.004, 0.001]);
  });
  it('and so do the walls in the picture', () => {
    expect(compiled(lampLit(new THREE.MeshStandardMaterial(), 'wall'), 'standard').fragmentShader).toMatch(/indirectDiffuse \+= washed\(notBurnt\(/);
  });
});
