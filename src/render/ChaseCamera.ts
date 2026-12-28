import type * as THREE from 'three';
import { BIKE, CHASE_CAM, EDGE, PHONE_PICTURE, SOLIDS } from '../config';
import type { Input } from '../core/Input';
import { type PhysicsWorld, RAPIER } from '../physics/PhysicsWorld';
import { angleDelta } from '../sim/bikeModel';
import { PAD } from '../sim/controls';
import { Jolt } from './jolt';

/** Frame-rate independent smoothing factor. */
const ease = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** Collision groups that hold the lens: all but street furniture and the edge of the map. */
const WHAT = (0xffff << 16) | (0xffff & ~SOLIDS.group & ~EDGE.group);

export interface ChaseTarget {
  x: number;
  y: number;
  z: number;
  heading: number;
  steer: number;
  /** World-space horizontal velocity. */
  vx: number;
  vz: number;
  speed: number;
}

/**
 * Third-person chase camera: sits behind and above the bike, swings in behind it with a lag,
 * leads into turns, looks ahead along the velocity, and is kept in front of any building that is in
 * the way. Mouse / right stick orbit it; it eases back when left alone.
 * View only, so it runs on frame time.
 */
export class ChaseCamera {
  /** Compass yaw the camera is looking along (before manual offset). */
  yaw = 0;
  lookingBack = false;
  /** Player setting: multiplier on manual look speed. */
  sensitivity = 1;
  /** True while a wall is holding the camera closer than it wants to be. */
  blocked = false;
  /** Step 192: blows to the bike. */
  readonly jolt = new Jolt();

  /** Nearer than usual (below 1) or further off, for a picture of something in particular (framed alike on every screen). */
  near = 1;
  /** FB-1226-8: where the lens belongs on this shape of screen, between `CHASE_CAM` and its `wide`. */
  private readonly frame = { wide: 0, distance: 0, speedDistance: 0, elevation: 0, speedElevation: 0, targetHeight: 0, fovDeg: 0, speedFovDeg: 0 };
  /** How far it has drawn back for the speed there is, on a wide screen: 0 to 1.3, a little behind the speed itself. */
  private rush = 0;

