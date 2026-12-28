import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { barrow } from '../src/slice/market';
import { PITCHES } from '../src/slice/pitches';

// GFX-MAP, step 523: every barrow in the market hall sold coloured bricks.
describe('what is sold from the barrows', () => {
  const { w, d, high, table } = GFX.market.barrow;
  const made = PITCHES.map((_, i) => {
    const k = new Kit();
    k.lean = true;
    barrow(k, new Rng(3), i);
    return k.pack(false);
  });
  it('is one of six trades, no two alike, none of them painted blocks', () => {
    expect(PITCHES).toHaveLength(6);
    expect(new Set(made.map((parts) => parts.reduce((n, p) => n + p.position.length, 0))).size).toBe(6);
    // (Only the bulb's flex is still of that.)
    for (const parts of made) expect(parts.find((p) => p.name === 'shop')!.position.length / 9).toBeLessThan(20);
  });
  it('lies on the table, under the canvas, and hangs over nobody', () => {
    PITCHES.forEach((goods, i) => {
      const k = new Kit();
      k.lean = true;
      goods(k);
      const box = new THREE.Box3();
      for (const p of k.pack(false)) for (let j = 0; j < p.position.length; j += 3) box.expandByPoint(new THREE.Vector3(p.position[j], p.position[j + 1], p.position[j + 2]));
      expect(box.min.y, `${i}`).toBeGreaterThan(-0.02);
      expect(box.min.y, `${i}`).toBeLessThan(0.05);
      expect(table + box.max.y, `${i}`).toBeLessThan(high - 0.4);
      expect(Math.max(-box.min.x, box.max.x), `${i}`).toBeLessThan(w / 2 + 0.02);
      expect(Math.max(-box.min.x, box.max.x), `${i}`).toBeGreaterThan(w / 2 - 0.35);
      expect(Math.max(-box.min.z, box.max.z), `${i}`).toBeLessThan(d / 2 + 0.06);
    });
  });
  it('is not more than the hall can carry', () => {
    for (const parts of made) expect(parts.reduce((n, p) => n + p.position.length / 9, 0)).toBeLessThan(6500);
  });
});
