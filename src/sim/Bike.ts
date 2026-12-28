import type { Streets } from '../map/streets';
import { BIKE, BIKE_MODEL, EDGE, SIM, TRAFFIC } from '../config';
import { type PhysicsWorld, RAPIER } from '../physics/PhysicsWorld';
import { rideInput, stepStunt } from './stunts';
import { type BikeInput, type BikeMotion, type BikeTuning, type Bounds2, angleDelta, createMotion, forwardSpeed, shouldReset, stepMotion } from './bikeModel';

export interface BikeSpawn {
  x: number;
  z: number;
  heading: number;
  /** Ground height at the spawn (road level by default). */
  y?: number;
}

/** Query masks: what stops the bike, and what it stands on. */
const WALLS_ONLY = (0xffff << 16) | (0xffff & ~BIKE.groundGroup);
const GROUND_ONLY = (0xffff << 16) | BIKE.groundGroup;

/** VERSUS: another rider's bike is no wall (`Versus` says what happens when two meet). */
const NOT_RIDERS = RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC;

/** What the view needs, captured once per tick so rendering can interpolate. */
export interface BikeSnapshot {
  x: number;
  /** Ground contact height (the bottom of the wheels). */
  y: number;
  z: number;
  heading: number;
  lean: number;
  steer: number;
  odometer: number;
  /** Ground height under each wheel, if known. */
  front?: number;
  rear?: number;
  /** STUNTS: height off the ground (m), the front wheel up, and turned over backwards or round (rad). */
  air?: number;
  wheelie?: number;
  flip?: number;
  spin?: number;
}

/**
 * The player's bike in the sim: the pure handling model decides where it wants to go,
 * a Rapier kinematic character controller decides where it actually can (sliding along walls).
 * The ground is not collided with: climbing the kerb mesh threw the bike about. Its height is read with a ray.
 */
export class Bike {
  readonly motion: BikeMotion = createMotion();
  readonly prev: BikeSnapshot = { x: 0, y: 0, z: 0, heading: 0, lean: 0, steer: 0, odometer: 0 };
  readonly curr: BikeSnapshot = { ...this.prev };
  readonly body: RAPIER.RigidBody;
  readonly collider: RAPIER.Collider;

  grounded = true;
  /** Speed lost to the last collision this tick (m/s), 0 if none. */
  lastImpact = 0;
  /** Speed into the closure barriers this tick, if it hit them. */
  edgeHit = 0;
  /** Seconds left of being turned by the barriers. */
  private swing = 0;
  resets = 0;
  /** Set for the tick in which a reset / teleport happened so the view can snap instead of blending. */
  teleported = false;

  /** Handling of the vehicle being ridden. */
  tuning: BikeTuning = BIKE;

  /** VERSUS: barriers nearer in than the edge of the map, while a match is on. */
  fence: Streets | null = null;
  private readonly into = { x: 0, z: 0 };

  private readonly controller: RAPIER.KinematicCharacterController;
  private vy = 0;
  private readonly footOffset = BIKE.capsuleHalfHeight + BIKE.capsuleRadius + BIKE.skin + BIKE.clearance;
  private readonly down = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  private readonly move = { x: 0, y: 0, z: 0 };
  private spawn: BikeSpawn;

  constructor(
    private readonly physics: PhysicsWorld,
    private readonly bounds: Bounds2,
    spawn: BikeSpawn,
  ) {
    this.spawn = spawn;
    const { world } = physics;
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
    this.collider = world.createCollider(RAPIER.ColliderDesc.capsule(BIKE.capsuleHalfHeight, BIKE.capsuleRadius), this.body);
    this.controller = world.createCharacterController(BIKE.skin);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.setSlideEnabled(true);
    this.placeAt(spawn);
  }

  /** Forward speed in m/s (negative in reverse). */
  get speed(): number {
    return forwardSpeed(this.motion);
  }

  /** Where the R key and out-of-world resets send the bike. */
  setSpawn(spawn: BikeSpawn): void {
    this.spawn = spawn;
  }

