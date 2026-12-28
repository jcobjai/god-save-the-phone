import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BROWSERS, CLEANERS, TABLES } from '../src/config';
import { withTables } from '../src/map/tables';
import type { CollisionData } from '../src/map/types';
import { browserwear, browsersAt } from '../src/slice/browsers';
import { cleanerSpots } from '../src/slice/cleaners';
import { seat } from '../src/slice/keepers';
import { NAV } from './harness';

// GFX-MAP, step 392: every window was dressed, and nobody ever stopped to look in one.
const COLLISION = JSON.parse(readFileSync('public/assets/map/collision.json', 'utf8')) as CollisionData;
const nav = withTables(NAV, COLLISION);
const wipers = cleanerSpots(nav, COLLISION.walls);
const groups = browsersAt(nav, COLLISION.walls, wipers);

describe('people looking in at the windows', () => {
  it('are at many shops, alone or in twos, the same every time', () => {
    expect(groups.length).toBeGreaterThan(40);
    const twos = groups.filter((g) => g.people.length === 2).length;
    expect(twos).toBeGreaterThan(groups.length * 0.2);
    expect(twos).toBeLessThan(groups.length * 0.8);
    expect(browsersAt(nav, COLLISION.walls, wipers)).toEqual(groups);
  });
  it('look at the glass, near enough, and each other a little', () => {
    for (const { spot, people } of groups) for (const q of people) {
      // The way they face (-z of their own) against the way to the glass.
      expect(-q.at[8]! * -Math.sin(spot.h!) + -q.at[10]! * Math.cos(spot.h!)).toBeGreaterThan(0.85);
      expect([q.out, q.sit, q.has]).toEqual([true, false, undefined]);
    }
  });
  it('are as mixed as the street: no two of those drawn at once from the same rail', () => {
    const l = Array.from({ length: BROWSERS.most }, (_, i) => browserwear(i));
    expect(new Set(l.map((o) => o.recipe)).size).toBe(BROWSERS.most);
    expect(browserwear(2)).toEqual(l[2]);
  });
  it('are not the same one at every window: who takes a place goes by the place', () => {
    const none = Array.from({ length: BROWSERS.most }, () => null);
    const who = groups.slice(0, 40).map(({ spot, people }) => seat(people.slice(0, 1), none, spot.x, spot.z, 30, 3).findIndex((q) => q));
    for (let i = 0; i < BROWSERS.most; i++) expect(who.filter((w) => w === i).length, `${i}`).toBeGreaterThan(1);
  });
  it('stand clear of everything put out and of the window cleaners', () => {
    for (const { spot, people } of groups) {
      for (const p of nav.props) expect(Math.hypot(p.x - spot.x, p.z - spot.z)).toBeGreaterThanOrEqual(TABLES.propClear);
      for (const w of wipers) expect(Math.hypot(w.x - spot.x, w.z - spot.z)).toBeGreaterThan(CLEANERS.bucket + 1);
      if (people.length === 2) expect(Math.hypot(people[0]!.at[12]! - people[1]!.at[12]!, people[0]!.at[14]! - people[1]!.at[14]!)).toBeGreaterThan(0.55);
    }
    for (const a of groups) for (const b of groups) if (a !== b) expect(Math.hypot(a.spot.x - b.spot.x, a.spot.z - b.spot.z)).toBeGreaterThanOrEqual(BROWSERS.apart);
  });
});
