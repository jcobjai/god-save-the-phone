import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { GFX } from '../src/config';
import { type Building, building } from '../src/slice/front';
import { type FrontJob, buffersOf, buildFronts } from '../src/slice/frontJob';
import { Kit } from '../src/slice/kit';
import type { Chain } from '../src/gfx/arc';
import { quadrant } from '../src/gfx/quadrants';
import type { MergeTo } from '../src/slice/merge';
import { slim } from '../src/slice/slim';

const spec = (goods: Building['shop']['goods'], over: Partial<Building> = {}): Building => ({
  a: [0, 0], b: [9, 0], h: 13, wall: 'brickStock', wallColor: 0xffffff, bays: 4, storeys: 2, winW: 1.1,
  win: { dress: 'flat', panes: [3, 2], frame: 0xf0ede4, stone: 'portland', stoneColor: 0xe2dac8, arch: 0xb0563a, guard: true },
  trim: 'portland', trimColor: 0xe2dac8, top: 'dentil', bands: true, boxes: true, caps: [true, false],
  shop: { id: 't_cafe', paint: 0x335544, accent: 0xddaa33, sign: 'sg:TEST', goods, door: 0.5, lights: 4, riser: 0.5, awning: { a: 0x224433, b: 0xeeeeee, drop: 0.5 } },
  ...over,
});
const frame = (x: number, z: number, yaw: number): number[] => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0.14, z).elements.slice();
const plan: [string, MergeTo][] = [
  ['brickStock', { to: 'surf', data: [1, 0.9, 0, 0], repeat: [0.5, 0.5] }],
  ['portland', { to: 'surf', data: [2, 0.8, 0, 0] }],
];
const job = (): FrontJob => ({
  id: 7,
  lite: GFX.fronts,
  plan,
  fronts: [
    { frame: frame(10, -4, 0.3), length: 9, spec: spec('cakes'), seed: 11 },
    { frame: frame(40, 12, -1.2), length: 6.5, spec: spec('none', { podium: true, shop: { id: 'house', paint: 0, accent: 0, sign: 'paint', goods: 'none', door: 0.5, lights: 1, riser: 0.5 } }), seed: 12 },
    { frame: frame(-8, 30, 2), length: 12, spec: spec('shelves', { quoins: true, giant: true }), seed: 13 },
  ],
});

