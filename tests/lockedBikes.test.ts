import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { withLockedBikes } from '../src/map/lockedBikes';
import type { CollisionData, NavData } from '../src/map/types';
import { lockedFar } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';
import { thingBlocks } from '../src/sim/stairs';
import { Kit } from '../src/slice/kit';
import { lockedBike } from '../src/slice/locked';

const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${f}.json`, 'utf8')) as T;

// Step 332: three hundred and sixty bicycle racks in the two maps, and not one bicycle.
describe('bicycles locked to the racks', () => {
  for (const dir of [''])
    it(`are on most racks of ${dir || 'soho'}, the same ones every time, clear of walls and of one another`, () => {
      const nav = read<NavData>(`${dir}nav`);
      const col = read<CollisionData>(`${dir}collision`);
      const a = withLockedBikes(nav, col);
      expect(withLockedBikes(nav, col).props).toEqual(a.props);
      const racks = a.props.filter((p) => p.type === 'bike_rack');
      const full = racks.filter((p) => p.s);
      expect(full.length / racks.length).toBeGreaterThan(0.45);
      expect(full.length / racks.length).toBeLessThan(0.85);
      expect(new Set(full.map((p) => p.s)).size).toBe(GFX.locked.share.length);
      for (const p of full) for (const q of full) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(0.6);
      // Only the racks are told anything.
      expect(a.props.map(({ s: _, ...p }) => p)).toEqual(nav.props.map(({ s: _, ...p }) => p));
    });
  it('are walked round', () => {
    const [empty, full] = thingBlocks([{ type: 'bike_rack', x: 0, z: 0, h: 0 }, { type: 'bike_rack', x: 0, z: 0, h: 0, s: 1 }]);
    expect(full!.hx).toBeGreaterThan(empty!.hx + 0.3);
  });
  it('stand on the ground, lean on the rack, and look the same from far off', () => {
    for (let kind = 1; kind <= GFX.locked.share.length; kind++) {
      const k = new Kit();
      lockedBike(k, kind);
      const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
      let tris = 0;
      for (const p of k.pack(false)) {
        tris += p.position.length / 9;
        for (let i = 0; i < p.position.length; i++) { lo[i % 3] = Math.min(lo[i % 3]!, p.position[i]!); hi[i % 3] = Math.max(hi[i % 3]!, p.position[i]!); }
      }
      expect(lo[1]!, `${kind} foot`).toBeGreaterThan(-0.02);
      expect(lo[1]!, `${kind} foot`).toBeLessThan(0.02);
      expect(lo[2]!, `${kind} against the rack`).toBeLessThan(0.05);
      expect(tris, `${kind}`).toBeLessThan(4600);
      const s = new TileSoup();
      lockedFar(s, kind);
      const g = s.geometry();
      g.computeBoundingBox();
      const b = g.boundingBox!;
      for (const [i, v] of (['x', 'y', 'z'] as const).entries()) {
        // (The lone wheel's lock is beyond the wheel, and too small to be drawn from far off.)
        expect(Math.abs(b.min[v] - lo[i]!), `${kind} ${v}`).toBeLessThan(kind === 5 && v === 'x' ? 0.16 : 0.09);
        expect(Math.abs(b.max[v] - hi[i]!), `${kind} ${v}`).toBeLessThan(0.09);
      }
      expect(s.count / 3, `${kind} far`).toBeLessThan(330);
    }
  });
});
