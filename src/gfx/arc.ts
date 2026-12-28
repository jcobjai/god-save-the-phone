type XZ = readonly [number, number];

export interface CornerFront {
  id: number;
  a: XZ;
  b: XZ;
  h: number;
  podium: boolean;
  party: boolean;
}

export interface Chain {
  /** The baked fronts this corner replaces. */
  ids: number[];
  /** Its ends, ordered so that the left of from -> to is the junction (the way `wallFrame` faces a wall outwards). */
  from: XZ;
  to: XZ;
  h: number;
}

/**
 * GFX-CIRCUS: the corner faces of the blocks round a junction, read off the fronts: tall faces whose middle is within
 * `reach` of the junction's middle, joined end to end, one chain per corner.
 */
export function quadrantChains(fronts: readonly CornerFront[], q: { x: number; z: number; reach: number; minHeight: number }): Chain[] {
  const by = new Map<string, CornerFront[]>();
  for (const f of fronts) {
    if (f.party || f.podium || f.h < q.minHeight) continue;
    const mx = (f.a[0] + f.b[0]) / 2 - q.x;
    const mz = (f.a[1] + f.b[1]) / 2 - q.z;
    if (Math.hypot(mx, mz) > q.reach) continue;
    const key = `${mx > 0 ? 'e' : 'w'}${mz > 0 ? 's' : 'n'}`;
    const list = by.get(key);
    if (list) list.push(f);
    else by.set(key, [f]);
  }
  const out: Chain[] = [];
  for (const list of by.values()) {
    // The chain's ends are the two points only one front touches.
    const count = new Map<string, { p: XZ; n: number }>();
    for (const f of list)
      for (const p of [f.a, f.b]) {
        const k = `${p[0].toFixed(1)},${p[1].toFixed(1)}`;
        const c = count.get(k);
        if (c) c.n++;
        else count.set(k, { p, n: 1 });
      }
    const ends = [...count.values()].filter((c) => c.n === 1).map((c) => c.p);
    if (ends.length !== 2) continue;
    let [from, to] = ends as [XZ, XZ];
    const nx = -(to[1] - from[1]);
    const nz = to[0] - from[0];
    if (nx * (q.x - from[0]) + nz * (q.z - from[1]) < 0) [from, to] = [to, from];
    out.push({ ids: list.map((f) => f.id), from, to, h: Math.max(...list.map((f) => f.h)) });
  }
  return out;
}

/**
 * Points along a curve from `from` to `to` that is hollow towards the junction: an arc of `radius` whose centre lies on the
 * junction's side of the straight line. `bays` equal straight faces; `bay` is the width of each.
 */
export function arcFront(from: XZ, to: XZ, q: { radius: number }, bays: number): { points: XZ[]; bay: number; centre: XZ } {
  const cx = to[0] - from[0];
  const cz = to[1] - from[1];
  const chord = Math.hypot(cx, cz);
  const r = Math.max(q.radius, chord / 2 + 0.01);
  const back = Math.sqrt(r * r - (chord * chord) / 4);
  // Left of from -> to.
  const nx = -cz / chord;
  const nz = cx / chord;
  const centre: XZ = [(from[0] + to[0]) / 2 + nx * back, (from[1] + to[1]) / 2 + nz * back];
  const a0 = Math.atan2(from[1] - centre[1], from[0] - centre[0]);
  let da = Math.atan2(to[1] - centre[1], to[0] - centre[0]) - a0;
  while (da > Math.PI) da -= Math.PI * 2;
  while (da < -Math.PI) da += Math.PI * 2;
  const points: XZ[] = [];
  for (let i = 0; i <= bays; i++) {
    if (i === 0) points.push(from);
    else if (i === bays) points.push(to);
    else points.push([centre[0] + Math.cos(a0 + (da * i) / bays) * r, centre[1] + Math.sin(a0 + (da * i) / bays) * r]);
  }
  return { points, bay: 2 * r * Math.sin(Math.abs(da) / bays / 2), centre };
}
