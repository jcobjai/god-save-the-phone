import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BAKE } from '../src/config';
import type { NavData } from '../src/map/types';
import { raisedTop } from '../src/slice/party';

// GFX-MAP, step 454: a house on top of a shop was the bake's flat wall over the shop's new front.
describe('houses that stand on a lower one', () => {
  const nav = (m: string): NavData => JSON.parse(readFileSync(`public/assets/map/${m}nav.json`, 'utf8')) as NavData;
  it('are in the map data of both stages, all off the ground', () => {
    for (const m of ['']) {
      const l = nav(m).raised!;
      expect(l.length).toBeGreaterThan(10);
      for (const w of l) {
        expect(w.y0 > 2.5 && w.y1 > w.y0 && w.ring.length >= 6).toBe(true);
        // No ledges and slivers: a front on one had its chimneys over the street.
        let [area, round] = [0, 0];
        for (let i = 0, n = w.ring.length / 2; i < n; i++) {
          const [ax, az, bx, bz] = [w.ring[i * 2]!, w.ring[i * 2 + 1]!, w.ring[((i + 1) % n) * 2]!, w.ring[((i + 1) % n) * 2 + 1]!];
          area += (ax * bz - bx * az) / 2;
          round += Math.hypot(bx - ax, bz - az);
        }
        expect((Math.abs(area) * 2) / round).toBeGreaterThan(BAKE.support.thick - 0.1);
      }
    }
  });
  it('make the front beneath as tall as they are, where their wall is over it', () => {
    const on = { y0: 3, y1: 15, ring: [0, 0, 10, 0, 10, 8, 0, 8] };
    expect(raisedTop([on], 3, 5, 0.2)).toBe(15);
    expect(raisedTop([on], 3, 5, 2)).toBe(3);
    expect(raisedTop([on], 6, 5, 0)).toBe(6);
    // And one on that.
    expect(raisedTop([{ ...on, y0: 15, y1: 21 }, on], 3, 5, 0)).toBe(21);
  });
  it('the shoe shop on Marshall Street is a tall house', () => {
    expect(raisedTop(nav('').raised!, 3, (-142.9 - 149.1) / 2, (133.7 + 138.4) / 2)).toBeGreaterThan(12);
  });
});
