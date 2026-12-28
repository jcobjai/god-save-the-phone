import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { STEAM } from '../src/config';
import { steamVents } from '../src/map/steam';
import type { NavData } from '../src/map/types';
import * as THREE from 'three';
import { SteamView } from '../src/render/Steam';
import { fan } from '../src/slice/blind';
import { Kit, type Vent } from '../src/slice/kit';

// GFX-MAP, step 372: a cold street and nothing rising from it.
describe.each([['the West End', '']])('steam in %s', (_, dir) => {
  const nav = JSON.parse(readFileSync(`public/assets/map/${dir}nav.json`, 'utf8')) as NavData;
  const vents = steamVents(nav.iron ?? []);
  it('comes from some manholes in the road, well apart, the same every time', () => {
    expect(vents.length).toBeGreaterThan(25);
    expect(vents.length).toBeLessThan(215);
    expect(steamVents(nav.iron ?? [])).toEqual(vents);
    for (const [x, z] of vents) expect((nav.iron ?? []).some((i) => i[0] === x && i[1] === z && i[3] === 0)).toBe(true);
    vents.forEach((a, i) => vents.slice(i + 1).forEach((b) => expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(STEAM.apart)));
  });
});

// Step 439: two hundred kitchen fans going round, and nothing coming out of them.
describe('a kitchen fan', () => {
  const made = (yaw: number, build: (k: Kit) => void): readonly Vent[] => {
    const k = new Kit();
    k.at(new THREE.Matrix4().makeRotationY(yaw).setPosition(100, 0, 50), () => build(k));
    return k.vents;
  };
  it('says where it blows and which way: out of the wall', () => {
    const [v] = made(0, (k) => fan(k, 2, 2.7, 0.66, 0x888888));
    expect(v!.map((n) => Math.round(n * 100) / 100)).toEqual([102, 2.7, 50.2, 0, 1]);
    const [e] = made(Math.PI / 2, (k) => fan(k, 2, 2.7, 0.66, 0x888888));
    expect(e!.map((n) => Math.round(n * 100) / 100 + 0)).toEqual([100.2, 2.7, 48, 1, 0]);
  });
  it('blows nothing where another house stands before it', () => {
    expect(made(0, (k) => k.sparing([[1, 3]], 5, () => fan(k, 2, 2.7, 0.66, 0x888888)))).toHaveLength(0);
    expect(made(0, (k) => k.cutting([{ x0: 1, x1: 3, y0: 0, y1: 5 } as never], () => fan(k, 2, 2.7, 0.66, 0x888888)))).toHaveLength(0);
  });
  it('steams out from the wall near the camera only', () => {
    const view = new SteamView([]);
    view.fans = [[0, 2.7, 0, 1, 0]];
    for (let i = 0; i < 360; i++) view.update(STEAM.fan.reach + 5, 0, 1 / 60);
    expect(view.kitchens.mesh.count).toBe(0);
    for (let i = 0; i < 360; i++) view.update(8, 0, 1 / 60);
    const n = view.kitchens.mesh.count;
    expect(n).toBeGreaterThan(5);
    let x = 0;
    for (let i = 0; i < n; i++) x += view.kitchens.mesh.instanceMatrix.array[i * 16 + 12]!;
    expect(x / n).toBeGreaterThan(0.3);
    view.fans = Array.from({ length: 12 }, (_, i) => [i, 2.7, 0, 0, 1] as const);
    for (let i = 0; i < 480; i++) view.update(0, 0, 1 / 60);
    expect(view.kitchens.mesh.count).toBeLessThan(STEAM.fan.puff.most);
  });
});

describe('the steam', () => {
  const run = (view: SteamView, x: number, s: number): number => {
    for (let t = 0; t < s; t += 1 / 60) view.update(x, 0, 1 / 60);
    return view.mesh.count;
  };
  it('rises near the camera only, and never runs out of wisps', () => {
    expect(run(new SteamView([[0, 0]]), STEAM.reach + 5, 6)).toBe(0);
    expect(run(new SteamView([[0, 0]]), 10, 6)).toBeGreaterThan(5);
    const crowd = new SteamView(Array.from({ length: 49 }, (_, i) => [((i % 7) - 3) * STEAM.apart, (Math.floor(i / 7) - 3) * STEAM.apart] as const));
    expect(run(crowd, 0, 8)).toBeLessThan(STEAM.puff.most);
  });
  it('goes up and downwind', () => {
    const v = new SteamView([[0, 0]]);
    run(v, 10, 8);
    let [x, y, z] = [0, 0, 0];
    const m = v.mesh.instanceMatrix.array;
    for (let i = 0; i < v.mesh.count; i++) [x, y, z] = [x + m[i * 16 + 12]!, y + m[i * 16 + 13]!, z + m[i * 16 + 14]!];
    expect(y / v.mesh.count).toBeGreaterThan(0.4);
    expect((x * STEAM.puff.drift[0] + z * STEAM.puff.drift[1]) / v.mesh.count).toBeGreaterThan(0.05);
  });
});
