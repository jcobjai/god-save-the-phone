import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { glassRoofs, marketRect } from '../src/map/marketPlan';
import type { NavData } from '../src/map/types';
import { applyLook, lookUniforms, puddleAt } from '../src/render/look';
import { layShelter, shelterAt, shelterField } from '../src/render/shelter';

// GFX-MAP, step 303: the road through a passage was as wet as the street, and the brick wall beside it lay in it like planks.
const box = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number) => ({ ring: [x0, z0, x1, z0, x1, z1, x0, z1], y0, y1 });
// A house 12 m deep over a way 5 m wide, a house on each side, and one with nothing under it.
const walls = [box(0, 0, 5, 12, 3.5, 15), box(-8, 0, 0, 12, 0, 15), box(5, 0, 13, 12, 0, 15), box(20, 0, 30, 10, 0, 12)];
const bounds = { minX: -20, minZ: -20, maxX: 40, maxZ: 30 };

describe('ground under a house', () => {
  const f = shelterField(walls, bounds);
  it('is dry in the middle, wet outside, and in between where the rain blows in', () => {
    expect(f.at(2.5, 6)).toBeCloseTo(1, 1);
    expect(f.at(2.5, -1)).toBe(0);
    expect(f.at(2.5, 13)).toBe(0);
    expect(f.at(2.5, 1)).toBeGreaterThan(0.1);
    expect(f.at(2.5, 1)).toBeLessThan(0.75);
    for (let z = -1; z < 5; z += 0.25) expect(f.at(2.5, z + 0.25)).toBeGreaterThanOrEqual(f.at(2.5, z) - 0.02);
  });
  it('is dry right up to the walls beside it, and nothing else is', () => {
    for (const x of [0.1, 0.4, 4.6, 4.9]) expect(f.at(x, 6)).toBeGreaterThan(0.9);
    expect(f.at(25, -0.5)).toBe(0);
    expect(f.at(-10, 6)).toBe(0);
  });
});

// Step 526: puddles lay under the market hall's glass roof.
describe('ground under a glass roof', () => {
  it('is as dry, up to what holds the roof, and wet beyond its eaves', () => {
    const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
    const { walls: solid } = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as { walls: Parameters<typeof shelterField>[0] };
    const near = { minX: 800, minZ: 150, maxX: 940, maxZ: 300 };
    const f = shelterField(solid, near, glassRoofs(nav));
    const r = marketRect(nav)!;
    const at = (x: number, z: number): number => f.at(r.c[0] + r.u[0] * x - r.u[1] * z, r.c[1] + r.u[1] * x + r.u[0] * z);
    for (let x = -30; x <= 30; x += 3) for (let z = -20; z <= 20; z += 2.5) expect(at(x, z), `${x} ${z}`).toBeGreaterThan(0.95);
    for (const s of [-1, 1]) expect(at(s * (r.L / 2 + 2), 0)).toBe(0);
    expect(glassRoofs({ ...nav, landmarks: undefined })).toEqual([]);
  });
});

describe('and the ground\'s shader and what splashes know it', () => {
  afterEach(() => layShelter([], bounds));
  it('no water stands there', () => {
    layShelter([], bounds);
    let [x, z] = [0, 0];
    find: for (x = 1; x < 4; x += 0.25) for (z = 4; z < 8; z += 0.25) if (puddleAt(x, z, 1) > 0.5) break find;
    // (Moved to wherever there is a puddle, should there be none in reach of it.)
    const [ox, oz] = puddleAt(x, z, 1) > 0.5 ? [0, 0] : (() => { for (let i = 0; i < 4000; i++) if (puddleAt(2.5 + i, 6, 1) > 0.5) return [i, 0]; throw new Error('dry'); })();
    const moved = walls.map((w) => ({ ...w, ring: w.ring.map((v, k) => v + (k % 2 ? oz! : ox!)) }));
    const at = ox ? [2.5 + ox!, 6] as const : [x, z] as const;
    layShelter(moved, { minX: -20 + ox!, minZ: -20, maxX: 40 + ox!, maxZ: 30 });
    expect(shelterAt(...at)).toBeGreaterThan(0.9);
    expect(puddleAt(...at, 1)).toBeLessThan(0.1);
  });
  it('the shader asks the same picture', () => {
    const m = applyLook(new THREE.MeshLambertMaterial(), { tiled: true });
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: THREE.ShaderLib.lambert.vertexShader, fragmentShader: THREE.ShaderLib.lambert.fragmentShader };
    m.onBeforeCompile(s as never, null as never);
    expect(s.fragmentShader).toContain('sheltered(vGround)');
    expect(s.uniforms.uShelter).toBe((lookUniforms as Record<string, unknown>).uShelter);
  });
});