  reset(): void {
    this.placeAt(this.spawn);
    this.resets++;
  }

  placeAt(spawn: BikeSpawn): void {
    Object.assign(this.motion, createMotion(spawn.heading, this.tuning.boostTank));
    // A stunt button already down is not a fresh press.
    this.motion.stunt.was = true;
    this.vy = 0;
    this.grounded = true;
    this.lastImpact = 0;
    this.swing = 0;
    this.body.setTranslation({ x: spawn.x, y: (spawn.y ?? 0) + this.footOffset, z: spawn.z }, true);
    this.capture();
    Object.assign(this.prev, this.curr);
    this.teleported = true;
  }

  /** One fixed tick. Call before the physics world steps. */
  step(input: BikeInput, dt: number): void {
    Object.assign(this.prev, this.curr);
    this.teleported = false;
    const m = this.motion;

    stepStunt(m, input, dt, this.grounded, this.tuning.boostTank);
    const flying = m.stunt.air > 0;
    stepMotion(m, rideInput(m.stunt, input), dt, this.grounded && !flying, this.tuning);

    this.vy = this.grounded ? 0 : this.vy - BIKE.gravity * dt;

    this.move.x = m.vx * dt;
    this.move.y = 0;
    this.move.z = m.vz * dt;
    this.controller.computeColliderMovement(this.collider, this.move, NOT_RIDERS, WALLS_ONLY);
    let out = this.controller.computedMovement();
    const p = this.body.translation();
    const slip = this.cornerSlip(p, out, dt);
    if (slip) out = slip;
    const foot = p.y - this.footOffset;
    const ground = this.groundAt(p.x + out.x, p.z + out.z, foot);
    this.grounded = ground !== null;
    const climb = ground === null ? this.vy * dt : ground - foot;

    // Whatever horizontal velocity survived the collision is the new velocity: walls stop or deflect the bike.
    const wantX = m.vx;
    const wantZ = m.vz;
    const before = Math.hypot(wantX, wantZ);
    m.vx = slip ? wantX * BIKE.cornerSlip.keep : out.x / dt;
    m.vz = slip ? wantZ * BIKE.cornerSlip.keep : out.z / dt;
    const after = Math.hypot(m.vx, m.vz);
    if (this.grounded && !flying && climb > BIKE.kerbRise) {
      // Up a kerb: it costs a little.
      const keep = this.tuning.kerbSpeedKeep ** 3;
      m.vx *= keep;
      m.vz *= keep;
    } else if (before - after > BIKE.wallContactLoss * dt && after > BIKE.wallAlignMinSpeed && forwardSpeed(m) > 0) {
      // Glancing wall hit: swing the nose along the wall so the bike scrapes past instead of grinding to a halt.
      const d = angleDelta(Math.atan2(m.vx, -m.vz), m.heading);
      if (Math.abs(d) < BIKE.wallAlignMaxAngle) m.heading += Math.max(-BIKE.wallAlignRate * dt, Math.min(BIKE.wallAlignRate * dt, d));
    }
    const lost = before - after;
    this.edgeHit = 0;
    this.lastImpact = Math.max(0, lost);
    const nx = p.x + out.x;
    const ny = p.y + climb;
    const nz = p.z + out.z;
    this.bounce(nx, nz, wantX, wantZ, dt);
    if (shouldReset(nx, ny - this.footOffset, nz, this.bounds)) {
      this.reset();
      return;
    }
    // setTranslation (not setNextKinematicTranslation) so the collider is already there for this tick's queries.
    this.body.setTranslation({ x: nx, y: ny, z: nz }, true);
    this.capture();
  }

