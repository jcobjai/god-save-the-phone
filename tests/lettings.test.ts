import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LETTINGS } from '../src/config';
import { inRing } from '../src/map/edge';
import { withScaffolds } from '../src/map/scaffolds';
import type { CollisionData, NavData } from '../src/map/types';
import { lettingsOn } from '../src/map/lettings';
import { letBoard } from '../src/slice/lettings';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 388: no house in the middle of London was to let.
for (const s of ['']) {
  const read = <T>(f: string): T => JSON.parse(readFileSync(`public/assets/map/${s}${f}`, 'utf8')) as T;
  const collision = read<CollisionData>('collision.json');
  const nav = withScaffolds(read<NavData>('nav.json'), collision);
  const l = lettingsOn(nav, collision);
  describe(`boards to let, ${s || 'soho'}`, () => {
    it('are on some houses, apart, the same every time', () => {
      expect(l.length).toBeGreaterThan(12);
      expect(l.length).toBeLessThanOrEqual(LETTINGS.most);
      for (const p of l) for (const q of l) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(LETTINGS.apart);
      expect(lettingsOn(nav, collision)).toEqual(l);
    });
    it('are on a wall and out over the pavement, in no house, clear of trees and flags', () => {
      for (const { x, z, nx, nz } of l) {
        const high = collision.walls.filter((w) => w.y1 > LETTINGS.foot);
        expect(high.some((w) => inRing(w.ring, x - nx * 0.1, z - nz * 0.1)), `${x},${z}`).toBe(true);
        expect(high.some((w) => inRing(w.ring, x + nx * 1.1, z + nz * 1.1)), `${x},${z}`).toBe(false);
        for (const t of nav.props) if (t.type === 'tree') expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(LETTINGS.tree);
        for (const t of nav.props) if (t.type.includes('lamp')) expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(LETTINGS.post);
        for (const f of nav.flags ?? []) expect(Math.hypot(f[0] - x, f[2] - z)).toBeGreaterThan(2);
      }
    });
  });
}
it('a board is a post on the wall with words on both faces', () => {
  const k = new Kit();
  letBoard(k, 'x');
  expect(LETTINGS.words.length).toBeGreaterThanOrEqual(3);
  for (const w of LETTINGS.words) for (const line of w) expect(line).not.toMatch(/!/);
});
