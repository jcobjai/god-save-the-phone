import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMPACT, STAIRS, TABLES } from '../src/config';
import { STANDS, tableProps } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { readShop } from '../src/slice/readShop';
import { ShopUnits } from '../src/map/shopUnits';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';
import { NAV } from './harness';

// GFX-MAP, step 384: florists, grocers, booksellers, record and souvenir shops had nothing out on the pavement.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const list = tableProps(NAV, COLLISION.walls).filter((p) => STANDS.includes(p.type));
describe('what shops put out on the pavement (step 384)', () => {
  it('is there, of every kind, each by a shop of its trade', () => {
    for (const t of STANDS) expect(list.filter((p) => p.type === t).length, t).toBeGreaterThan(4);
    const units = new ShopUnits(NAV.shops ?? []);
    for (const p of list) {
      const { off } = TABLES.kinds[p.type]!;
      const [ux, uz] = [-Math.cos(p.h!), -Math.sin(p.h!)];
      const [x, z] = [p.x - Math.sin(p.h!) * off, p.z + Math.cos(p.h!) * off];
      const own = units.on([x - ux * 0.5, z - uz * 0.5], [x + ux * 0.5, z + uz * 0.5]);
      expect(TABLES.types[readShop(own.glass, own.boards).type!], `${p.x},${p.z}`).toBe(p.type);
    }
  });
  it('is nowhere the street shows a house or another shop than the map says (step 386: asked of `Town`, both maps)', () => {
    for (const [x, z] of [[355.65, 302.94], [356.54, 304.45], [48.44, 106.58], [47.62, 105.03]]) expect(list.some((p) => Math.hypot(p.x - x!, p.z - z!) < 0.5), `${x},${z}`).toBe(false);
  });
  it('is known to the bike, to a walker and to the near models', () => {
    for (const t of STANDS) {
      expect(IMPACT.soft[t]!.keep, t).toBeLessThan(1);
      expect(STAIRS.things.half[t], t).toBeDefined();
      expect(FINE_PROPS.has(t), t).toBe(true);
    }
  });
  it('stays on the ground it was given, low enough for the window behind', async () => {
    const { MODELS } = await import('../src/slice/props');
    for (const t of STANDS) {
      const k = new Kit();
      MODELS[t]!(k, {});
      const kind = TABLES.kinds[t]!;
      let [top, tris] = [0, 0];
      for (const { position: p } of k.pack(false)) {
        tris += p.length / 9;
        for (let i = 0; i < p.length; i += 3) {
          expect(Math.abs(p[i]!), t).toBeLessThan(kind.half + 0.02);
          expect(p[i + 2]!, t).toBeLessThan(kind.back + 0.02);
          expect(-p[i + 2]!, t).toBeLessThan(kind.front + 0.02);
          expect(p[i + 1]!, t).toBeGreaterThan(-0.001);
          top = Math.max(top, p[i + 1]!);
        }
      }
      expect(top, t).toBeLessThan(t === 'stand_cards' ? 1.85 : 1.4);
      expect(tris, t).toBeLessThan(6000);
    }
  });
});
