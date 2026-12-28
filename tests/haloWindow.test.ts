import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { halo } from '../src/slice/flood';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 381: a door lamp's light on the wall went over the window beside it too, whose lit room then burnt white.
describe('the light of a door lamp', () => {
  const win = { x: 1.5, y: 0.85, w: 1.1, h: 2 };
  const most = (holes: { x: number; y: number; w: number; h: number }[], win = { x: 1.5, y: 0.85, w: 1.1, h: 2 }): [number, number, number] => {
    const k = new Kit();
    halo(k, 1.2, 2.3, 0.05, 6, 3.84, holes);
    const g = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('spill')![0]!;
    const [p, c] = [g.getAttribute('position'), g.getAttribute('color')];
    let [on, off, area] = [0, 0, 0];
    for (let i = 0; i < p.count; i += 3) {
      const [x, y] = [(p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3, (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3];
      const v = Math.max(c.getX(i), c.getX(i + 1), c.getX(i + 2));
      area += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getY(i + 2) - p.getY(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getY(i + 1) - p.getY(i))) / 2;
      if (x > win.x && x < win.x + win.w && y > win.y && y < win.y + win.h) on = Math.max(on, v);
      else off = Math.max(off, v);
    }
    return [on, off, area];
  };
  it('lies on the wall as before, and hardly on the window', () => {
    const [on, off, area] = most([win]);
    const [was, wall, all] = most([]);
    expect(area).toBeCloseTo(all, 3);
    expect(off).toBeGreaterThan(wall * 0.85);
    expect(on).toBeLessThan(was * (GFX.porch.pane + 0.05));
  });
  // Step 494: the sill is as pale and lies face up under the street lamps: with a door lamp's light over that it was white hot.
  it('nor on its sill, which stands out a little on either side', () => {
    const sill = { x: win.x - 0.08, y: win.y - 0.12, w: win.w + 0.16, h: 0.12 };
    // (The same strip of plain wall, cut as the window's sill is: a window as wide just under it, whose head is the strip's foot, and one just over it.)
    const strip = (y: number): { x: number; y: number; w: number; h: number } => ({ x: win.x, y, w: win.w, h: 0.001 });
    const plain = most([strip(sill.y - 0.002), strip(sill.y + sill.h + 0.21)], { ...sill, x: win.x })[0];
    expect(plain).toBeGreaterThan(0);
    expect(most([win], sill)[0]).toBeLessThan(plain * (GFX.porch.pane + 0.05));
  });
});
