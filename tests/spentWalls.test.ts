import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Kit } from '../src/slice/kit';
import { MODELS } from '../src/slice/props';

// GFX-MAP, step 579: a wall's own pictures are let go of once they are in the stack (step 203); what stands in the street is not drawn from the stack, so it was given empty ones.
describe('what stands in the street', () => {
  it('is made of nothing whose pictures have been let go of', () => {
    const faces = new Proxy({}, { get: (_t, k) => String(k), has: () => true }) as Record<string, string>;
    const wrong: string[] = [];
    for (const [name, model] of Object.entries(MODELS)) {
      const k = new Kit();
      model(k, faces);
      for (const m of (k as unknown as { parts: Map<string, unknown> }).parts.keys()) if (GFX.merge.walls.includes(m)) wrong.push(`${name}: ${m}`);
    }
    expect(wrong).toEqual([]);
  });

  // Step 586: a pale stone foot under a lamp was white hot by night: what lies within the lamps' patch on the ground has a stone of its own that knows of it.
  it('stands on no stone that burns under a lamp', () => {
    const faces = new Proxy({}, { get: (_t, k) => String(k), has: () => true }) as Record<string, string>;
    const wrong: string[] = [];
    for (const [name, model] of Object.entries(MODELS)) {
      const k = new Kit();
      model(k, faces);
      for (const g of (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('granite') ?? []) {
        g.computeBoundingBox();
        const b = g.boundingBox!;
        if (b.min.y > -0.05 && b.max.y < 0.24) wrong.push(`${name}: ${b.max.y.toFixed(2)}`);
      }
    }
    expect(wrong).toEqual([]);
  });
});
