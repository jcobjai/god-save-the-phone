import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { HIRE_BIKES, IMPACT, STAIRS } from '../src/config';
import { toSeg } from '../src/map/backStreets';
import { inRing } from '../src/map/edge';
import { withKerbThings } from '../src/map/kerbThings';
import { withKerbside } from '../src/map/kerbside';
import { withTables } from '../src/map/tables';
import type { CollisionData, NavData } from '../src/map/types';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';

// GFX-MAP, step 476: hired bicycles, left where whoever hired them lost interest.
const TYPES = ['hire_bike', 'hire_down'];
describe.each([''])('hired bicycles on the map %s', (dir) => {
  const read = (f: string): unknown => JSON.parse(readFileSync(`public/assets/map/${dir}${f}.json`, 'utf8'));
  const walls = read('collision') as CollisionData;
  const nav = withKerbThings(withTables(withKerbside(read('nav') as NavData, walls), walls), walls);
  const list = nav.props.filter((p) => TYPES.includes(p.type));
  it('are many, and some have fallen over', () => {
    expect(list.length).toBeGreaterThan(40);
    expect(list.length).toBeLessThan(330);
    const down = list.filter((p) => p.type === 'hire_down').length;
    expect(down).toBeGreaterThan(4);
    expect(down).toBeLessThan(list.length * 0.4);
  });
  it('are in no house and no road, and leave the walkers their line', () => {
    for (const p of list) {
      const [c, s] = [Math.cos(p.h!), Math.sin(p.h!)];
      let walked = Infinity;
      for (const e of nav.pavements.edges) if (!e.low && e.kind !== 'crossing') for (let i = 0; i + 1 < e.points.length; i++) walked = Math.min(walked, toSeg(p.x, p.z, e.points[i]![0], e.points[i]![1], e.points[i + 1]![0], e.points[i + 1]![1]));
      expect(walked, `${p.x},${p.z}`).toBeGreaterThan(0.6);
      for (const d of [-0.85, 0, 0.85]) {
        const [x, z] = [p.x + c * d, p.z + s * d];
        expect(walls.walls.some((w) => w.y0 < 1 && inRing(w.ring, x, z)), `${x},${z}`).toBe(false);
      }
    }
  });
  it('and stand clear of one another and of what was there', () => {
    for (const p of list) for (const q of nav.props) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z), `${p.x},${p.z}`).toBeGreaterThan(TYPES.includes(q.type) ? HIRE_BIKES.apart * 0.8 : 1.2);
  });
});
it('they are known to the bike, to a walker and to the near models, and rest on the ground', async () => {
  const { MODELS } = await import('../src/slice/props');
  for (const t of TYPES) {
    expect(IMPACT.soft[t]!.keep).toBeLessThan(1);
    expect(STAIRS.things.half[t]).toBeDefined();
    expect(FINE_PROPS.has(t)).toBe(true);
    const k = new Kit();
    MODELS[t]!(k, new Proxy({}, { get: () => 'paint' }) as Record<string, string>);
    let [tris, lo, hi] = [0, 9, 0];
    for (const { position: p } of k.pack(false)) {
      tris += p.length / 9;
      for (let i = 1; i < p.length; i += 3) [lo, hi] = [Math.min(lo, p[i]!), Math.max(hi, p[i]!)];
    }
    expect(Math.abs(lo), t).toBeLessThan(0.02);
    if (t === 'hire_down') expect(hi).toBeLessThan(0.75);
    expect(tris, t).toBeLessThan(8000);
  }
});
