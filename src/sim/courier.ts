import { COURIER } from '../config';
import type { Rng } from '../core/rng';
import type { RoadEdge } from '../map/types';
import type { GraphPaths } from './PavementPaths';
import { type LosTest, type Mover, RoadMover, RouteField, VEHICLE_EDGE } from './RoadMover';
import type { StashPoint } from './stash';

/**
 * The courier mate: a delivery rider on a moped who goes round a loop of main roads and takes phones from a rider alongside.
 * It is a stash that moves, and one that is never shut: `point` is its entry in the stash list, updated in place each tick.
 */
export class Courier implements Mover {
  x = 0;
  z = 0;
  heading = 0;
  /** The last tick's, for drawing between ticks. */
  px = 0;
  pz = 0;
  pheading = 0;
  speed = COURIER.speed;
  edge = 0;
  dist = 0;
  dir: 1 | -1 = 1;
  rejoinX = 0;
  rejoinZ = 0;
  rejoinEdge = 0;
  rejoinDist = 0;
  /** Metres ridden, for the wheels. */
  phase = 0;
  private leg = 0;
  private routeTimer: number = COURIER.routeTimer;
  private readonly mover: RoadMover;
  private readonly field: RouteField;

  constructor(
    roads: GraphPaths<RoadEdge>,
    rng: Rng,
    los: LosTest,
    private readonly point: StashPoint,
  ) {
    this.mover = new RoadMover(roads, rng, los);
    this.field = new RouteField(roads, VEHICLE_EDGE);
    this.start();
  }

  /** Back at the first point of the loop. */
  start(): void {
    this.leg = 0;
    const [x, z] = COURIER.loop[0]!;
    const s = this.mover.roads.nearestSample(x, z, (c) => VEHICLE_EDGE(this.mover.roads.graph.edges[c.edge]!));
    if (!s) return;
    this.edge = s.edge;
    this.dist = s.dist;
    this.nextLeg();
    this.mover.chooseDirection(this, this.field);
    this.mover.place(this, 0, COURIER.lane, 0, true);
    this.px = this.x;
    this.pz = this.z;
    this.pheading = this.heading;
    this.sync();
  }

  private nextLeg(): void {
    this.leg = (this.leg + 1) % COURIER.loop.length;
    const [x, z] = COURIER.loop[this.leg]!;
    this.field.rebuild(x, z);
    this.routeTimer = COURIER.routeTimer;
  }

  private sync(): void {
    this.point.x = this.x;
    this.point.z = this.z;
  }

  /** ITEMS: an anthem. */
  still = false;

  step(dt: number): void {
    this.px = this.x;
    this.pz = this.z;
    this.pheading = this.heading;
    if (this.still) return;
    const [tx, tz] = COURIER.loop[this.leg]!;
    if (Math.hypot(this.x - tx, this.z - tz) < COURIER.arrive) {
      this.nextLeg();
      this.mover.chooseDirection(this, this.field);
    }
    // Going round in a dead end: pick the next stop instead.
    this.routeTimer -= dt;
    if (this.routeTimer <= 0) {
      this.nextLeg();
      this.mover.chooseDirection(this, this.field);
    }
    const step = COURIER.speed * dt;
    this.phase += step;
    this.mover.advance(this, step, true, this.field);
    this.mover.place(this, dt, COURIER.lane, COURIER.turn * dt, false);
    this.sync();
  }

  /** Close enough to hand a bag over. */
  near(x: number, z: number): boolean {
    return Math.hypot(this.x - x, this.z - z) < COURIER.radius;
  }
}
