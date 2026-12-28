import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DROPS, IMPACT, STAIRS, TABLES } from '../src/config';
import { deliveries, withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';
import { NAV } from './harness';

// GFX-MAP, step 389: everything the pubs and kitchens sold had got in without ever being delivered.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const nav = withTables(NAV, COLLISION);
const list = nav.props.filter((p) => p.type.startsWith('drop_'));
const kinds = Object.keys(DROPS.kinds);
describe('deliveries', () => {
  it('stand by some pubs and kitchens, clear of everything else there', () => {
    for (const t of kinds) expect(list.filter((p) => p.type === t).length, t).toBeGreaterThan(5);
    expect(list.length).toBeLessThan(140);
    // Not a warehouse: a street of kitchens had one at every door.
    for (const p of list) for (const q of list) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(DROPS.spread);
    for (const p of list) for (const q of nav.props) if (p !== q) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(TABLES.propClear);
    expect(deliveries({ ...nav, props: nav.props.filter((p) => !list.includes(p)) }, COLLISION.walls)).toEqual(list);
  });
  it('are known to the bike, to a walker and to the near models', () => {
    for (const t of kinds) {
      expect(IMPACT.soft[t]!.keep, t).toBeLessThan(1);
      expect(STAIRS.things.half[t], t).toBeDefined();
      expect(FINE_PROPS.has(t), t).toBe(true);
    }
  });
  it('stay on the ground they were given', async () => {
    const { MODELS } = await import('../src/slice/props');
    for (const t of kinds) {
      const k = new Kit();
      MODELS[t]!(k, {});
      const kind = DROPS.kinds[t]!;
      let tris = 0;
      for (const { position: p } of k.pack(false)) {
        tris += p.length / 9;
        for (let i = 0; i < p.length; i += 3) {
          expect(Math.abs(p[i]!), t).toBeLessThan(kind.half + 0.02);
          expect(p[i + 2]!, t).toBeLessThan(kind.back + 0.02);
          expect(-p[i + 2]!, t).toBeLessThan(kind.front + 0.02);
          expect(p[i + 1]!, t).toBeGreaterThan(-0.001);
          expect(p[i + 1]!, t).toBeLessThan(1.45);
        }
      }
      expect(tris, t).toBeLessThan(6000);
    }
  });
});