describe('GFX-MAP: street fronts built off the main thread', () => {
  it('gives the numbers the main thread would have made', () => {
    const j = job();
    const k = new Kit();
    k.lean = true;
    k.lite = GFX.fronts;
    for (const f of j.fronts) k.at(new THREE.Matrix4().fromArray(f.frame), () => building(k, f.length, f.spec, new Rng(f.seed)));
    const want = { full: k.pack(false, new Map(plan)).map(slim), lite: k.pack(true, new Map(plan)).map(slim) };
    const got = buildFronts(j);
    expect(got.id).toBe(7);
    for (const form of ['full', 'lite'] as const) {
      expect(got[form].map((p) => p.name)).toEqual(want[form].map((p) => p.name));
      got[form].forEach((p, i) => {
        const w = want[form][i]!;
        expect(p.position.length).toBeGreaterThan(0);
        for (const a of ['position', 'normal', 'uv', 'color'] as const) expect(Buffer.from(p[a].buffer).equals(Buffer.from(w[a].buffer)), `${form} ${p.name} ${a}`).toBe(true);
        expect(p.surf ? Array.from(p.surf.subarray(0, 4)) : null).toEqual(w.surf ? Array.from(w.surf.subarray(0, 4)) : null);
        expect(p.sphere).toEqual(w.sphere);
      });
    }
    expect(got.lite.reduce((n, p) => n + p.position.length, 0)).toBeLessThan(got.full.reduce((n, p) => n + p.position.length, 0));
  });

  it('builds the curved corners of the circus too (step 210)', () => {
    const chain: Chain = { ids: [1, 2], from: [0, 0], to: [20, 18], h: 25 };
    const k = new Kit();
    k.lean = true;
    k.lite = GFX.fronts;
    quadrant(k, chain, 0.14, new Rng(4101));
    const want = k.pack(false, new Map(plan)).map(slim);
    const got = buildFronts(structuredClone({ ...job(), fronts: [], curves: [{ chain, kerb: 0.14, seed: 4101 }] })).full;
    expect(want.length).toBeGreaterThan(2);
    expect(got.map((p) => p.name)).toEqual(want.map((p) => p.name));
    got.forEach((p, i) => expect(Buffer.from(p.position.buffer).equals(Buffer.from(want[i]!.position.buffer)), p.name).toBe(true));
  });

  it('takes a job that has been copied across, as a worker gets it', () => {
    const a = buildFronts(job());
    const b = buildFronts(structuredClone(job()));
    expect(b.full.map((p) => [p.name, p.position.length])).toEqual(a.full.map((p) => [p.name, p.position.length]));
    expect(Buffer.from(b.full[0]!.position.buffer).equals(Buffer.from(a.full[0]!.position.buffer))).toBe(true);
  });

  it('merges by the plan and says which of several a vertex came from', () => {
    const done = buildFronts(job());
    const surf = done.full.find((p) => p.name === 'surf')!;
    expect(done.full.some((p) => p.name === 'brickStock' || p.name === 'portland')).toBe(false);
    const layers = new Set<number>();
    for (let i = 0; i < surf.surf!.length; i += 4) layers.add(THREE.DataUtils.fromHalfFloat(surf.surf![i]!));
    expect([...layers].sort()).toEqual([1, 2]);
    expect(surf.surf!.length / 4).toBe(surf.position.length / 3);
  });

  it('says who is in, and where they stand (step 89)', () => {
    const done = buildFronts(job());
    const kit = new Kit();
    kit.lean = true;
    kit.lite = GFX.fronts;
    for (const f of job().fronts) kit.at(new THREE.Matrix4().fromArray(f.frame), () => building(kit, f.length, f.spec, new Rng(f.seed)));
    expect(done.people.length).toBeGreaterThan(1);
    expect(done.people).toEqual(kit.standing());
    // Plain numbers, behind the first shop's glass.
    const q = done.people[0]!;
    expect(q.at).toHaveLength(16);
    const p = new THREE.Vector3(q.at[12], q.at[13], q.at[14]).applyMatrix4(new THREE.Matrix4().fromArray(job().fronts[0]!.frame).invert());
    expect(p.x).toBeGreaterThan(0);
    expect(p.x).toBeLessThan(9);
    expect(p.z).toBeLessThan(0);
  });
  it('hands every buffer over once, and the meshes are the kit\'s own', () => {
    const done = buildFronts(job());
    const buffers = buffersOf(done);
    expect(new Set(buffers).size).toBe(buffers.length);
    expect(buffers.length).toBe([...done.full, ...done.lite].reduce((n, p) => n + (p.surf ? 5 : 4), 0));
    const mats = new Map<string, THREE.Material>(done.full.map((p) => [p.name, new THREE.MeshStandardMaterial()]));
    const g = Kit.meshes(done.full, mats, true);
    expect(g.children.length).toBe(done.full.length);
    const m = g.children[0] as THREE.Mesh;
    expect(m.geometry.getAttribute('position').count).toBe(done.full[0]!.position.length / 3);
    expect(m.geometry.boundingSphere!.radius).toBeCloseTo(done.full[0]!.sphere[3]);
    expect(m.castShadow).toBe(true);
    expect(() => Kit.meshes(done.full, new Map(), true)).toThrow(/no material/);
  });
});

describe('a worker that never answers is given up on (GFX-MAP)', () => {
  it('is not late while its oldest job is within the limit', async () => {
    const { late } = await import('../src/slice/frontJob');
    expect(late([], 100, 8)).toBe(false);
    expect(late([95, 99], 100, 8)).toBe(false);
    expect(late([92], 100, 8)).toBe(false);
  });

  it('is late once any job has been away longer than the limit', async () => {
    const { late } = await import('../src/slice/frontJob');
    expect(late([99, 91.9], 100, 8)).toBe(true);
  });

  it('has a limit far above what a block takes', async () => {
    const { GFX } = await import('../src/config');
    expect(GFX.fronts.patience).toBeGreaterThanOrEqual(5);
  });
});

// Step 312: a page nobody is looking at does not run. Back at it, the workers had "said nothing" for all that time, and were all let go: every front after was built on the main thread.
describe('waiting for a worker', () => {
  it('counts only the time the game was running', async () => {
    const { Awake, late } = await import('../src/slice/frontJob');
    const clock = new Awake();
    clock.tick(100);
    const since = clock.at;
    for (let i = 1; i <= 60; i++) clock.tick(100 + i / 60);
    expect(clock.at - since).toBeCloseTo(1, 5);
    // Away for ten minutes.
    clock.tick(701);
    expect(late([since], clock.at, 8)).toBe(false);
    expect(clock.at - since).toBeLessThan(1.5);
    // One that is dead is still found out.
    for (let i = 1; i <= 60 * 8; i++) clock.tick(701 + i / 60);
    expect(late([since], clock.at, 8)).toBe(true);
  });
});