  /**
   * Blocked on a small corner (FB-1211-6)? If a sidestep of up to `cornerSlip.steps` would let this tick's move through,
   * return a move that eases out that way instead; otherwise null (a real wall: let it stop the bike).
   */
  private cornerSlip(p: { x: number; y: number; z: number }, out: { x: number; z: number }, dt: number): { x: number; y: number; z: number } | null {
    const S = BIKE.cornerSlip;
    const mx = this.move.x;
    const mz = this.move.z;
    const want = Math.hypot(mx, mz);
    if (want < S.minSpeed * dt || forwardSpeed(this.motion) <= 0) return null;
    const dx = mx / want;
    const dz = mz / want;
    if (out.x * dx + out.z * dz > want * S.blocked) return null;
    const compute = (x: number, z: number): { x: number; y: number; z: number } => {
      this.move.x = x;
      this.move.y = 0;
      this.move.z = z;
      this.controller.computeColliderMovement(this.collider, this.move, NOT_RIDERS, WALLS_ONLY);
      const c = this.controller.computedMovement();
      return { x: c.x, y: c.y, z: c.z };
    };
    let found: { sx: number; sz: number; d: number } | null = null;
    for (const d of S.steps) {
      for (const sign of [1, -1]) {
        const sx = -dz * sign;
        const sz = dx * sign;
        const lat = compute(sx * d, sz * d);
        if (Math.hypot(lat.x, lat.z) < d * S.stepped) continue;
        // The collider itself, not the body: a kinematic body's collider only follows it when the world steps.
        this.collider.setTranslation({ x: p.x + lat.x, y: p.y, z: p.z + lat.z });
        // Look further than one tick: a long wall taken at an angle would let one tick's move through any sidestep.
        const ahead = compute(dx * S.look, dz * S.look);
        this.collider.setTranslation(p);
        if (ahead.x * dx + ahead.z * dz >= S.look * S.clear) {
          found = { sx, sz, d };
          break;
        }
      }
      if (found) break;
    }
    if (!found) {
      this.move.x = mx;
      this.move.z = mz;
      return null;
    }
    const side = Math.min(found.d, S.rate * dt);
    return compute(found.sx * side + mx * S.carry, found.sz * side + mz * S.carry);
  }

  /** The barriers at the edge of the map give, and push back: a bump and a step away, not a dead stop. */
  private bounce(x: number, z: number, wantX: number, wantZ: number, dt: number): void {
    const m = this.motion;
    const b = this.bounds;
    const near = BIKE.capsuleRadius + EDGE.touch;
    const back = (v: number): number => Math.min(EDGE.reboundMax, v * EDGE.rebound);
    const into = (gap: number, want: number, kept: number): boolean => gap < near && want > EDGE.minHit && kept < want * 0.5;
    let nx = 0;
    let nz = 0;
    if (into(x - b.minX, -wantX, -m.vx)) nx = 1;
    else if (into(b.maxX - x, wantX, m.vx)) nx = -1;
    if (into(z - b.minZ, -wantZ, -m.vz)) nz = 1;
    else if (into(b.maxZ - z, wantZ, m.vz)) nz = -1;
    if (nx !== 0) m.vx = nx * back(Math.abs(wantX));
    if (nz !== 0) m.vz = nz * back(Math.abs(wantZ));
    if (nx === 0 && nz === 0 && this.fence && this.fence.depth(x, z) < near + EDGE.bend) {
      const n = this.into;
      this.fence.inward(x, z, n);
      const want = -(wantX * n.x + wantZ * n.z);
      const kept = -(m.vx * n.x + m.vz * n.z);
      if (want > EDGE.minHit && kept < want * 0.5) {
        const add = back(want) + kept;
        m.vx += n.x * add;
        m.vz += n.z * add;
        this.edgeHit = want;
        this.swing = Math.abs(m.vx * n.z - m.vz * n.x) > EDGE.swing.min ? EDGE.swing.time : 0;
        return;
      }
    }
    if (nx !== 0 || nz !== 0) {
      this.edgeHit = Math.max(nx !== 0 ? Math.abs(wantX) : 0, nz !== 0 ? Math.abs(wantZ) : 0);
      // Taken at a slant, they turn the bike back into the map; square on, it just rolls back.
      const along = nx !== 0 ? Math.abs(m.vz) : Math.abs(m.vx);
      this.swing = along > EDGE.swing.min && !(nx !== 0 && nz !== 0) ? EDGE.swing.time : 0;
    } else if (this.swing > 0) {
      this.swing -= dt;
      const d = angleDelta(Math.atan2(m.vx, -m.vz), m.heading);
      if (Math.abs(d) < Math.PI / 2) m.heading += Math.max(-EDGE.swing.rate * dt, Math.min(EDGE.swing.rate * dt, d));
    }
  }

