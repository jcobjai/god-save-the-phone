import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { arcFront, type Chain } from '../src/gfx/arc';
import { quadrant } from '../src/gfx/quadrants';
import { GFX } from '../src/config';
import { Kit, wallFrame } from '../src/slice/kit';
import { FASCIA, HEAD } from '../src/slice/shops';
import * as THREE from 'three';

// GFX-MAP, step 512: the scroll at the end of the next shop's name board came through the stone of the curved corners' end piers.
describe('the end piers of a curved corner', () => {
  it('stand out past the scrolls of the shops they end against, as high as those are', () => {
    const chain = { from: [0, 0], to: [14, 14], h: 26, ids: [1] } as unknown as Chain;
    const k = new Kit();
    k.lean = true;
    quadrant(k, chain, 0, new Rng(1));
    const stone = k.pack(false).find((p) => p.name === 'portland')!.position;
    const { points } = arcFront(chain.from, chain.to, GFX.quadrant, GFX.quadrant.bays);
    const n = points.length;
    for (const [a, b, end] of [[points[0]!, points[1]!, 0], [points[n - 2]!, points[n - 1]!, 1]] as const) {
      const inv = wallFrame(a, b, 0).frame.invert();
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const v = new THREE.Vector3();
      let [low, high] = [9, 0];
      for (let i = 0; i < stone.length; i += 3) {
        v.set(stone[i]!, stone[i + 1]!, stone[i + 2]!).applyMatrix4(inv);
        if (Math.abs(v.x - end * w) > 0.7 || v.z < 0.52 || v.y > HEAD + FASCIA + 0.4) continue;
        low = Math.min(low, v.y);
        high = Math.max(high, v.y);
      }
      expect(low).toBeLessThan(HEAD + 0.08);
      expect(high).toBeGreaterThan(HEAD + FASCIA + 0.28);
    }
  });
});
