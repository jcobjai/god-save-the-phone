import { describe, expect, it } from 'vitest';
import { RIDE_SIGN } from '../src/config';
import { rideSign } from '../src/render/Dressing';
import { PARKED } from '../src/render/parked';
import { TileSoup } from '../src/render/tileSoup';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';
import { MODELS, rideSignProps } from '../src/slice/props';

// GFX-MAP, step 156: the tags by the rides for sale hung in the air, and so did the post of the sign over the door.
const faces = new Proxy({}, { get: (_, n) => String(n) }) as Record<string, string>;
const far = (): number[][] => {
  const s = new TileSoup();
  rideSign(s);
  return points(s.geometry().getAttribute('position').array);
};
const near = (): number[][] => {
  const k = new Kit();
  MODELS.ride_sign!(k, faces);
  return k.pack(false).flatMap((p) => points(p.position));
};
const points = (p: ArrayLike<number>): number[][] => Array.from({ length: p.length / 3 }, (_, i) => [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!]);

describe('the signs of a ride shop', () => {
  for (const [name, of] of [['far', far], ['near', near]] as const) {
    it(`${name}: the one over the door is held by the wall, and nothing of it hangs lower than its boards`, () => {
      const high = of().filter((q) => q[1]! > 2.5);
      expect(Math.max(...high.map((q) => q[2]!))).toBeGreaterThanOrEqual(RIDE_SIGN.wall);
      expect(Math.min(...high.map((q) => q[1]!))).toBeGreaterThan(2.8);
      expect(Math.min(...high.map((q) => q[2]!))).toBeGreaterThan(-1.65);
    });
    it(`${name}: a tag stands on the ground by every ride`, () => {
      const p = of();
      for (const { off } of PARKED) {
        const mine = p.filter((q) => Math.abs(q[0]! - off) < 0.4 && q[1]! < 2);
        expect(Math.min(...mine.map((q) => q[1]!)), `${off}`).toBeCloseTo(0, 1);
        expect(Math.max(...mine.map((q) => q[1]!)), `${off}`).toBeCloseTo(1.6, 1);
      }
    });
  }
  it('one for every ride shop and no other', () => {
    expect(FINE_PROPS.has('ride_sign')).toBe(true);
    const got = rideSignProps([{ kind: 'bikes', x: 1, z: 2, h: 0.5 }, { kind: 'pub', x: 3, z: 4, h: 0 }]);
    expect(got).toEqual([{ type: 'ride_sign', x: 1, z: 2, h: 0.5 }]);
  });
});
