import { VENUES } from '../../src/config';
import type { NavVenue } from '../../src/map/types';
import { VENUE_NAMES, type VenueFront, type VenueKind, venueTiles } from '../../src/map/venues';
import type { Tags } from '../../src/map/heights';
import type { ShopUnit } from './buildings';
import type { Pt } from '../../src/map/geom2d';

/** Tags whose shops become sweet or vape shops, in order of preference. Only the position and kind are used, never the real name. */
const CANDY_TAGS = new Set(['confectionery', 'sweets', 'newsagent', 'convenience', 'kiosk']);
const VAPE_TAGS = new Set(['tobacco', 'e-cigarette', 'vape']);

export interface ShopPoi {
  at: Pt;
  tags: Tags;
}

export interface VenuePlan {
  venues: NavVenue[];
  /** Shopfronts to dress differently, by unit key. */
  fronts: Map<string, VenueFront>;
}

const dist = (a: Pt, b: Pt): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const r2 = (v: number): number => Math.round(v * 100) / 100;

/**
 * Put the game's invented shops on shopfronts the bake has already drawn: sweet and vape shops near mapped ones first,
 * then authored extras, then the arcades (two fronts of one building on different streets).
 */
export function planVenues(units: readonly ShopUnit[], pois: readonly ShopPoi[], usable: (door: Pt) => boolean): VenuePlan {
  const V = VENUES;
  const venues: NavVenue[] = [];
  const fronts: VenuePlan['fronts'] = new Map();
  const taken: Pt[] = [];
  const good = units.filter((u) => u.len >= V.minFront && u.len <= V.maxFront && u.street !== '' && usable(doorOf(u)));
  const counts = new Map<VenueKind, number>();

  const claim = (u: ShopUnit, kind: VenueKind, name: string, link?: number, filler = false): NavVenue => {
    const t = venueTiles(name);
    const door = doorOf(u);
    const v: NavVenue = { id: venues.length, kind, name, x: r2(door[0]), z: r2(-door[1]), h: r2(Math.atan2(u.n[0], u.n[1])), street: u.street };
    if (link !== undefined) v.link = link;
    if (filler) v.filler = true;
    venues.push(v);
    fronts.set(u.key, t);
    taken.push(u.mid);
    return v;
  };
  const nextName = (kind: VenueKind): string => {
    const names = VENUE_NAMES[kind];
    const n = counts.get(kind) ?? 0;
    counts.set(kind, n + 1);
    return names[n % names.length]!;
  };
  const nearest = (p: Pt, reach: number, pool: readonly ShopUnit[] = good): ShopUnit | null => {
    let best: ShopUnit | null = null;
    let bestD = reach;
    for (const u of pool) {
      const d = dist(u.mid, p);
      if (d >= bestD || fronts.has(u.key) || taken.some((q) => dist(q, u.mid) < V.spacing)) continue;
      best = u;
      bestD = d;
    }
    return best;
  };

  for (const a of V.arcades) {
    // Two fronts of the same building that look onto different streets.
    const at: Pt = [a.x, -a.z];
    let pair: [ShopUnit, ShopUnit] | null = null;
    let bestD: number = V.arcadeReach;
    for (const u of good) {
      if (dist(u.mid, at) > V.arcadeReach) continue;
      for (const o of good) {
        if (o.building !== u.building || o.street === u.street || o.key === u.key) continue;
        const through = dist(u.mid, o.mid);
        if (through < V.arcadeLength.min || through > V.arcadeLength.max || u.n[0] * o.n[0] + u.n[1] * o.n[1] > 0.3) continue;
        if (taken.some((q) => dist(q, u.mid) < V.spacing || dist(q, o.mid) < V.spacing)) continue;
        const d = dist([(u.mid[0] + o.mid[0]) / 2, (u.mid[1] + o.mid[1]) / 2], at);
        if (d < bestD) {
          bestD = d;
          pair = [u, o];
        }
      }
    }
    if (!pair) continue;
    const first = venues.length;
    claim(pair[0], 'arcade', a.name, first + 1);
    claim(pair[1], 'arcade', a.name, first);
  }
  for (const [tags, kind, limit] of [[VAPE_TAGS, 'vape', V.fromMap.vape], [CANDY_TAGS, 'candy', V.fromMap.candy]] as const) {
    let used = 0;
    for (const poi of pois) {
      if (used >= limit || !tags.has(poi.tags.shop ?? '')) continue;
      const u = nearest(poi.at, V.poiReach);
      if (!u) continue;
      claim(u, kind, nextName(kind));
      used++;
    }
  }
  for (const e of V.authored) {
    // Never on a palace: up close the street rebuild reads the palace's name over the venue's.
    const u = nearest([e.x, -e.z], V.authoredReach, good.filter((q) => !q.grand && (e.street === undefined || q.street === e.street)));
    if (u) claim(u, e.kind, nextName(e.kind));
  }
  // FB-1211-10: wherever the rider is, a kitchen and a ride shop are not far. Fill the worst gap first, kind by kind in turn.
  for (const c of V.cover) {
    const near = (p: Pt): number => {
      let d = Infinity;
      for (const v of venues) if (c.counts.includes(v.kind)) d = Math.min(d, dist(p, [v.x, -v.z]));
      return d;
    };
    const pool = good.filter((q) => !q.grand);
    for (let n = 0; n < c.most; n++) {
      let worst: ShopUnit | null = null;
      let worstD: number = c.reach;
      for (const u of pool) {
        const d = near(u.mid);
        if (d > worstD) {
          worstD = d;
          worst = u;
        }
      }
      if (!worst) break;
      const u = nearest(worst.mid, V.authoredReach, pool);
      if (!u) {
        pool.splice(pool.indexOf(worst), 1);
        continue;
      }
      const kind = c.kinds[n % c.kinds.length]!;
      claim(u, kind, nextName(kind), undefined, true);
    }
  }
  return { venues, fronts };
}

/** Where someone stands to use the door: on the pavement in front of it (bake coords). */
function doorOf(u: ShopUnit): Pt {
  return [u.mid[0] + u.n[0] * VENUES.doorStep, u.mid[1] + u.n[1] * VENUES.doorStep];
}