  /** Something solid that is not in the physics world is in the way: be moved out of it (walls permitting), and stop pushing at it. */
  shove(c: { nx: number; nz: number; depth: number }): void {
    const m = this.motion;
    const into = m.vx * c.nx + m.vz * c.nz;
    if (into < 0) {
      m.vx -= c.nx * into;
      m.vz -= c.nz * into;
    }
    const d = Math.min(c.depth, TRAFFIC.pushMax / SIM.hz);
    this.move.x = c.nx * d;
    this.move.y = 0;
    this.move.z = c.nz * d;
    this.controller.computeColliderMovement(this.collider, this.move, NOT_RIDERS, WALLS_ONLY);
    const out = this.controller.computedMovement();
    const p = this.body.translation();
    this.body.setTranslation({ x: p.x + out.x, y: p.y, z: p.z + out.z }, true);
    this.capture();
  }

  /** Height of the ground at a point, or null if there is none within a step of `foot`. */
  groundAt(x: number, z: number, foot: number): number | null {
    const o = this.down.origin;
    o.x = x;
    o.y = foot + BIKE.stepHeight * 2;
    o.z = z;
    const hit = this.physics.world.castRay(this.down, BIKE.stepHeight * 3, true, NOT_RIDERS, GROUND_ONLY, this.collider);
    return hit ? o.y - hit.timeOfImpact : null;
  }

  /** Blend the last two ticks for rendering. */
  sample(alpha: number, out: BikeSnapshot): BikeSnapshot {
    const a = this.prev;
    const b = this.curr;
    out.x = a.x + (b.x - a.x) * alpha;
    out.y = a.y + (b.y - a.y) * alpha;
    out.z = a.z + (b.z - a.z) * alpha;
    out.heading = a.heading + (b.heading - a.heading) * alpha;
    out.lean = a.lean + (b.lean - a.lean) * alpha;
    out.steer = a.steer + (b.steer - a.steer) * alpha;
    out.odometer = a.odometer + (b.odometer - a.odometer) * alpha;
    out.front = b.front;
    out.rear = b.rear;
    // The short way round: a finished turn is upright again, not wound back.
    const round = (p = 0, q = 0): number => p + angleDelta(q, p) * alpha;
    out.air = (a.air ?? 0) + ((b.air ?? 0) - (a.air ?? 0)) * alpha;
    out.wheelie = round(a.wheelie, b.wheelie);
    out.flip = round(a.flip, b.flip);
    out.spin = round(a.spin, b.spin);
    return out;
  }

  private capture(): void {
    const p = this.body.translation();
    const c = this.curr;
    c.x = p.x;
    c.y = p.y - this.footOffset;
    c.z = p.z;
    c.heading = this.motion.heading;
    c.lean = this.motion.lean;
    c.steer = this.motion.steer;
    c.odometer = this.motion.odometer;
    const { stunt } = this.motion;
    c.air = stunt.air;
    c.wheelie = stunt.pitch;
    c.flip = stunt.axis === 'flip' ? stunt.turned * stunt.dir : 0;
    c.spin = stunt.axis === 'spin' ? stunt.turned * stunt.dir : 0;
    const half = BIKE_MODEL.wheelbase / 2;
    const fx = Math.sin(c.heading) * half;
    const fz = -Math.cos(c.heading) * half;
    c.front = this.groundAt(c.x + fx, c.z + fz, c.y) ?? c.y;
    c.rear = this.groundAt(c.x - fx, c.z - fz, c.y) ?? c.y;
  }

  dispose(): void {
    this.physics.world.removeCharacterController(this.controller);
    this.physics.world.removeRigidBody(this.body);
  }
}
