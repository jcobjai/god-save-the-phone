import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { ceilings, passageLights } from '../src/map/passageLights';
import type { CollisionData, NavData } from '../src/map/types';
import { lightBelow } from '../src/render/Dressing';
import { FINE_PROPS } from '../src/slice/fineList';
import { overhead } from '../src/slice/over';

// GFX-MAP, step 296: not one light in any passage under a house, in either map: black by night.
describe.each([''])('lights in the passages of %s', (dir) => {
  const at = `public/assets/map/${dir}`;
  const nav = JSON.parse(readFileSync(`${at}nav.json`, 'utf8')) as NavData;
  const { walls } = JSON.parse(readFileSync(`${at}collision.json`, 'utf8')) as CollisionData;
  const lights = passageLights(nav, walls, () => 3.45);
  const under = overhead(walls, GFX.over);
  it('hang from the ceiling, over the way through', () => {
    expect(lights.length).toBeGreaterThan(8);
    expect(lights.length).toBeLessThan(250);
    for (const p of lights) {
      expect(under(p.x, p.z)).toBe(true);
      expect(p.y).toBe(3.45);
    }
  });
  it('leave no long passage dark, and do not crowd', () => {
    const near = (x: number, z: number, but?: object): number => Math.min(...lights.filter((l) => l !== but).map((l) => Math.hypot(l.x - x, l.z - z)));
    for (const p of lights) expect(near(p.x, p.z, p)).toBeGreaterThan(GFX.passage.apart - 0.01);
    // (Step 338: and those on foot, the signed cuts among them.)
    for (const e of [...nav.roads.edges, ...nav.pavements.edges.filter((q) => q.kind === 'pedestrian' || q.kind === 'footway')])
      for (let i = 1; i < e.points.length; i++) {
        const [a, b] = [e.points[i - 1]!, e.points[i]!];
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const pt = (s: number): [number, number] => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
        for (let s = 2; s < L - 2; s += 1) if ([-2, 0, 2].every((d) => under(...pt(s + d)))) expect(near(...pt(s))).toBeLessThan(GFX.passage.every);
      }
  });
  it('light the ground, and have a fine model', () => {
    const p = lights[0]!;
    expect(lightBelow(p.type, p.s, p.x, p.z, 0)).toMatchObject({ x: p.x, z: p.z });
    expect(FINE_PROPS.has(p.type)).toBe(true);
  });
});

// The collision has the way through 4.4 m high wherever it is; the ceiling one sees is lower, and not everywhere as low.
describe('the ceiling over a place', () => {
  const root = new THREE.Group();
  const flat = (y: number, x: number, down = true): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 4).rotateX(down ? Math.PI / 2 : -Math.PI / 2).translate(x, y, 0));
    root.add(m);
  };
  flat(3.45, 0);
  flat(6, 0);
  flat(0, 0, false);
  flat(4.16, 10);
  const at = ceilings(root);
  it('is the lowest there is over it', () => {
    expect(at(1, 1)).toBeCloseTo(3.45);
    expect(at(10, 1)).toBeCloseTo(4.16);
    expect(at(20, 0)).toBeNull();
  });
});
