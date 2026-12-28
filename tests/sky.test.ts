import { describe, expect, it } from 'vitest';
import { GFX, SKY } from '../src/config';
import { Vector3 } from 'three';
import { CLOUD_LIT, Sky, cloudField, sunLeft } from '../src/render/Sky';
import { sum } from './sums';

describe('the night sky has a moon and a few stars (GFX-MAP, step 44)', () => {
  it('shows them by the night amount, and not at all by day', () => {
    const sky = new Sky();
    const u = (sky.mesh.material as unknown as { uniforms: Record<string, { value: unknown }> }).uniforms;
    expect(u.uNight!.value).toBe(0);
    sky.setNight(0.6);
    expect(u.uNight!.value).toBeCloseTo(0.6, 6);
    sky.setNight(3);
    expect(u.uNight!.value).toBe(1);
    sky.setNight(-1);
    expect(u.uNight!.value).toBe(0);
    const frag = (sky.mesh.material as unknown as { fragmentShader: string }).fragmentShader;
    expect(frag).toContain('uNight');
    expect(frag).toContain('uMoon');
  });

  it('hangs the moon well up the sky, in one place, and keeps the stars few (a city sky)', () => {
    const [x, y, z] = SKY.moon.dir;
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 3);
    // Above the roofs from a street 12 m wide with 18 m buildings, below the top of the screen when riding.
    expect(y).toBeGreaterThan(0.3);
    expect(y).toBeLessThan(0.7);
    expect(SKY.stars.share).toBeGreaterThan(0);
    expect(SKY.stars.share).toBeLessThan(0.15);
  });

  it('hangs it on the side the night\'s light comes from, so shadows fall away from it (step 52)', () => {
    const [mx, , mz] = SKY.moon.dir;
    const [kx, , kz] = GFX.nightKey;
    const along = (mx * kx + mz * kz) / (Math.hypot(mx, mz) * Math.hypot(kx, kz));
    expect(along).toBeGreaterThan(0.98);
  });
});

// GFX-MAP, step 224: the clouds were one blur of a single colour, the same on the side of the sun as away from it.
describe('clouds have a shape and a side to the sun', () => {
  const n = SKY.cloudSize;
  const data = cloudField();
  const at = (x: number, y: number): number => data[((y + n) % n) * n + ((x + n) % n)]! / 255;
  it('are heaps with clear sky between, and the picture meets itself at its edges', () => {
    let [low, high, sum] = [0, 0, 0];
    for (const v of data) {
      sum += v / 255;
      if (v < 90) low++;
      if (v > 165) high++;
    }
    expect(sum / data.length).toBeGreaterThan(0.35);
    expect(sum / data.length).toBeLessThan(0.65);
    expect(low / data.length).toBeGreaterThan(0.1);
    expect(high / data.length).toBeGreaterThan(0.1);
    const step = (f: (i: number) => [number, number]): number => Array.from({ length: n }, (_, i) => Math.abs(f(i)[0] - f(i)[1])).reduce((a, b) => a + b, 0) / n;
    expect(step((i) => [at(-1, i), at(0, i)])).toBeLessThan(2 * step((i) => [at(n / 2 - 1, i), at(n / 2, i)]));
    expect(step((i) => [at(i, -1), at(i, 0)])).toBeLessThan(2 * step((i) => [at(i, n / 2 - 1), at(i, n / 2)]));
  });
  it('are bright where less of the cloud stands between them and the sun, dark where more does and where they are thick', () => {
    const lit = sum(['n', 'toward'], CLOUD_LIT);
    expect(lit(0.6, 0.45)).toBeGreaterThan(lit(0.6, 0.6));
    expect(lit(0.6, 0.6)).toBeGreaterThan(lit(0.6, 0.75));
    expect(lit(0.55, 0.55)).toBeGreaterThan(lit(0.8, 0.8));
    for (const v of [lit(0.5, 0), lit(0.9, 1)]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
  it('follow the light the street has', () => {
    const sky = new Sky();
    sky.setSun(new Vector3(0, 0.6, -0.8));
    const u = (sky.mesh.material as unknown as { uniforms: Record<string, { value: Vector3 }> }).uniforms;
    expect(u.uSun!.value.z).toBeCloseTo(-0.8, 6);
  });
});

// GFX-MAP, step 225: there was no sun in the sky, and the street was as bright with a cloud in front of it as without.
describe('the sun, and clouds in front of it', () => {
  const sky = new Sky();
  const [x, y, z] = GFX.hour.sunDir;
  const dir = new Vector3(x, y, z).normalize();
  sky.setSun(dir);
  const eye = new Vector3();
  const seen: number[] = [];
  for (let s = 0; s < 3600; s++) {
    sky.update(eye, 1);
    seen.push(sky.sunOut());
  }
  it('comes and goes with them, slowly, and is out more than not', () => {
    expect(Math.min(...seen)).toBeLessThan(0.1);
    expect(Math.max(...seen)).toBeGreaterThan(0.95);
    expect(seen.reduce((a, b) => a + b, 0) / seen.length).toBeGreaterThan(0.45);
    for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i]! - seen[i - 1]!)).toBeLessThan(0.12);
  });
  it('is out when the game starts', () => {
    const fresh = new Sky();
    fresh.setSun(dir);
    expect(fresh.sunOut()).toBeGreaterThan(0.9);
  });
  it('takes only a share of the light with it, and none by night', () => {
    expect(sunLeft(1, 1)).toBe(1);
    expect(sunLeft(0, 1)).toBeCloseTo(1 - SKY.sun.shade, 6);
    expect(sunLeft(0, 0)).toBe(1);
    expect(SKY.sun.shade).toBeLessThan(0.7);
  });
});
