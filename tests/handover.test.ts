import { describe, expect, it } from 'vitest';
import { TRAFFIC_MODEL } from '../src/config';
import { farBand } from '../src/render/handover';

describe('a creator\'s ride hands over to its detailed model (GFX-MAP, step 19)', () => {
  it('is drawn everywhere until there is a detailed one', () => {
    const [a, b] = farBand(false);
    // Both below any distance: always in.
    expect(a).toBeLessThan(0);
    expect(b).toBeLessThan(0);
  });

  it('comes in over exactly the band the detailed one goes out over, as the traffic does', () => {
    expect(farBand(true)).toEqual([...TRAFFIC_MODEL.dissolve.fine]);
    expect(farBand(true)[1]).toBeGreaterThan(farBand(true)[0]);
  });
});
