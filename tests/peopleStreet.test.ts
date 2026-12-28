import { describe, expect, it } from 'vitest';
import { PEDS, PEOPLE_STREET } from '../src/config';
import { Rng } from '../src/core/rng';
import { edgeDepth } from '../src/map/edge';
import { isPeopleStreet, shutToTraffic, streetProps, strollable, withPeopleStreets } from '../src/map/peopleStreet';
import { acrossStreet } from '../src/sim/Pedestrians';
import { Surface, blankSurface } from '../src/sim/surface';
import { Traffic } from '../src/sim/Traffic';
import { DT, NAV, makeGame } from './harness';

const shut = shutToTraffic(NAV.roads);
const E = NAV.roads.edges;
const props = streetProps(NAV);
const oxford = new Surface(E.filter(isPeopleStreet));

describe('Oxford Street is closed to traffic', () => {
  it('shuts all of it and only what would lead nowhere else', () => {
    E.forEach((e, i) => {
      if (e.name === 'Oxford Street') expect(shut[i]).toBe(1);
      if (/New Oxford|Regent|Charing Cross|Tottenham/.test(e.name)) expect(shut[i]).toBe(0);
    });
    const extra = new Set(E.filter((e, i) => shut[i] && !isPeopleStreet(e)).map((e) => e.name));
    expect([...extra].sort()).toEqual(['Earlham Street', 'Great Portland Street', 'Poland Street', 'Winsley Street']);
  });
  it('nothing drives on it, and the rest still moves', () => {
    let moving = 0;
    let all = 0;
    for (const [x, z] of [[-200, -185], [-440, -135], [300, -262], [0, -215]] as const) {
      const t = new Traffic(NAV.roads, new Rng(3), undefined, NAV.bounds, shut);
      const still = new Map<object, number>();
      for (let i = 0; i < 60 * 120; i++) {
        t.step(DT, { x, z: z + 60, vx: 0, vz: 0 });
        for (const c of t.cars) {
          if (!c.active) {
            still.delete(c);
            continue;
          }
          expect(shut[c.edge]).toBe(0);
          all++;
          if (c.speed > 0.5) moving++;
          const s = c.speed > 0.5 ? 0 : (still.get(c) ?? 0) + DT;
          still.set(c, s);
          expect(s, 'stuck for good').toBeLessThan(45);
        }
      }
    }
    expect(moving / all).toBeGreaterThan(0.75);
  });
});

describe('the crowd has the street', () => {
  it('walks the carriageway, at road height, clear of live traffic', () => {
    const g = strollable(NAV);
    const street = g.edges.filter((e) => e.kind === 'street');
    expect(street.length).toBeGreaterThan(25);
    for (const e of g.edges) {
      expect(e.points[0]).toEqual(g.nodes[e.a]);
      expect(e.points[e.points.length - 1]).toEqual(g.nodes[e.b]);
    }
    // The baked part is untouched.
    expect(g.edges.slice(0, NAV.pavements.edges.length)).toEqual(NAV.pavements.edges);
  });
  it('is joined to the pavements: nobody is stuck in the road', () => {
    const g = strollable(NAV);
    const at = new Map<number, number[]>();
    g.edges.forEach((e, i) => { for (const n of [e.a, e.b]) at.set(n, [...(at.get(n) ?? []), i]); });
    const todo = [g.edges.findIndex((e) => e.kind === 'street')];
    const seen = new Set(todo);
    while (todo.length) {
      const e = g.edges[todo.pop()!]!;
      for (const n of [e.a, e.b]) for (const o of at.get(n)!) if (!seen.has(o)) { seen.add(o); todo.push(o); }
    }
    const lost = g.edges.filter((e, i) => e.kind === 'street' && !seen.has(i));
    expect(lost.length).toBe(0);
  });
  it('is thick on the ground, pavement and road, and walks about', () => {
    for (const [x, z] of [[-200, -187], [-60, -211], [150, -246]] as const) {
      const { g, bike } = makeGame(() => false, x, z);
      let on = 0;
      let near = 0;
      let n = 0;
      for (let i = 0; i < 60 * 60; i++) {
        bike.to(x, z);
        g.step(DT, false);
        if (i < 600 || i % 60) continue;
        n++;
        for (const p of g.peds.peds) {
          if (!p.active || Math.hypot(p.x - x, p.z - z) > 40) continue;
          near++;
          if (p.y === 0 && oxford.at(p.x, p.z, blankSurface()).road) on++;
        }
      }
      expect(near / n).toBeGreaterThan(25);
      expect(on / n).toBeGreaterThan(8);
    }
  });
  it('leaves the middle of each carriageway for a bike, and stays off the kerb', () => {
    for (const width of [3.1, 6.2, 7.2, 12])
      for (const wide of [-1, -0.4, 0.01, 0.6, 1]) {
        const d = Math.abs(acrossStreet(wide, width));
        expect(d).toBeGreaterThan(PEDS.knockRadius);
        expect(d).toBeLessThan(width / 2 - 0.3);
      }
  });
  it('the road has phones in the same share as anywhere', () => {
    const { g } = makeGame(() => false, -200, -187);
    for (let i = 0; i < 600; i++) g.step(DT, false);
    const a = g.peds.peds.filter((p) => p.active && g.peds.paths.graph.edges[p.edge]!.kind === 'street');
    expect(a.length).toBeGreaterThan(20);
    const phones = a.filter((p) => p.hasPhone).length / a.length;
    expect(Math.abs(phones - PEDS.phoneFraction)).toBeLessThan(0.25);
  });
});

describe('what stands in the street', () => {
  it('has benches, planters and boards, off the traffic and on the map', () => {
    const count = (t: string): number => props.filter((p) => p.type === t).length;
    expect(count('bench')).toBeGreaterThan(8);
    expect(count('planter')).toBeGreaterThan(16);
    expect(count('street_board')).toBeGreaterThan(4);
    const live = new Surface(E.filter((e) => !isPeopleStreet(e)));
    for (const p of props) {
      expect(edgeDepth(NAV.bounds, p.x, p.z)).toBeGreaterThan(PEOPLE_STREET.edge - 0.1);
      expect(live.at(p.x, p.z, blankSurface()).road && !live.at(p.x, p.z, blankSurface()).alley, `${p.type} ${p.x},${p.z}`).toBe(false);
      for (const v of NAV.venues) expect(Math.hypot(v.x - p.x, v.z - p.z)).toBeGreaterThan(PEOPLE_STREET.doorClear - 0.1);
    }
  });
  it('leaves a way through: every carriageway can still be ridden past everything on it', () => {
    for (const p of props.filter((q) => q.y === 0)) {
      const hit = oxford.at(p.x, p.z, blankSurface());
      const w = oxford.width(hit.edge);
      const half = p.type === 'street_board' ? PEOPLE_STREET.board.width / 2 : 0.35;
      expect(w / 2 + hit.distance - half, `${p.type} ${p.x},${p.z} of ${w}`).toBeGreaterThan(1.3);
    }
  });
  it('is added at load, never to the bake', () => {
    const n = withPeopleStreets(NAV);
    expect(n.props.slice(0, NAV.props.length)).toEqual(NAV.props);
    expect(NAV.props.some((p) => p.type === 'street_board')).toBe(false);
  });
});
