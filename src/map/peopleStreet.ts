import { PEOPLE_STREET } from '../config';
import { edgeDepth } from './edge';
import type { NavData, NavProp, PavementEdge, RoadEdge, XZ } from './types';

type Roads = NavData['roads'];
type Pt = { x: number; z: number; tx: number; tz: number };

/** A street given over to people: no traffic on it, though a bike (and the Patrol) may still use it. */
export const isPeopleStreet = (e: Pick<RoadEdge, 'name'>): boolean => PEOPLE_STREET.names.includes(e.name);

/**
 * Road edges civilian traffic may not use (1): the people streets, and whatever would now lead nowhere but up to one.
 * Roads that already ended in the air (the rim of the map) are left alone.
 */
export function shutToTraffic(roads: Roads): Uint8Array {
  const { edges, nodes } = roads;
  const at: number[][] = nodes.map(() => []);
  edges.forEach((e, i) => {
    at[e.a]!.push(i);
    if (e.b !== e.a) at[e.b]!.push(i);
  });
  const shut = Uint8Array.from(edges, (e) => (isPeopleStreet(e) ? 1 : 0));
  const others = (node: number, i: number, closed: boolean): boolean => at[node]!.some((o) => o !== i && !edges[o]!.alley && (!closed || !shut[o]));
  for (let again = true; again; ) {
    again = false;
    edges.forEach((e, i) => {
      if (shut[i] || e.alley) return;
      if ([e.a, e.b].some((n) => others(n, i, false) && !others(n, i, true))) {
        shut[i] = 1;
        again = true;
      }
    });
  }
  return shut;
}

/** Distance from a segment, and how far along it. */
function near(a: XZ, b: XZ, x: number, z: number): { d: number; t: number } {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
  return { d: Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t), t };
}

/** Metres to the nearest carriageway's side (negative on it), of the edges that pass. */
function clear(edges: readonly RoadEdge[], x: number, z: number): number {
  let best = Infinity;
  for (const e of edges) for (let i = 0; i + 1 < e.points.length; i++) best = Math.min(best, near(e.points[i]!, e.points[i + 1]!, x, z).d - e.width / 2);
  return best;
}

