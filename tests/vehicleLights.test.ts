import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX, TRAFFIC_MODEL } from '../src/config';
import { car } from '../src/slice/cars';
import { FLEET_SPECS } from '../src/slice/fleetSpecs';
import { bus, vehicleLights } from '../src/slice/fleet';
import { Kit } from '../src/slice/kit';

const madeOf = (build: (k: Kit) => void): string[] => {
  const k = new Kit();
  build(k);
  return k.pack(false).map((p) => p.name);
};

// GFX-MAP, step 61: at night a car's lamps and a bus's windows went out as it came within about 37 m, where the detailed one takes over.
describe('the detailed vehicles are lit at night', () => {
  const lights = new Map<string, THREE.Material>();
  vehicleLights(lights);

  it('by lamps that come up with the night', () => {
    for (const n of ['frontlamp', 'taillamp', 'busGlow']) expect(lights.get(n)?.userData.glows, n).toBeGreaterThan(0);
  });
  it('front and back on every car, cab and van', () => {
    for (const [name, spec] of Object.entries(FLEET_SPECS)) if (spec) expect(madeOf((k) => void car(k, spec, { wheels: false })), name).toEqual(expect.arrayContaining(['frontlamp', 'taillamp']));
  });
  it('with the van\'s standing out of its flat nose and back, not buried in them', () => {
    const k = new Kit();
    car(k, FLEET_SPECS.van!, { wheels: false });
    const parts = new Map(k.pack(false).map((p) => [p.name, p.position]));
    const ends = (name: string, inside = 9): [number, number] => {
      const p = parts.get(name)!;
      let [lo, hi] = [Infinity, -Infinity];
      // The body near where the lamps are, not its bumpers or bonnet lip.
      for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i]!) < inside && p[i + 1]! > 0.6 && p[i + 1]! < 1.1) [lo, hi] = [Math.min(lo, p[i + 2]!), Math.max(hi, p[i + 2]!)];
      return [lo, hi];
    };
    const body = ends('fleetPaint');
    expect(ends('frontlamp')[0]).toBeLessThan(body[0] - 0.02);
    expect(ends('taillamp')[1]).toBeGreaterThan(body[1] + 0.005);
  });
  it('and in the windows of a bus', () => {
    expect(madeOf((k) => bus(k, TRAFFIC_MODEL.kinds.bus))).toEqual(expect.arrayContaining(['frontlamp', 'taillamp', 'busGlow']));
  });
  it('the tail lamp shining by the colour each vehicle gives it, so braking is brighter', () => {
    const shader = { vertexShader: '', fragmentShader: '#include <emissivemap_fragment>', uniforms: {} };
    lights.get('taillamp')!.onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain('totalEmissiveRadiance *= vColor');
    expect(GFX.brake.lens[0]).toBeGreaterThan(2);
  });
});
