import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { IMPACT, KERB_THINGS, STAIRS } from '../src/config';
import { toSeg } from '../src/map/backStreets';
import { inRing } from '../src/map/edge';
import { kerbLines } from '../src/map/kerbLines';
import { withKerbThings } from '../src/map/kerbThings';
import { withKerbside } from '../src/map/kerbside';
import { withTables } from '../src/map/tables';
import type { CollisionData, NavData } from '../src/map/types';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 473: the kerbs had lamps and bins and nothing that anybody had ever had to pay at.
const types = Object.keys(KERB_THINGS.kinds);
const signs = Object.keys(KERB_THINGS.ways.kinds);
describe.each([''])('what stands along the kerbs of the map %s', (dir) => {
  const read = (f: string): unknown => JSON.parse(readFileSync(`public/assets/map/${dir}${f}.json`, 'utf8'));
  const walls = read('collision') as CollisionData;
  const before = withTables(withKerbside(read('nav') as NavData, walls), walls);
  const nav = withKerbThings(before, walls);
  const list = nav.props.filter((p) => types.includes(p.type));
  it('some of each, the same every time', () => {
    for (const t of types) expect(list.filter((p) => p.type === t).length, t).toBeGreaterThan(12);
    expect(list.length).toBeLessThan(640);
    expect(withKerbThings(before, walls)).toEqual(nav);
  });
  it('on the pavement, in no house, clear of each other and of where people walk', () => {
    for (const p of list) {
      expect(walls.walls.some((w) => w.y0 < 1 && inRing(w.ring, p.x, p.z)), `${p.x},${p.z}`).toBe(false);
      expect(Math.min(...nav.props.filter((q) => q !== p).map((q) => Math.hypot(p.x - q.x, p.z - q.z)))).toBeGreaterThanOrEqual(KERB_THINGS.clear);
      let walked = Infinity;
      for (const e of nav.pavements.edges) if (!e.low && e.kind !== 'crossing') for (let i = 0; i + 1 < e.points.length; i++) walked = Math.min(walked, toSeg(p.x, p.z, e.points[i]![0], e.points[i]![1], e.points[i + 1]![0], e.points[i + 1]![1]));
      expect(walked).toBeGreaterThanOrEqual(KERB_THINGS.walk);
    }
  });
});
// Step 475: half the plates said "2 hours" beside two yellow lines.
describe.each([''])('plates about parking on the map %s', (dir) => {
  const read = (f: string): unknown => JSON.parse(readFileSync(`public/assets/map/${dir}${f}.json`, 'utf8'));
  const walls = read('collision') as CollisionData;
  const nav = withKerbThings(withTables(withKerbside(read('nav') as NavData, walls), walls), walls);
  it('agree with the lines painted at the kerb', () => {
    const says: Record<string, number> = { bay_plate: 0, pay_post: 0, no_wait: 1, no_stop: 2 };
    for (const t of Object.keys(says)) {
      const list = nav.props.filter((p) => p.type === t);
      expect(list.length, t).toBeGreaterThan(5);
      for (const p of list) {
        const by = nav.roads.edges.filter((e) => e.points.slice(1).some((b, i) => toSeg(p.x, p.z, e.points[i]![0], e.points[i]![1], b[0], b[1]) < e.width / 2 + 0.6));
        expect(by.some((e) => kerbLines(e.class, e.name) === says[t]), `${t} ${p.x},${p.z}`).toBe(true);
      }
    }
  });
});
// Step 474: a one-way street let anybody think what they liked.
describe.each([''])('one-way streets of the map %s', (dir) => {
  const read = (f: string): unknown => JSON.parse(readFileSync(`public/assets/map/${dir}${f}.json`, 'utf8'));
  const walls = read('collision') as CollisionData;
  const nav = withKerbThings(withTables(withKerbside(read('nav') as NavData, walls), walls), walls);
  it('say so where one comes to their wrong end, and which way at the other', () => {
    for (const t of signs) {
      const list = nav.props.filter((p) => p.type === t);
      expect(list.length, t).toBeGreaterThan(20);
      for (const p of list) {
        // It looks out of its street, over the corner, at whoever might come in: with the traffic at the way out, against it at the way in.
        const by = nav.roads.edges.filter((e) => e.oneway && !e.alley).flatMap((e) => e.points.slice(1).map((b, i) => {
          const a = e.points[i]!;
          return { d: toSeg(p.x, p.z, a[0], a[1], b[0], b[1]), dot: (Math.sin(p.h!) * (b[0] - a[0]) - Math.cos(p.h!) * (b[1] - a[1])) / Math.hypot(b[0] - a[0], b[1] - a[1]) };
        }));
        expect(by.some((q) => q.d < 9 && (t === 'no_entry' ? q.dot > 0.95 : q.dot < -0.95)), `${t} ${p.x},${p.z}`).toBe(true);
      }
    }
  });
});
it('they are known to the bike, to a walker and to the near models, and stand on the ground', async () => {
  const { MODELS } = await import('../src/slice/props');
  for (const t of [...types, ...signs]) {
    expect(IMPACT.soft[t]!.keep).toBeLessThan(1);
    expect(STAIRS.things.half[t]).toBeDefined();
    expect(FINE_PROPS.has(t)).toBe(true);
    const k = new Kit();
    MODELS[t]!(k, new Proxy({}, { get: () => 'paint' }) as Record<string, string>);
    let [tris, lo] = [0, 9];
    for (const { position: p } of k.pack(false)) {
      tris += p.length / 9;
      for (let i = 0; i < p.length; i += 3) {
        lo = Math.min(lo, p[i + 1]!);
        expect(Math.abs(p[i]!), t).toBeLessThan((KERB_THINGS.kinds[t] ?? KERB_THINGS.ways.kinds[t])!.half + 0.02);
      }
    }
    expect(lo).toBeGreaterThan(-0.001);
    expect(tris, t).toBeLessThan(2600);
  }
});
