import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { gardenLights } from '../src/map/gardenLights';
import type { NavData, NavProp } from '../src/map/types';
import { lightBelow } from '../src/render/Dressing';
import { FINE_PROPS } from '../src/slice/fineList';

// GFX-MAP, step 319: Soho Square and Golden Square had no lamp in them, and by night were black but for the street's.
const G = GFX.gardenLamp;
const map = (points: [number, number][], props: NavProp[] = []): NavData => ({ props, pavements: { nodes: [], edges: [{ a: 0, b: 1, points, kind: 'footway' }] } }) as unknown as NavData;
/** A lawn 60 m square with a path 2.4 m wide along z = 0. */
const lawn = (x: number, z: number): boolean => Math.abs(x) < 30 && Math.abs(z) < 30 && Math.abs(z) > 1.2;

describe('lamps along garden paths', () => {
  const lights = gardenLights(map([[-60, 0], [60, 0]]), lawn);
  it('stand on the grass beside one, every so often, on both its sides, and face it', () => {
    expect(lights.length).toBeGreaterThan(2);
    for (const p of lights) {
      expect(lawn(p.x, p.z)).toBe(true);
      expect(Math.abs(p.z)).toBeCloseTo(G.off, 6);
      expect(-Math.cos(p.h!) * Math.sign(p.z)).toBeCloseTo(-1, 6);
      for (const q of lights) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(G.apart - 0.01);
    }
    expect(new Set(lights.map((p) => Math.sign(p.z))).size).toBe(2);
  });
  it('and not in a tree or a bench, nor by a street lamp, nor where there is no garden', () => {
    const [p] = lights;
    expect(gardenLights(map([[-60, 0], [60, 0]], [{ type: 'tree', x: p!.x, z: p!.z }]), lawn).some((q) => Math.hypot(q.x - p!.x, q.z - p!.z) < G.clear)).toBe(false);
    expect(gardenLights(map([[-60, 0], [60, 0]], [{ type: 'lamp', x: p!.x, z: p!.z + 4 }]), lawn).some((q) => Math.hypot(q.x - p!.x, q.z - p!.z - 4) < G.street)).toBe(false);
    expect(gardenLights(map([[-60, 0], [60, 0]]), () => false)).toEqual([]);
  });
  it('light the path, and have a fine model', () => {
    const l = lightBelow('garden_lamp', undefined, 3, 4, 0)!;
    expect(l).toMatchObject({ x: 3, z: 4, white: false });
    expect(l.r).toBeLessThan(12);
    expect(FINE_PROPS.has('garden_lamp')).toBe(true);
  });
});
