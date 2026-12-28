import { POLICE } from '../config';
import type { Rng } from '../core/rng';
import type { RoadEdge } from '../map/types';
import { angleDelta } from './bikeModel';
import type { GraphPaths, PathPoint, PathSample } from './PavementPaths';

/** Something that travels the road graph. */
export interface Mover {
  x: number;
  z: number;
  heading: number;
  speed: number;
  edge: number;
  dist: number;
  dir: 1 | -1;
  rejoinX: number;
  rejoinZ: number;
  rejoinEdge: number;
  rejoinDist: number;
}

/** Clear line between two ground points at eye height; true = nothing solid in the way. */
export type LosTest = (ax: number, az: number, bx: number, bz: number) => boolean;

export type EdgeFilter = (e: RoadEdge) => boolean;
export const ANY_EDGE: EdgeFilter = () => true;
/** Cars and mopeds of the Patrol, and all civilian traffic: not in alleys, mews or yards. */
export const VEHICLE_EDGE: EdgeFilter = (e) => !e.alley;

/** Distances along the roads to a target, for one class of traveller. */
export class RouteField {
  readonly cost: Float32Array;
  private readonly queue: number[] = [];

  constructor(
    private readonly roads: GraphPaths<RoadEdge>,
    readonly canEnter: EdgeFilter,
  ) {
    this.cost = new Float32Array(roads.graph.nodes.length).fill(Infinity);
  }

  /** Dijkstra over road nodes from the node nearest (x, z). */
  rebuild(x: number, z: number): void {
    const { nodes, edges } = this.roads.graph;
    const { cost, queue, roads } = this;
    cost.fill(Infinity);
    let start = -1;
    let bestD = Infinity;
    for (let i = 0; i < nodes.length; i++) {
      if (!roads.edgesAt(i).some((e) => this.canEnter(edges[e]!))) continue;
      const d = (nodes[i]![0] - x) ** 2 + (nodes[i]![1] - z) ** 2;
      if (d < bestD) {
        bestD = d;
        start = i;
      }
    }
    if (start < 0) return;
    // The graph is small (hundreds of nodes): a simple queue-based relaxation is plenty.
    queue.length = 0;
    cost[start] = 0;
    queue.push(start);
    for (let head = 0; head < queue.length; head++) {
      const n = queue[head]!;
      const base = cost[n]!;
      for (const ei of roads.edgesAt(n)) {
        const e = edges[ei]!;
        if (!this.canEnter(e)) continue;
        const other = e.a === n ? e.b : e.a;
        const c = base + roads.lengths[ei]!;
        if (c < cost[other]! - 0.01) {
          cost[other] = c;
          queue.push(other);
        }
      }
    }
  }
}

/** Moving along the baked road graph: shared by the Patrol and the content creators. */
export class RoadMover {
  private readonly pt: PathPoint = { x: 0, z: 0, tx: 0, tz: 0 };

  constructor(
    readonly roads: GraphPaths<RoadEdge>,
    private readonly rng: Rng,
    private readonly los: LosTest,
  ) {}

  steer(u: Mover, want: number, maxTurn: number): void {
    u.heading += Math.max(-maxTurn, Math.min(maxTurn, angleDelta(want, u.heading)));
  }

  /** Nearest road sample the mover can see a straight line to (so rejoining never crosses a building). */
  planRejoin(u: Mover, canEnter: EdgeFilter): boolean {
    const { edges } = this.roads.graph;
    const ok = (c: PathSample): boolean => canEnter(edges[c.edge]!);
    const s: PathSample | null = this.roads.nearestSample(u.x, u.z, (c) => ok(c) && this.los(u.x, u.z, c.x, c.z)) ?? this.roads.nearestSample(u.x, u.z, ok);
    if (!s) return false;
    u.rejoinX = s.x;
    u.rejoinZ = s.z;
    u.rejoinEdge = s.edge;
    u.rejoinDist = s.dist;
    return true;
  }

  /** On an edge: head for whichever end is closer (by road) to the target. */
  chooseDirection(u: Mover, field: RouteField): void {
    const e = this.roads.graph.edges[u.edge]!;
    const len = this.roads.lengths[u.edge]!;
    u.dir = len - u.dist + field.cost[e.b]! <= u.dist + field.cost[e.a]! ? 1 : -1;
  }

