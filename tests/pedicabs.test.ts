import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMPACT, PEDICABS, STAIRS, TABLES } from '../src/config';
import { toSeg } from '../src/map/backStreets';
import { withPedicabs } from '../src/map/pedicabs';
import { withTables } from '../src/map/tables';
import type { CollisionData, NavData } from '../src/map/types';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 471: a theatre let two thousand people out into a street with nothing waiting for them.
const kinds = Object.keys(PEDICABS.dress);
describe.each([''])('pedicabs on the map %s', (dir) => {
  const read = (f: string): unknown => JSON.parse(readFileSync(`public/assets/map/${dir}${f}.json`, 'utf8'));
  const walls = read('collision') as CollisionData;
  const before = withTables(read('nav') as NavData, walls);
  const nav = withPedicabs(before, walls);
  const list = nav.props.filter((p) => kinds.includes(p.type));
  it('wait about the theatres, some and not a rank of them, of every kind', () => {
    expect(list.length).toBeGreaterThan(10);
    expect(list.length).toBeLessThan(50);
    for (const t of kinds) expect(list.filter((p) => p.type === t).length, t).toBeGreaterThan(1);
    expect(withPedicabs(before, walls)).toEqual(nav);
  });
  it('off the road, off the way people walk, and in nothing else', () => {
    const { half, front } = PEDICABS.kind;
    for (const p of list) {
      const [ux, uz] = [Math.cos(p.h!), Math.sin(p.h!)];
      for (const a of [-half, 0, half]) for (const b of [-front, front]) {
        const [x, z] = [p.x + ux * a - uz * b, p.z + uz * a + ux * b];
        for (const e of nav.roads.edges) for (let i = 0; i + 1 < e.points.length; i++) expect(toSeg(x, z, e.points[i]![0], e.points[i]![1], e.points[i + 1]![0], e.points[i + 1]![1])).toBeGreaterThan(e.width / 2 + 0.7);
      }
      for (const q of nav.props) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(TABLES.propClear);
    }
  });
});
describe('a pedicab', () => {
  it('is known to the bike, to a walker and to the near models', () => {
    for (const t of kinds) {
      expect(IMPACT.soft[t]!.keep).toBeLessThan(0.7);
      expect(STAIRS.things.half[t]).toBeDefined();
      expect(FINE_PROPS.has(t)).toBe(true);
    }
  });
  it('is on its three wheels, on its own ground, with lamps', async () => {
    const { MODELS } = await import('../src/slice/props');
    for (const t of kinds) {
      const k = new Kit();
      MODELS[t]!(k, {});
      let [tris, lo, hi] = [0, 9, 0];
      const parts = k.pack(false);
      for (const { position: p } of parts) {
        tris += p.length / 9;
        for (let i = 0; i < p.length; i += 3) {
          expect(Math.abs(p[i]!), t).toBeLessThan(PEDICABS.kind.half + 0.02);
          expect(Math.abs(p[i + 2]!), t).toBeLessThan(PEDICABS.kind.front + 0.02);
          [lo, hi] = [Math.min(lo, p[i + 1]!), Math.max(hi, p[i + 1]!)];
        }
      }
      expect(lo).toBeGreaterThan(-0.001);
      expect(hi).toBeGreaterThan(1.8);
      expect(hi).toBeLessThan(2.4);
      expect(tris, t).toBeLessThan(9000);
      expect(parts.some((q) => q.name === 'lamp')).toBe(true);
      // The fur is before the hood's back, not through it.
      const fur = parts.filter((q) => q.name === 'sack').flatMap((q) => Array.from({ length: q.position.length / 3 }, (_, i) => q.position[i * 3]!));
      expect(Math.min(...fur)).toBeGreaterThan(-1.12);
    }
  });
});