  private yawOffset = 0;
  private elevOffset = 0;
  private idle = 0;
  /** Current orbit distance after wall avoidance. */
  distance: number = CHASE_CAM.distance;
  /** How far it is ducked under something, 0 to 1. */
  private duck = 0;
  private aheadX = 0;
  private aheadZ = 0;
  private fov: number = CHASE_CAM.fovDeg;
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  private readonly ball = new RAPIER.Ball(CHASE_CAM.ball);
  private readonly turned = { x: 0, y: 0, z: 0, w: 1 };

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly input: Input,
    private readonly physics: PhysicsWorld,
    private readonly ignore: RAPIER.RigidBody,
  ) {}

  private framed(): ChaseCamera['frame'] {
    const C = CHASE_CAM;
    const W = C.wide;
    const k = this.near === 1 ? clamp((this.camera.aspect - W.from) / (W.full - W.from), 0, 1) : 0;
    const f = this.frame;
    f.wide = k;
    f.distance = C.distance + (W.distance - C.distance) * k;
    f.speedDistance = C.speedDistance + (W.speedDistance - C.speedDistance) * k;
    f.elevation = C.elevation + (W.elevation - C.elevation) * k;
    f.targetHeight = C.targetHeight + (W.targetHeight - C.targetHeight) * k;
    f.speedElevation = W.speedElevation * k;
    f.fovDeg = C.fovDeg + (W.fovDeg - C.fovDeg) * k;
    f.speedFovDeg = C.speedFovDeg + (W.speedFovDeg - C.speedFovDeg) * k;
    return f;
  }

  /** D-058: closed in this much (degrees) by a blow, and opening again. */
  private closed = 0;
  /** A blow given or taken: shaken (`BLOW.shock`), and in on it at once. */
  blow(shock: number, kick: number): void {
    this.jolt.shock(shock);
    this.closed = Math.max(this.closed, kick);
  }

  /** Jump straight behind the target (spawn, reset, leaving the fly cam). */
  snap(t: ChaseTarget): void {
    this.yaw = t.heading;
    this.yawOffset = 0;
    this.elevOffset = 0;
    this.distance = this.framed().distance;
    this.aheadX = 0;
    this.aheadZ = 0;
    this.update(t, 0);
  }

  /** How far it is clear along (dx, dy, dz) from (x, y, z): one thin ray. */
  private clear(x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number): number {
    const { ray } = this;
    ray.origin.x = x;
    ray.origin.y = y;
    ray.origin.z = z;
    ray.dir.x = dx;
    ray.dir.y = dy;
    ray.dir.z = dz;
    const hit = this.physics.world.castRay(ray, far, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, WHAT, undefined, this.ignore);
    return hit ? hit.timeOfImpact : far;
  }

  /** How far out the lens may be along (dx, dy, dz) from (x, y, z), `wanted` at the most: a ball's way, and a thin ray's where the ball has no room to start. */
  private room(x: number, y: number, z: number, dx: number, dy: number, dz: number, wanted: number): number {
    const C = CHASE_CAM;
    const far = wanted + C.ball + C.collisionMargin;
    const thin = this.clear(x, y, z, dx, dy, dz, far);
    const wide = this.physics.world.castShape(this.ray.origin, this.turned, this.ray.dir, this.ball, 0, far, false, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS | RAPIER.QueryFilterFlags.EXCLUDE_KINEMATIC, WHAT, undefined, this.ignore);
    const free = Math.min(thin - C.ball - C.collisionMargin, wide ? wide.time_of_impact - C.collisionMargin : wanted, wanted);
    return Math.max(C.minDistance, free);
  }

  /** How much of the usual distance there is for the lens, looking along `yaw` at (x, z): 0 to 1. */
  space(x: number, y: number, z: number, yaw: number): number {
    const F = this.framed();
    const wanted = F.distance * this.near;
    return this.room(x, y + F.targetHeight, z, -Math.sin(yaw) * Math.cos(F.elevation), Math.sin(F.elevation), Math.cos(yaw) * Math.cos(F.elevation), wanted) / wanted;
  }

  update(t: ChaseTarget, dt: number): void {
    const C = CHASE_CAM;
    const F = this.framed();
    const speedFrac = clamp(Math.abs(t.speed) / BIKE.maxSpeed, 0, 1.3);
    this.rush += (speedFrac - this.rush) * (dt === 0 ? 1 : ease(speedFrac > this.rush ? C.wide.out : C.wide.back, dt));
    const rush = speedFrac + (this.rush - speedFrac) * F.wide;

    // --- manual look, with return-to-default
    const mouse = this.input.consumeMouseDelta();
    const stick = this.input.getLook();
    const dYaw = (mouse.dx * C.mouseSensitivity + stick.x * C.stickLookSpeed * dt) * this.sensitivity;
    const dElev = (mouse.dy * C.mouseSensitivity - stick.y * C.stickLookSpeed * dt) * this.sensitivity;
    if (dYaw !== 0 || dElev !== 0) {
      this.idle = 0;
      this.yawOffset = angleDelta(this.yawOffset + dYaw, 0);
      this.elevOffset = clamp(this.elevOffset + dElev, C.minElevation - F.elevation, C.maxElevation - F.elevation);
    } else {
      this.idle += dt;
      if (this.idle > C.returnDelay) {
        const k = ease(C.returnRate, dt);
        this.yawOffset -= this.yawOffset * k;
        this.elevOffset -= this.elevOffset * k;
      }
    }
    this.lookingBack = this.input.isDown('KeyC') || this.input.padButton(PAD.r3) > 0.5 || this.input.padButton(PAD.y) > 0.5;

    // --- swing in behind the bike, leading into the turn
    const lead = t.steer * C.steerLead * Math.min(speedFrac, 1);
    this.yaw += angleDelta(t.heading + lead, this.yaw) * ease(C.yawFollowRate, dt);
    const high = clamp(F.elevation + F.speedElevation * Math.min(rush, 1) + this.elevOffset, C.minElevation, C.maxElevation);
    const wanted = (F.distance + F.speedDistance * Math.min(rush, 1)) * this.near;
    const away = this.yawOffset + (this.lookingBack ? Math.PI : 0);
    // Something overhead in the way, or about to be, that is not there lower down: it ducks.
    const back = this.yaw + away;
    const free = (e: number): number => this.clear(t.x, t.y + F.targetHeight, t.z, -Math.sin(back) * Math.cos(e), Math.sin(e), Math.cos(back) * Math.cos(e), wanted);
    if (high > C.duck.to) {
      const low = free(C.duck.to);
      const under = low > Math.min(free(high), free(high + C.duck.ahead)) + 0.6;
      this.duck += ((under ? 1 : 0) - this.duck) * (dt === 0 ? 1 : ease(under ? C.duck.down : C.duck.up, dt));
    } else this.duck = 0;
    const elev = high > C.duck.to ? high + (C.duck.to - high) * this.duck : high;
    // A corner coming between the bike and the lens is felt on that side first, and swung clear of.
    // (As far off however near the lens is: with shorter feelers it was at the corner before it had swung.)
    const reach = Math.max(wanted, (C.distance + C.speedDistance * Math.min(speedFrac, 1)) * this.near);
    let near = 1;
    let push = 0;
    for (const [a, much] of C.feelers) for (const side of [-1, 1]) {
      const y = this.yaw + away + side * a;
      const free = this.clear(t.x, t.y + F.targetHeight, t.z, -Math.sin(y) * Math.cos(elev), Math.sin(elev), Math.cos(y) * Math.cos(elev), reach);
      push -= side * (1 - free / reach) * much;
      near = Math.min(near, free / wanted + a * C.feel);
    }
    // (Only ever towards where the bike is heading: along a wall the view stays straight.)
    const left = angleDelta(t.heading + lead, this.yaw);
    if (push * left > 0) this.yaw += Math.sign(left) * Math.min(Math.abs(left), Math.min(1, Math.abs(push)) * C.swing * dt);
    const yaw = this.yaw + away;

    // --- orbit position
    const tx = t.x;
    const ty = t.y + F.targetHeight;
    const tz = t.z;
    // Unit vector from the target back to the camera.
    const dx = -Math.sin(yaw) * Math.cos(elev);
    const dy = Math.sin(elev);
    const dz = Math.cos(yaw) * Math.cos(elev);

    // --- pull in when a wall is in the way
    const allowed = this.room(tx, ty, tz, dx, dy, dz, wanted);
    this.blocked = allowed < wanted - 0.01;
    // Never past the wall, whatever the frame; and in for a corner on its way, before it is there. Out gradually.
    const soon = Math.min(allowed, wanted * near);
    if (dt === 0) this.distance = allowed;
    else this.distance = Math.min(allowed, this.distance + (soon - this.distance) * ease(soon < this.distance ? C.pullInRate : C.pullOutRate, dt));

    this.camera.position.set(tx + dx * this.distance, Math.max(ty + dy * this.distance, t.y + 0.3), tz + dz * this.distance);

    // --- look ahead along the velocity (not while the player is steering the camera elsewhere)
    const manual = clamp(1 - Math.abs(this.yawOffset) / 0.7, 0, 1) * (this.lookingBack ? 0 : 1);
    const ahead = (C.lookAhead * manual) / BIKE.maxSpeed;
    const k = dt === 0 ? 1 : ease(C.lookAheadRate, dt);
    this.aheadX += (t.vx * ahead - this.aheadX) * k;
    this.aheadZ += (t.vz * ahead - this.aheadZ) * k;
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(tx + this.aheadX, ty, tz + this.aheadZ);
    this.jolt.update(dt);
    this.camera.rotateY(this.jolt.yaw);
    this.camera.rotateX(this.jolt.pitch);
    this.camera.rotateZ(this.jolt.roll);
    this.camera.position.y -= this.jolt.drop;

    // --- a little extra field of view at speed
    const fovTarget = F.fovDeg + PHONE_PICTURE.fov * Math.max(0, 1 - this.camera.aspect) + F.speedFovDeg * rush;
    this.fov = dt === 0 ? fovTarget : this.fov + (fovTarget - this.fov) * ease(C.fovRate, dt);
    this.closed *= Math.exp(-C.shock.open * dt);
    const seen = this.fov - this.closed;
    if (Math.abs(this.camera.fov - seen) > 0.01) {
      this.camera.fov = seen;
      this.camera.updateProjectionMatrix();
    }
  }
}
