import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { windowBox } from '../src/slice/windowBox';

// GFX-MAP, step 270: a window box was a black trough with square scraps of colour in the air over it.
const make = (w: number, seed = 1) => {
  const k = new Kit();
  k.lean = true;
  windowBox(k, 0, 0, 0.14, w, new Rng(seed), GFX.windowBox.plantings[0]!);
  return k.pack(false);
};
const tris = (p: ReturnType<typeof make>): number => p.reduce((s, m) => s + m.position.length / 9, 0);

describe('a window box', () => {
  const box = make(1.2);
  const plants = box.find((p) => p.name === 'blown')!;
  it('has nothing in the air: every plant is within reach of the earth it grows in', () => {
    for (let i = 0; i < plants.position.length; i += 3) {
      const [x, y, z] = [plants.position[i]!, plants.position[i + 1]!, plants.position[i + 2]!];
      expect(Math.abs(x)).toBeLessThan(0.6 + 0.2);
      expect(y).toBeGreaterThan(-0.3);
      expect(y).toBeLessThan(0.62);
      // Not through the window behind.
      expect(z).toBeGreaterThan(-0.06);
      expect(z).toBeLessThan(0.5);
    }
  });
  it('is mostly green, thick from end to end, with some hanging over the edge', () => {
    const slots = new Array<number>(12).fill(0);
    let [green, low] = [0, 0];
    for (let i = 0; i < plants.position.length; i += 9) {
      const [r, g] = [plants.color[i]!, plants.color[i + 1]!];
      if (g <= r) continue;
      green++;
      if (plants.position[i + 1]! < 0.15) low++;
      slots[Math.min(11, Math.max(0, Math.floor((plants.position[i]! + 0.6) * 10)))]!++;
    }
    expect(green / (plants.position.length / 9)).toBeGreaterThan(0.4);
    expect(low).toBeGreaterThan(8);
    expect(Math.min(...slots)).toBeGreaterThan(3);
  });
  it('is no two alike, and not dear', () => {
    expect(make(1.2, 2).find((p) => p.name === 'blown')!.position).not.toEqual(plants.position);
    expect(tris(box)).toBeLessThan(520);
  });
  it('is still a green box with something in it from over the road', () => {
    const k = new Kit();
    k.lean = true;
    k.lite = { ...GFX.fronts };
    windowBox(k, 0, 0, 0.14, 1.2, new Rng(1), GFX.windowBox.plantings[0]!);
    const far = k.pack(true);
    expect(far.length).toBeGreaterThan(0);
    expect(far.some((p) => p.name === 'blown' || p.name === 'leaf')).toBe(true);
    expect(tris(far)).toBeLessThan(140);
  });
  // Step 276: past 44 m the flowers were gone, and with them the colour of the whole street.
  it('has the colour of its flowers from over the road too, where they are', () => {
    const near = { n: 0, area: 0 };
    const far = { n: 0, area: 0 };
    for (const [lite, sum] of [[false, near], [true, far]] as const) {
      const k = new Kit();
      k.lean = true;
      k.lite = { ...GFX.fronts };
      windowBox(k, 0, 0, 0.14, 1.2, new Rng(1), GFX.windowBox.plantings[0]!);
      for (const p of k.pack(lite))
        for (let i = 0; i < p.position.length; i += 9) {
          if (p.color[i]! < p.color[i + 1]! * 2) continue; // (this planting's flowers are red)
          const q = [0, 3, 6].map((j) => new THREE.Vector3(p.position[i + j]!, p.position[i + j + 1]!, p.position[i + j + 2]!));
          sum.n++;
          sum.area += new THREE.Triangle(q[0], q[1], q[2]).getArea();
          expect(q[0]!.y).toBeGreaterThan(-0.1);
        }
    }
    expect(far.n).toBeLessThan(near.n / 4);
    expect(far.area / near.area).toBeGreaterThan(0.6);
    expect(far.area / near.area).toBeLessThan(1.6);
  });
  it('every planting has its leaf and its flowers', () => {
    expect(GFX.windowBox.plantings.length).toBeGreaterThanOrEqual(5);
    for (const p of GFX.windowBox.plantings) expect(new THREE.Color(p.leaf).g).toBeGreaterThan(new THREE.Color(p.leaf).r);
  });
});
