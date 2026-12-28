import * as THREE from 'three';
import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { shopfront } from '../src/slice/shops';

// GFX-MAP, step 460: the suitcases hung along a sweet shop's window hid the sign hung behind them.
it('a sweet shop hangs nothing before its sign', () => {
  for (const name of ['SWEETS, ALLEGEDLY', 'MOSTLY VAPES']) {
    const k = new Kit();
    k.lean = true;
    shopfront(k, 7, { id: 'x', paint: 0xb080b0, accent: 0xffffff, sign: `sg:${name}`, goods: 'sweets', door: 0.85, lights: 3, riser: 0.4, depth: 4.2 }, new Rng(3));
    const all = [...(k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts].flatMap(([, l]) => l.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute)));
    const sign = all.filter((b) => b.max.z < -0.6 && b.min.z > -1 && b.min.y > 1.75 && b.max.y < 3);
    const cases = all.filter((b) => b.min.z > -0.35 && b.max.z < -0.05 && b.min.y > 1.9 && b.max.y < 2.5 && b.max.x - b.min.x > 0.25);
    expect(sign.length, name).toBeGreaterThan(3);
    expect(cases.length, name).toBeGreaterThan(2);
    for (const b of cases) for (const s of sign) expect(b.max.x < s.min.x || b.min.x > s.max.x, name).toBe(true);
  }
});
