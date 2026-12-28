import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { puddleAt } from '../src/render/look';
import { coronaUniforms } from '../src/render/Effects';
import { Spray, dropAt } from '../src/render/Spray';

// GFX-MAP, step 133: wheels went through standing water and it did not stir.
const find = (want: (p: number) => boolean): [number, number] => {
  for (let i = 0; i < 40000; i++) {
    const [x, z] = [(i % 200) * 0.7, Math.floor(i / 200) * 0.7];
    if (want(puddleAt(x, z, 1))) return [x, z];
  }
  throw new Error('none');
};

describe('where the water stands', () => {
  it('is some of the road and not all, and less of a pavement', () => {
    let [road, slab] = [0, 0];
    for (let i = 0; i < 10000; i++) {
      road += puddleAt((i % 100) * 1.3, Math.floor(i / 100) * 1.3, 1);
      slab += puddleAt((i % 100) * 1.3, Math.floor(i / 100) * 1.3, 0);
    }
    expect(road / 10000).toBeGreaterThan(0.05);
    expect(road / 10000).toBeLessThan(0.7);
    expect(slab).toBeLessThan(road);
  });
});

describe('spray off the wheels', () => {
  const [px, pz] = find((p) => p > 0.99);
  const [dx, dz] = find((p) => p < 0.01);
  const thrown = (x: number, z: number, speed: number, wet = 1, seconds = 2): number => {
    const s = new Spray();
    for (let i = 0; i < seconds * 60; i++) {
      s.begin(1 / 60, wet, x, z);
      s.wheel(x, 0, z, 0, speed, 1);
      s.end();
    }
    return s.thrown;
  };
  it('comes with speed, much more of it out of standing water', () => {
    expect(thrown(px, pz, 0)).toBe(0);
    expect(thrown(px, pz, 1)).toBe(0);
    expect(thrown(px, pz, 12)).toBeGreaterThan(thrown(px, pz, 5) * 1.5);
    expect(thrown(px, pz, 12)).toBeGreaterThan(thrown(dx, dz, 12) * 3);
    expect(thrown(dx, dz, 12)).toBeGreaterThan(0);
  });
  it('not on a dry street, nor out of sight', () => {
    expect(thrown(px, pz, 12, 0)).toBe(0);
    const s = new Spray();
    s.begin(1, 1, px + GFX.spray.reach + 5, pz);
    s.wheel(px, 0, pz, 0, 12, 1);
    expect(s.thrown).toBe(0);
  });
  it('goes up and back, comes down, and is gone by then', () => {
    const s = new Spray();
    for (let i = 0; i < 60; i++) {
      s.begin(1 / 60, 1, px, pz);
      s.wheel(px, 0, pz, 0, 12, 1); // north
      s.end();
    }
    const n = Math.min(s.thrown, GFX.spray.most);
    expect(n).toBeGreaterThan(20);
    for (let i = 0; i < n; i++) {
      const d = s.drop(i);
      expect(d.v[1]).toBeGreaterThan(0);
      expect(dropAt(d, 0.05)[1]).toBeGreaterThan(d.p[1]);
      expect(d.v[2]).toBeGreaterThan(-12); // falls behind the wheel
      expect(d.life).toBeLessThanOrEqual(GFX.spray.life[1]);
      expect(Math.hypot(...dropAt(d, d.life).map((q, k) => q - d.p[k]!))).toBeLessThan(7);
    }
  });
  it('more, and heavier, off a car than off a bicycle', () => {
    const of = (heavy: number): Spray => {
      const s = new Spray();
      for (let i = 0; i < 30; i++) {
        s.begin(1 / 60, 1, px, pz);
        s.wheel(px, 0, pz, 0, 10, 1, heavy);
        s.end();
      }
      return s;
    };
    const [bike, car] = [of(1), of(GFX.spray.heavy)];
    expect(car.thrown).toBeGreaterThan(bike.thrown * 1.5);
    const size = (s: Spray): number => Array.from({ length: 50 }, (_, i) => s.drop(i).size).reduce((a, b) => a + b) / 50;
    expect(size(car)).toBeGreaterThan(size(bike) * 1.3);
  });
  it('is red by night, as it leaves the wheel, from the tail lamp above it', () => {
    const m = new Spray().points.material as THREE.ShaderMaterial;
    expect(m.uniforms.uLamps).toBe(coronaUniforms.uLamps);
    expect(m.vertexShader).toMatch(/uLamps \* .*1\.0 - k/);
  });
  it('never more at once than it holds', () => {
    const s = new Spray();
    for (let i = 0; i < 600; i++) {
      s.begin(1 / 30, 1, px, pz);
      for (let q = 0; q < 20; q++) s.wheel(px, 0, pz, 0, 14, 1);
      s.end();
    }
    expect(s.points.geometry.getAttribute('position').count).toBe(GFX.spray.most);
    expect(s.points.visible).toBe(true);
    for (let i = 0; i < 60; i++) {
      s.begin(1 / 30, 1, px, pz);
      s.end();
    }
    expect(s.points.visible).toBe(false);
  });
});