  /** Face the end of the edge that is closer to a point. */
  faceToward(u: Mover, x: number, z: number): void {
    const e = this.roads.graph.edges[u.edge]!;
    const na = this.roads.graph.nodes[e.a]!;
    const nb = this.roads.graph.nodes[e.b]!;
    u.dir = Math.hypot(nb[0] - x, nb[1] - z) < Math.hypot(na[0] - x, na[1] - z) ? 1 : -1;
  }

  /** Walk straight to the rejoin point. True once on the graph again. */
  rejoin(u: Mover, step: number, maxTurn: number, field: RouteField): boolean {
    const dx = u.rejoinX - u.x;
    const dz = u.rejoinZ - u.z;
    const d = Math.hypot(dx, dz);
    if (d < Math.max(1.2, step * 1.5)) {
      u.edge = u.rejoinEdge;
      u.dist = u.rejoinDist;
      u.dir = 1;
      this.chooseDirection(u, field);
      return true;
    }
    this.steer(u, Math.atan2(dx, -dz), maxTurn);
    u.x += (dx / d) * step;
    u.z += (dz / d) * step;
    return false;
  }

  advance(u: Mover, step: number, hunting: boolean, field: RouteField): void {
    let left = step;
    for (let guard = 0; guard < 4 && left > 0; guard++) {
      const len = this.roads.lengths[u.edge]!;
      const room = u.dir > 0 ? len - u.dist : u.dist;
      if (left < room) {
        u.dist += left * u.dir;
        return;
      }
      left -= room;
      const e = this.roads.graph.edges[u.edge]!;
      const node = u.dir > 0 ? e.b : e.a;
      const next = this.pickNext(u, node, hunting, field);
      const before = this.roads.pointAt(u.edge, u.dist, this.pt);
      const inX = before.tx * u.dir;
      const inZ = before.tz * u.dir;
      if (next < 0) {
        u.dist = u.dir > 0 ? len : 0;
        u.dir = u.dir > 0 ? -1 : 1;
        u.speed *= POLICE.cornerSpeedKeep;
        continue;
      }
      const ne = this.roads.graph.edges[next]!;
      u.edge = next;
      if (ne.a === node) {
        u.dist = 0;
        u.dir = 1;
      } else {
        u.dist = this.roads.lengths[next]!;
        u.dir = -1;
      }
      const after = this.roads.pointAt(u.edge, u.dist, this.pt);
      const turn = Math.acos(Math.max(-1, Math.min(1, inX * after.tx * u.dir + inZ * after.tz * u.dir)));
      if (turn > POLICE.cornerAngle) u.speed *= POLICE.cornerSpeedKeep;
    }
  }

  /** Next edge at a junction: down the route field when hunting, at random when wandering. */
  private pickNext(u: Mover, node: number, hunting: boolean, field: RouteField): number {
    const all = this.roads.edgesAt(node);
    const { edges } = this.roads.graph;
    let open = 0;
    for (const o of all) if (field.canEnter(edges[o]!)) open++;
    let best = -1;
    let bestCost = Infinity;
    let count = 0;
    for (const o of all) {
      if (!field.canEnter(edges[o]!) || (o === u.edge && open > 1)) continue;
      count++;
      if (hunting) {
        const e = edges[o]!;
        const cost = this.roads.lengths[o]! + field.cost[e.a === node ? e.b : e.a]!;
        if (cost < bestCost) {
          bestCost = cost;
          best = o;
        }
      } else if (this.rng.next() < 1 / count) {
        best = o; // reservoir sample: uniform over the options
      }
    }
    return best;
  }

  /** Keep left of the centre-line by `lane` metres, clamped so narrow lanes do not put anyone in a wall. */
  place(u: Mover, dt: number, lane: number, maxTurn: number, snap: boolean): void {
    const pt = this.roads.pointAt(u.edge, u.dist, this.pt);
    const dx = pt.tx * u.dir;
    const dz = pt.tz * u.dir;
    const off = Math.min(lane, Math.max(0, this.roads.graph.edges[u.edge]!.width / 2 - 1));
    const targetX = pt.x + dz * off;
    const targetZ = pt.z - dx * off;
    const want = Math.atan2(dx, -dz);
    if (snap) {
      u.x = targetX;
      u.z = targetZ;
      u.heading = want;
    } else {
      const k = Math.min(1, dt * 4);
      u.x += (targetX - u.x) * k;
      u.z += (targetZ - u.z) * k;
      this.steer(u, want, maxTurn);
    }
  }
}
