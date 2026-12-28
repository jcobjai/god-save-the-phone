import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { WINDOWS } from '../src/config';
import { type WindowStyle, sash } from '../src/slice/facade';
import { Kit } from '../src/slice/kit';
import { planFor } from '../src/slice/merge';
import { SLATS_GLSL, slatAt } from '../src/slice/slats';

// GFX-MAP, step 509: a slatted blind was 26 thin bars with the dark room between them: from across the street they were
// thinner than a pixel, and every such window was a patchwork that swam as one rode by.
describe('slatted blinds', () => {
  const windows = Array.from({ length: 120 }, (_, i) => {
    const k = new Kit();
    k.lean = true;
    sash(k, { x: 0, y: 6, w: 1.1, h: 2 }, { dress: 'plain', panes: [3, 2], frame: 0xffffff, stone: 'portland', stoneColor: 0xffffff } as WindowStyle, new Rng(i + 1));
    return (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  });
  const blinds = windows.flatMap((w) => [...(w.get('slats') ?? []), ...(w.get('slatsLit') ?? [])]);

  it('hang in some windows, one sheet to each, its slats counted up it', () => {
    expect(blinds.length).toBeGreaterThan(6);
    expect(blinds.length).toBeLessThan(40);
    const drops = new Set<string>();
    for (const g of blinds) {
      const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
      expect(p.count).toBeLessThanOrEqual(6);
      const ys = Array.from({ length: p.count }, (_, i) => p.getY(i));
      const vs = Array.from({ length: p.count }, (_, i) => uv.getY(i));
      const [tall, n] = [Math.max(...ys) - Math.min(...ys), Math.max(...vs) - Math.min(...vs)];
      expect(tall / n).toBeCloseTo(WINDOWS.slats.each, 3);
      drops.add(tall.toFixed(1));
    }
    // Not all let down to the sill.
    expect(drops.size).toBeGreaterThan(2);
  });

  it('are drawn by the unlit material they share, told apart there', () => {
    const mats = new Map(['shop', 'slats'].map((n) => [n, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })] as const));
    mats.get('slats')!.userData.slats = true;
    const { plan } = planFor(mats);
    expect(plan.get('shop')!.data).toEqual([0, 0, 0, 0]);
    expect(plan.get('slats')!.data).toEqual([1, 1, 0, 0]);
    expect(SLATS_GLSL).toContain('fwidth');
  });

  it('are plain cloth from as far as a slat is not to be made out, and as light', () => {
    const over = (wide: number): number[] => Array.from({ length: 200 }, (_, i) => slatAt(i / 200, wide));
    const mean = (a: number[]): number => a.reduce((x, y) => x + y, 0) / a.length;
    const [near, far] = [over(0.02), over(1)];
    expect(Math.max(...near) - Math.min(...near)).toBeGreaterThan(0.4);
    expect(Math.max(...far) - Math.min(...far)).toBeLessThan(0.01);
    expect(mean(far)).toBeCloseTo(mean(near), 1);
  });
});
