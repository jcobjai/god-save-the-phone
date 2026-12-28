import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { NavData } from '../src/map/types';

/** FB-1211-10: from any road inside the map, a kitchen and a ride shop are a short ride away. */
const FOOD = ['cafe', 'chippy', 'steak'];
const LIMIT = { food: 260, ride: 340 };

for (const stage of ['']) {
  describe(`shops within reach (${stage || 'soho'})`, () => {
    const nav = JSON.parse(readFileSync(`public/assets/map/${stage}nav.json`, 'utf8')) as NavData;
    const b = nav.bounds;
    const roads = (nav.roads.nodes as unknown as [number, number][]).filter(([x, z]) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
    const worst = (kinds: string[]): number => {
      const vs = nav.venues.filter((v) => kinds.includes(v.kind));
      let w = 0;
      for (const [x, z] of roads) w = Math.max(w, Math.min(...vs.map((v) => Math.hypot(v.x - x, v.z - z))));
      return w;
    };
    it('a kitchen', () => expect(worst(FOOD)).toBeLessThan(LIMIT.food));
    it('a ride shop', () => expect(worst(['bikes'])).toBeLessThan(LIMIT.ride));
  });
}
