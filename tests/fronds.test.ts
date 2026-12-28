import { expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { Kit } from '../src/slice/kit';
import { fronds } from '../src/slice/office';

// GFX-MAP, step 481: the plant in an office window was thirteen green triangles.
it('an office plant has leaves that bend over and come to a point, two sides to each', () => {
  const k = new Kit();
  k.lean = true;
  k.lite = { size: 0.1, span: 0.05, sides: 6, dense: 1e9, denseUnder: 0 };
  fronds(k, 0, 0, 1.2, new Rng(4));
  const near = k.pack(false).flatMap((p) => Array.from(p.position));
  const far = k.pack(true).flatMap((p) => Array.from(p.position));
  expect(near.length / 9).toBeGreaterThan(300);
  expect(near.length / 9).toBeLessThan(620);
  expect(far.length / 9).toBeLessThan(140);
  // Some hang lower at the tip than where they bend: something well out from the pot, and not at the top.
  let [out, top] = [0, 0];
  for (let i = 0; i < near.length; i += 3) {
    top = Math.max(top, near[i + 1]!);
    if (near[i + 1]! < 0.9 && near[i + 1]! > 0.6) out = Math.max(out, Math.hypot(near[i]!, near[i + 2]!));
  }
  expect(top).toBeGreaterThan(1.1);
  expect(top).toBeLessThan(1.75);
  expect(out).toBeGreaterThan(0.4);
});