/** Points every `step` metres along a road, from `start`. */
function* walk(e: RoadEdge, step: number, start: number): Generator<Pt> {
  let done = 0;
  let next = start;
  for (let i = 0; i + 1 < e.points.length; i++) {
    const [a, b] = [e.points[i]!, e.points[i + 1]!];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (len < 1e-6) continue;
    const [tx, tz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    for (; next <= done + len; next += step) yield { x: a[0] + tx * (next - done), z: a[1] + tz * (next - done), tx, tz };
    done += len;
  }
}

/** The carriageways people walk on: not where live traffic crosses, and not off the map. */
function strolls(nav: Pick<NavData, 'roads' | 'bounds'>): RoadEdge[] {
  const live = nav.roads.edges.filter((e) => !isPeopleStreet(e) && PEOPLE_STREET.keepOff.includes(e.class));
  return nav.roads.edges.filter((e) => {
    if (!isPeopleStreet(e) || e.points.some((p) => edgeDepth(nav.bounds, p[0], p[1]) < 0)) return false;
    const m = e.points[Math.floor(e.points.length / 2)]!;
    const [a, b] = [e.points[0]!, e.points[e.points.length - 1]!];
    const mid: XZ = e.points.length > 2 ? m : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    return clear(live, mid[0], mid[1]) > 0;
  });
}

/** The pavement graph with the closed carriageways added to it, joined to the pavements at either side. */
export function strollable(nav: NavData): NavData['pavements'] {
  const nodes: XZ[] = [...nav.pavements.nodes];
  const edges: PavementEdge[] = [...nav.pavements.edges];
  const seen = new Map<number, number>();
  const { roads } = nav;
  const ways = strolls(nav);
  for (const e of ways) {
    const ends = [e.a, e.b].map((n) => {
      let id = seen.get(n);
      if (id === undefined) seen.set(n, (id = nodes.push(roads.nodes[n]!) - 1));
      return id;
    });
    edges.push({ a: ends[0]!, b: ends[1]!, points: e.points, kind: 'street', width: e.width });
  }
  // A way on and off at every junction: one to each side, over the kerb.
  const used = new Set(nav.pavements.edges.filter((e) => e.kind !== 'crossing').flatMap((e) => [e.a, e.b]));
  for (const [n, id] of seen) {
    const [x, z] = roads.nodes[n]!;
    const on = ways.find((e) => e.a === n || e.b === n)!;
    const [p, q] = [on.points[0]!, on.points[on.points.length - 1]!];
    const side = (c: XZ): number => Math.sign((q[0] - p[0]) * (c[1] - z) - (q[1] - p[1]) * (c[0] - x));
    for (const s of [-1, 1]) {
      let best = -1;
      let bestD: number = PEOPLE_STREET.join;
      for (const c of used) {
        const v = nodes[c]!;
        const d = Math.hypot(v[0] - x, v[1] - z);
        if (d < bestD && side(v) === s && clear(roads.edges, v[0], v[1]) > 0) {
          best = c;
          bestD = d;
        }
      }
      if (best < 0) continue;
      // Down off the kerb: on the road as far as the last bit of carriageway, on the pavement after it.
      const v = nodes[best]!;
      const n2 = Math.ceil(bestD / 0.25);
      let k = n2;
      while (k > 0 && clear(roads.edges, x + ((v[0] - x) * k) / n2, z + ((v[1] - z) * k) / n2) > 0) k--;
      const kerb: XZ = [x + ((v[0] - x) * k) / n2, z + ((v[1] - z) * k) / n2];
      const kerbId = nodes.push(kerb) - 1;
      edges.push({ a: id, b: kerbId, points: [roads.nodes[n]!, kerb], kind: 'crossing' });
      edges.push({ a: kerbId, b: best, points: [kerb, v], kind: 'footway' });
    }
  }
  return { nodes, edges };
}

/** What stands in the street now that nothing drives down it. `y` is the ground it stands on. */
export function streetProps(nav: NavData): NavProp[] {
  const P = PEOPLE_STREET;
  const out: NavProp[] = [];
  const mine = nav.roads.edges.filter(isPeopleStreet);
  const others = nav.roads.edges.filter((e) => !isPeopleStreet(e));
  const round = (v: number): number => Math.round(v * 100) / 100;
  const free = (x: number, z: number, gap: number): boolean =>
    edgeDepth(nav.bounds, x, z) > P.edge &&
    clear(others, x, z) > P.junction &&
    !nav.venues.some((v) => Math.hypot(v.x - x, v.z - z) < P.doorClear) &&
    !nav.spawns.some((v) => Math.hypot(v.x - x, v.z - z) < P.spawnClear) &&
    !nav.props.some((q) => Math.hypot(q.x - x, q.z - z) < P.propClear) &&
    !out.some((q) => Math.hypot(q.x - x, q.z - z) < gap);

  // Benches and planters, turn about: down the middle where there is an island, by the kerb where there is not.
  let n = 0;
  for (const e of mine)
    for (const w of walk(e, P.spacing, P.spacing / 2))
      for (const s of [1, -1]) {
        const [nx, nz] = [-w.tz * s, w.tx * s];
        // Across from here: is there another carriageway, and what is between?
        let gap = 0;
        for (let d = e.width / 2 + 0.2; d < e.width / 2 + P.island.most; d += 0.2) {
          if (clear(mine, w.x + nx * d, w.z + nz * d) <= 0) {
            gap = d - e.width / 2;
            break;
          }
        }
        const island = gap >= P.island.least;
        if (!island && e.width < P.kerbside) continue;
        const off = island ? e.width / 2 + gap / 2 : e.width / 2 - P.kerbInset;
        const x = round(w.x + nx * off);
        const z = round(w.z + nz * off);
        // On the island, or on the road: never half on somebody else's carriageway.
        if (!free(x, z, P.spacing * 0.8) || (!island && clear(mine.filter((o) => o !== e), x, z) < 1)) continue;
        out.push({ type: n % 3 === 1 ? 'bench' : 'planter', x, z, y: island ? nav.kerbHeight : 0, h: round(Math.atan2(-nx, nz)) });
        n++;
      }

  // Boards wherever traffic would have turned in, at the left of the way in, with room to ride past.
  for (const e of mine)
    for (const [node, flip] of [[e.a, false], [e.b, true]] as const) {
      const turnIn = others.some((o) => (o.a === node || o.b === node) && P.keepOff.includes(o.class));
      if (!turnIn) continue;
      const line: RoadEdge = flip ? { ...e, points: [...e.points].reverse() } : e;
      for (const w of walk(line, 0.5, 2)) {
        if (clear(others, w.x, w.z) < P.board.clear) continue;
        const off = e.width / 2 - P.board.width / 2 + P.board.over;
        const x = round(w.x + w.tz * off);
        const z = round(w.z - w.tx * off);
        if (edgeDepth(nav.bounds, x, z) > P.edge && !out.some((q) => q.type === 'street_board' && Math.hypot(q.x - x, q.z - z) < P.board.apart) && !nav.venues.some((v) => Math.hypot(v.x - x, v.z - z) < P.doorClear))
          out.push({ type: 'street_board', x, z, y: 0, h: round(Math.atan2(-w.tx, w.tz)) });
        break;
      }
    }
  return out;
}

/** The map as it is ridden: what the bake says, plus what stands in the closed streets. */
export const withPeopleStreets = (nav: NavData): NavData => ({ ...nav, props: [...nav.props, ...streetProps(nav)] });
