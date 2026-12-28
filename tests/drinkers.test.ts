import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DRINKERS } from '../src/config';
import { Walls, toSeg } from '../src/map/backStreets';
import { withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { drinkersAt, drinkerwear } from '../src/slice/drinkers';
import { pedOutfit } from '../src/render/wardrobe';
import { poured } from '../src/slice/keepers';
import { NAV } from './harness';

// GFX-MAP, step 391: at seven in the evening nobody stood outside a pub.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const nav = withTables(NAV, COLLISION);
const groups = drinkersAt(nav, COLLISION.walls);
const all = groups.flat();
const at = (q: (typeof all)[number]): [number, number] => [q.at[12]!, q.at[14]!];

describe('people outside the pubs of an evening', () => {
  it('stand in threes and fours by the barrels, the same every time', () => {
    expect(groups.length).toBeGreaterThan(9);
    for (const g of groups) {
      expect([3, 4]).toContain(g.length);
      const c = [0, 1].map((k) => g.reduce((s, q) => s + at(q)[k]!, 0) / g.length);
      expect(Math.min(...nav.props.filter((p) => p.type === 'barrel').map((p) => Math.hypot(p.x - c[0]!, p.z - c[1]!)))).toBeLessThan(5);
      // Each looks into the ring: they face -z of their own place.
      for (const q of g) expect(-q.at[8]! * (c[0]! - at(q)[0]) - q.at[10]! * (c[1]! - at(q)[1])).toBeGreaterThan(0.2);
    }
    expect(drinkersAt(nav, COLLISION.walls)).toEqual(groups);
  });
  it('are on the pavement, in nobody\'s way and in nothing', () => {
    const walls = new Walls(COLLISION.walls);
    for (const q of all) {
      const [x, z] = at(q);
      expect(walls.gap(x, z, 2), `${x},${z}`).toBeGreaterThan(0.38);
      for (const p of nav.props) expect(Math.hypot(p.x - x, p.z - z), `${x},${z} ${p.type}`).toBeGreaterThan(0.6);
      for (const o of all) if (o !== q) expect(Math.hypot(at(o)[0] - x, at(o)[1] - z)).toBeGreaterThan(0.6);
      for (const [list, keep] of [[nav.roads.edges, 0.3], [nav.pavements.edges, DRINKERS.walk]] as const)
        for (const e of list) for (let i = 0; i + 1 < e.points.length; i++)
          expect(toSeg(x, z, e.points[i]![0]!, e.points[i]![1]!, e.points[i + 1]![0]!, e.points[i + 1]![1]!)).toBeGreaterThan(keep + ('width' in e ? (e.width as number) / 2 : 0) - 0.01);
    }
  });
  it('are given a cup and not a pint in whatever dress may mean no beer, here and in every shop', () => {
    for (let i = 0; i < 400; i++) {
      const o = pedOutfit(i);
      const no = o.torso === 'robe' || ['hijab', 'kufi'].includes(o.hair);
      expect(poured(o, 'pint'), o.hair).toBe(no ? 'cup' : 'pint');
      expect(poured(o, 'cup')).toBe('cup');
    }
    // Nobody in work clothes or running kit either: they have been home, or not yet left.
    for (let i = 0; i < 8; i++) expect(poured(drinkerwear(i), 'pint')).toBe('pint');
  });
  it('have a drink each and are not all dressed alike', () => {
    for (const q of all) expect([q.has, q.out, q.sit]).toEqual(['pint', true, false]);
    expect(new Set([0, 1, 2, 3, 4, 5].map((i) => JSON.stringify(drinkerwear(i)))).size).toBeGreaterThan(4);
  });
});
