import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BIKE_MODEL, PED_MODEL, RIDER_MODEL, type VehicleId, RIDER_STOP, STUNTS } from '../config';
import type { BikeSnapshot } from '../sim/Bike';
import { onePhone, phoneGlow } from './phone';
import { BODY, TORSOS, bagGeometry, foreArmGeometry, headGeometry, hoodGeometry, shinGeometry, thighGeometry, upperArmGeometry } from './bodyKit';
import { RIDES, type Ride, lampAt } from './rides';
import { applyLook } from './look';
import { Stand, plantLeg } from './stand';
import { tumble } from './tumble';

const R = RIDER_MODEL;
const N = R.sides;

/**
 * Two-bone reach: where the middle joint goes so a limb of lengths l1 + l2 runs from `a` to `t`, bending towards `pole`.
 */
export function solveJoint(a: THREE.Vector3, t: THREE.Vector3, l1: number, l2: number, pole: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const dir = new THREE.Vector3().subVectors(t, a);
  const d = Math.min(Math.max(dir.length(), 1e-4), (l1 + l2) * 0.999);
  dir.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const lift = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, along).addScaledVector(side, lift);
}

/** Matrix for a part that hangs down -y from its joint: put it at `from`, aimed at `to`, its front kept towards -z. */
function boneMatrix(from: THREE.Vector3, to: THREE.Vector3, out: THREE.Matrix4): THREE.Matrix4 {
  const y = new THREE.Vector3().subVectors(from, to).normalize();
  const back = Math.abs(y.z) > 0.9 ? new THREE.Vector3(0, y.z > 0 ? -1 : 1, 0) : new THREE.Vector3(0, 0, 1);
  const x = new THREE.Vector3().crossVectors(y, back).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return out.makeBasis(x, y, z).setPosition(from);
}

/** World places of the rider's joints, right hand side second. */
export interface RiderJoints {
  hips: THREE.Matrix4;
  chest: THREE.Matrix4;
  head: THREE.Matrix4;
  thighs: THREE.Matrix4[];
  shins: THREE.Matrix4[];
  uppers: THREE.Matrix4[];
  fores: THREE.Matrix4[];
  /** The hand that is off the bar for a phone: -1 left, 1 right, 0 neither. */
  grab: number;
}

/**
 * The player: a hooded rider on whatever they can afford, roughly 1,500 triangles together.
 * Model space: origin on the ground between the wheels, nose towards -z, +x to the rider's right.
 * The torso is fixed to the bike; arms reach for the bars and legs for the pedals or pegs.
 */
export class BikeView {
  readonly root = new THREE.Group();
  /** Triangles in the rider and in the vehicle (tests and the debug overlay). */
  riderTriangles = 0;
  mopedTriangles = 0;
  vehicle: VehicleId | null = null;

  private ride: Ride = RIDES.ebike;
  private readonly tilt = new THREE.Group();
  private readonly machine = new THREE.Group();
  private readonly fork = new THREE.Group();
  private frontWheel: THREE.Object3D | null = null;
  private rearWheel: THREE.Object3D | null = null;
  private crank: THREE.Object3D | null = null;
  /** Finer rides than the ones built here, if there are (src/slice/rides.ts). */
  fineRides: {
    parts: (id: VehicleId) => { frame: THREE.Group; fork: THREE.Group; wheels: [THREE.Group, THREE.Group]; crank?: THREE.Group; crankAt?: readonly [number, number, number] };
    tint: (color: number) => void;
    brake: (id: VehicleId, on: boolean) => void;
  } | null = null;
  private readonly upperBody = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arms: { side: -1 | 1; upper: THREE.Mesh; fore: THREE.Mesh }[] = [];
  private readonly legs: { side: -1 | 1; thigh: THREE.Mesh; shin: THREE.Mesh }[] = [];
  private readonly bikeMat: THREE.MeshLambertMaterial;
  private readonly riderMat: THREE.MeshLambertMaterial;
  private readonly shoulder = new THREE.Vector3();
  private readonly elbow = new THREE.Vector3();
  private readonly grip = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  /** A finer rider than the one built here, if there is one: told where the joints are after every update. */
  fine: { pose: (joints: RiderJoints) => void; tint: (color: number) => void; outfit: (color: number | null) => void } | null = null;
  private readonly hips = new THREE.Matrix4();
  /** Step 215: a foot down at a stop. */
  private readonly stand = new Stand();
  private went: number | null = null;
  private readonly footTo = new THREE.Vector3();
  private readonly sole = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private readonly tmp = new THREE.Matrix4();
  private frontY: number | null = null;
  private rearY = 0;
  private steadyY = 0;
  /** The snatch (FB-1211-1): seconds since it began (-1: none), which arm, where the phone was, and the phone in the hand. */
  private grabT = -1;
  private grabSide: -1 | 1 = 1;
  private readonly grabAt = new THREE.Vector3();
  private readonly reachTo = new THREE.Vector3();
  private readonly pocket = new THREE.Vector3();
  private readonly loot: THREE.Mesh;
  private readonly lootMat: THREE.MeshBasicMaterial;

  constructor(vehicle: VehicleId = 'ebike') {
    this.bikeMat = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true });
    this.riderMat = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, matte: true });
    const { riderMat } = this;
    const tris = (g: THREE.BufferGeometry): number => g.attributes.position!.count / 3;

    this.root.name = 'bike';
    this.root.rotation.order = 'YXZ';
    this.root.add(this.tilt);
    this.tilt.add(this.machine);

    const thighGeo = thighGeometry(N, 'fig_riderleg');
    const shinGeo = shinGeometry(N, 'fig_riderleg');
    for (const side of [-1, 1] as const) {
      const thigh = new THREE.Mesh(thighGeo, riderMat);
      const shin = new THREE.Mesh(shinGeo, riderMat);
      thigh.matrixAutoUpdate = shin.matrixAutoUpdate = false;
      this.tilt.add(thigh, shin);
      this.legs.push({ side, thigh, shin });
    }

    const torsoGeo = mergeGeometries([TORSOS.jacket(N, 'fig_rider'), bagGeometry('fig_pack')]);
    this.upperBody.add(new THREE.Mesh(torsoGeo, riderMat));
    const headGeo = mergeGeometries([headGeometry(N, 'fig_face_rider'), hoodGeometry('fig_hood')]);
    this.head.position.set(0, BODY.head, 0);
    this.head.add(new THREE.Mesh(headGeo, riderMat));
    this.upperBody.add(this.head);
    this.tilt.add(this.upperBody);

    const upperGeo = upperArmGeometry(N, 'fig_riderarm');
    const foreGeo = foreArmGeometry(N, 'fig_riderarm');
    for (const side of [-1, 1] as const) {
      const upper = new THREE.Mesh(upperGeo, riderMat);
      const fore = new THREE.Mesh(foreGeo, riderMat);
      upper.matrixAutoUpdate = fore.matrixAutoUpdate = false;
      this.tilt.add(upper, fore);
      this.arms.push({ side, upper, fore });
    }
    this.riderTriangles = 2 * (tris(thighGeo) + tris(shinGeo)) + tris(torsoGeo) + tris(headGeo) + 2 * (tris(upperGeo) + tris(foreGeo));
    // The phone in the fist while it is being pulled in: a lit slab, like the one in the victim's hand.
    this.lootMat = phoneGlow(PED_MODEL.tierColors.standard);
    this.loot = onePhone(this.lootMat);
    this.loot.visible = false;
    this.tilt.add(this.loot);
    this.setVehicle(vehicle);
  }

  /** A phone has just been taken from someone at (x, z): reach for it with the near arm. */
  grab(x: number, z: number, color: number): void {
    this.root.updateMatrixWorld(true);
    this.grabAt.set(x, this.root.position.y + R.grab.at, z);
    this.tilt.worldToLocal(this.reachTo.copy(this.grabAt));
    this.grabSide = this.reachTo.x >= 0 ? 1 : -1;
    this.lootMat.color.set(color);
    this.grabT = 0;
  }

  /**
   * Where the grabbing hand is at `t` seconds into the snatch, in the rider's frame; null once it is back on the bar.
   * `bar` is where the grip is.
   */
  private grabHand(t: number, bar: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 | null {
    const g = R.grab;
    const ease = (u: number): number => u * u * (3 - 2 * u);
    this.pocket.set(this.grabSide * g.pocket[0], g.pocket[1], g.pocket[2]);
    if (t < g.reach) return out.copy(bar).lerp(this.reachTo, ease(t / g.reach));
    t -= g.reach;
    if (t < g.close) return out.copy(this.reachTo);
    t -= g.close;
    if (t < g.pull) return out.copy(this.reachTo).lerp(this.pocket, ease(t / g.pull));
    t -= g.pull;
    if (t < g.back) return out.copy(this.pocket).lerp(bar, ease(t / g.back));
    return null;
  }

  /** D-058: knocked off by another rider, `far` m the way of (x, z), `high` m up, `round` times over. */
  thrown(x: number, z: number, far: number, high: number, round: number): void {
    Object.assign(this.fall, { t: 0, x, z, far, high, round });
    this.grabT = -1;
  }
  private readonly fall = { t: -1, x: 0, z: 0, far: 0, high: 0, round: 0 };
  private readonly axis = new THREE.Vector3();
  private readonly lying = new THREE.Quaternion();
  private readonly riding = new THREE.Quaternion();
  private readonly spot = new THREE.Vector3();

  /** Swap what is being ridden. */
  setVehicle(id: VehicleId, again = false): void {
    if (id === this.vehicle && !again) return;
    this.vehicle = id;
    const ride = (this.ride = RIDES[id]);
    const tris = (g: THREE.BufferGeometry): number => g.attributes.position!.count / 3;
    for (const g of [this.machine, this.fork])
      for (const c of [...g.children]) {
        g.remove(c);
        if (c instanceof THREE.Mesh) (c.geometry as THREE.BufferGeometry).dispose();
      }
    this.crank = null;
    this.upperBody.position.set(0, ride.hip.y, ride.hip.z);
    if (this.fineRides) {
      const p = this.fineRides.parts(id);
      this.machine.add(p.frame);
      p.wheels[1].position.set(0, ride.wheelRadius, ride.rearZ);
      this.machine.add(p.wheels[1]);
      this.rearWheel = p.wheels[1];
      this.fork.position.set(0, 0, ride.forkZ);
      this.fork.add(p.fork);
      p.wheels[0].position.set(0, ride.wheelRadius, ride.axleZ);
      this.fork.add(p.wheels[0]);
      this.frontWheel = p.wheels[0];
      this.machine.add(this.fork);
      if (p.crank && p.crankAt) {
        p.crank.position.set(...p.crankAt);
        this.machine.add(p.crank);
        this.crank = p.crank;
      }
      this.mopedTriangles = 0;
      return;
    }
    const wheelGeo = ride.wheel();
    const frameGeo = ride.frame();
    const forkGeo = ride.fork();
    const wheel = (parent: THREE.Object3D, z: number): THREE.Mesh => {
      const m = new THREE.Mesh(wheelGeo, this.bikeMat);
      m.position.set(0, ride.wheelRadius, z);
      parent.add(m);
      return m;
    };
    this.machine.add(new THREE.Mesh(frameGeo, this.bikeMat));
    this.rearWheel = wheel(this.machine, ride.rearZ);
    this.fork.position.set(0, 0, ride.forkZ);
    this.fork.add(new THREE.Mesh(forkGeo, this.bikeMat));
    this.frontWheel = wheel(this.fork, ride.axleZ);
    this.machine.add(this.fork);
    this.mopedTriangles = tris(frameGeo) + tris(forkGeo) + tris(wheelGeo) * 2;
    this.upperBody.position.set(0, ride.hip.y, ride.hip.z);
  }

  private readonly lampPoint = new THREE.Vector3();

  /** Where the lamps of what they ride are now (GFX-MAP, step 66). */
  lamps(s: BikeSnapshot, tail: { x: number; y: number; z: number }, head: { x: number; y: number; z: number }): void {
    if (s.air || s.wheelie || s.flip || s.spin) {
      // STUNTS: wherever the machine has got to.
      this.root.updateMatrixWorld(true);
      const { tail: t, head: h } = this.ride.lamps;
      Object.assign(tail, this.tilt.localToWorld(this.lampPoint.set(0, t[0], t[1])));
      Object.assign(head, this.tilt.localToWorld(this.lampPoint.set(0, h[0], h[1])));
      return;
    }
    lampAt(tail, s.x, this.y, s.z, s.heading, s.lean, this.ride.lamps.tail);
    lampAt(head, s.x, this.y, s.z, s.heading, s.lean, this.ride.lamps.head);
  }

  /** Size of the glow round them, to a car's. */
  get lampGlow(): number {
    return this.ride.lamps.glow;
  }

  /** Whether the brakes are on: the tail lamp. */
  setBrake(on: boolean): void {
    if (this.vehicle) this.fineRides?.brake(this.vehicle, on);
  }

  /** Tint of everything (a paint-marked rider is red). */
  setTint(bike: number, rider: number): void {
    this.bikeMat.color.set(bike);
    this.riderMat.color.set(rider);
    this.riderMat.visible = this.fine === null;
    this.fine?.tint(rider);
    this.fineRides?.tint(bike);
  }

  /** The colour worn over the balaclava (null: the plain hood). Only the top half; the mask, legs and skin stay as they are. */
  setOutfit(colour: number | null): void {
    this.fine?.outfit(colour);
  }

  /** `s` is the interpolated sim state. `snap` skips smoothing after a teleport. */
  update(s: BikeSnapshot, frameDt: number, snap: boolean): void {
    // Each wheel takes the kerb in its turn, quickly but not instantly.
    const front = s.front ?? s.y;
    const rear = s.rear ?? s.y;
    if (this.frontY === null || snap) {
      this.frontY = front;
      this.rearY = rear;
      this.steadyY = s.y;
    } else {
      const k = 1 - Math.exp(-BIKE_MODEL.heightFollowRate * frameDt);
      this.frontY += (front - this.frontY) * k;
      this.rearY += (rear - this.rearY) * k;
      this.steadyY += (s.y - this.steadyY) * (1 - Math.exp(-BIKE_MODEL.cameraFollowRate * frameDt));
    }
    this.root.position.set(s.x, this.y + (s.air ?? 0), s.z);
    const kerb = Math.atan2(this.frontY - this.rearY, BIKE_MODEL.wheelbase);
    // STUNTS: up about the back wheel, over about its middle, round about where it is.
    const up = s.wheelie ?? 0;
    const over = s.flip ?? 0;
    const half = BIKE_MODEL.wheelbase / 2;
    const middle = STUNTS.look.middle;
    this.tilt.rotation.x = kerb + up + over;
    this.tilt.position.set(0, half * Math.sin(up) + middle * (1 - Math.cos(over)), half * (1 - Math.cos(up)) - middle * Math.sin(over));
    // Compass heading is clockwise; Three's Y rotation is counter-clockwise.
    this.root.rotation.y = -s.heading - (s.spin ?? 0);
    const gone = this.went === null || snap ? 0 : Math.abs(s.odometer - this.went);
    this.went = s.odometer;
    const t = frameDt > 0 ? this.stand.step(frameDt, gone / frameDt) : this.stand.down;
    const down = t * t * (3 - 2 * t);
    const seat = plantLeg(this.ride.hip.y, down);
    const hipZ = this.ride.hip.z - seat.forward;
    const bank = RIDER_STOP.bank * down;
    // Roll about the nose axis (-Z): leaning right drops +X.
    this.tilt.rotation.z = -s.lean + bank;
    if (snap) this.fall.t = -1;
    else if (this.fall.t >= 0) this.fall.t += frameDt;
    const off = this.fall.t >= 0 ? tumble(this.fall.t, seat.hip, this.fall.round, this.fall.high) : null;
    if (!off) this.fall.t = -1;
    const bar = -s.steer * BIKE_MODEL.barSteer;
    this.fork.rotation.y = bar;
    // Moving forward (-Z) rolls the top of the wheel forward: negative rotation about +X.
    const { ride } = this;
    const roll = -s.odometer / ride.wheelRadius;
    if (this.frontWheel) this.frontWheel.rotation.x = roll;
    if (this.rearWheel) this.rearWheel.rotation.x = roll;
    // The cranks go round with the feet (the left one leads; see the legs below).
    const gear = ride.pedal?.gear ?? 0;
    if (this.crank) this.crank.rotation.x = -s.odometer * gear;
    for (const l of this.legs) {
      const turn = -s.odometer * gear + (l.side > 0 ? Math.PI : 0);
      this.shoulder.set(l.side * BODY.hipHalf, seat.hip, hipZ);
      if (ride.pedal) this.grip.set(l.side * ride.foot.x, ride.pedal.y + Math.sin(turn) * ride.pedal.r + 0.05, ride.pedal.z - Math.cos(turn) * ride.pedal.r + 0.05);
      else this.grip.set(l.side * ride.foot.x, ride.foot.y, ride.foot.z);
      if (l.side < 0 && down > 0) {
        // Over to the ground beside it, lifted on the way.
        const x = -BODY.hipHalf - Math.sin(seat.out / down) * RIDER_STOP.hip;
        this.footTo.set(x, -x * Math.sin(bank) + 0.02 + Math.sin(down * Math.PI) * 0.08 - this.tilt.rotation.x * hipZ, hipZ);
        this.grip.lerp(this.footTo, down);
      }
      if (off) this.grip.lerp(this.footTo.set(l.side * 0.27, seat.hip - (l.side < 0 ? 0.74 : 0.6), hipZ + (l.side < 0 ? 0.12 : 0.38)), off.loose);
      this.sole[l.side < 0 ? 0 : 1].copy(this.grip);
      this.pole.set(l.side * 0.35, 0.5, -1);
      solveJoint(this.shoulder, this.grip, BODY.thigh, BODY.shin, this.pole, this.elbow);
      boneMatrix(this.shoulder, this.elbow, l.thigh.matrix);
      boneMatrix(this.elbow, this.grip, l.shin.matrix);
      l.thigh.matrixWorldNeedsUpdate = l.shin.matrixWorldNeedsUpdate = true;
    }

    // The rider leans into the turn a touch more than the bike, and looks where they are going.
    // The snatch: the body turns and leans towards the phone, then comes back.
    let grabbing = false;
    let lean = 0;
    if (this.grabT >= 0) {
      this.grabT += frameDt;
      const g = R.grab;
      const total = g.reach + g.close + g.pull + g.back;
      if (this.grabT >= total) this.grabT = -1;
      else {
        grabbing = true;
        lean = Math.sin((this.grabT / total) * Math.PI) * g.lean * this.grabSide;
      }
    }
    this.upperBody.position.set(0, seat.hip, hipZ);
    const stoop = ride.lean * (1 - (1 - RIDER_STOP.sit) * down) * (1 - 0.9 * (off?.loose ?? 0));
    this.upperBody.rotation.set(-stoop, bar * R.twist - lean * 0.6, -s.lean * R.bodyLean - lean, 'YXZ');
    this.head.rotation.set(stoop * R.lookUp, bar * R.look - lean * 1.5, s.lean * R.headUpright, 'YXZ');
    this.upperBody.updateMatrix();
    this.loot.visible = false;
    for (const a of this.arms) {
      this.shoulder.set(a.side * (this.fine ? 0.17 : BODY.shoulderHalf), BODY.shoulder, 0).applyMatrix4(this.upperBody.matrix);
      // Grip position: rotate about the fork pivot.
      const gx = a.side * ride.grip.x;
      const gz = ride.grip.z;
      this.grip.set(gx * Math.cos(bar) + gz * Math.sin(bar), ride.grip.y + (ride.wrist ?? 0.015), ride.forkZ - gx * Math.sin(bar) + gz * Math.cos(bar));
      this.pole.set(a.side * 0.8, -0.7, 0.5);
      if (grabbing && a.side === this.grabSide) {
        this.elbow.copy(this.grip);
        if (this.grabHand(this.grabT, this.elbow, this.grip)) {
          // No longer than the arm: past that it points at the phone.
          const reach = BODY.upperArm + BODY.foreArm - 0.02;
          const d = this.grip.distanceTo(this.shoulder);
          if (d > reach) this.grip.sub(this.shoulder).multiplyScalar(reach / d).add(this.shoulder);
          // Elbow out to the side and down while it reaches.
          this.pole.set(a.side * 1, -0.6, -0.2);
          const g = R.grab;
          if (this.grabT >= g.reach && this.grabT < g.reach + g.close + g.pull) {
            this.loot.position.copy(this.grip);
            this.loot.rotation.set(-0.6, 0, a.side * 0.4);
            this.loot.visible = true;
          }
        }
      }
      if (off) this.grip.lerp(this.footTo.copy(this.shoulder).add(this.spot.set(a.side * 0.36, a.side < 0 ? 0.28 : 0.05, -0.3)), off.loose);
      solveJoint(this.shoulder, this.grip, BODY.upperArm, BODY.foreArm, this.pole, this.elbow);
      boneMatrix(this.shoulder, this.elbow, a.upper.matrix);
      boneMatrix(this.elbow, this.grip, a.fore.matrix);
      a.upper.matrixWorldNeedsUpdate = a.fore.matrixWorldNeedsUpdate = true;
    }
    if (this.fine) {
      this.root.updateMatrixWorld(true);
      const side = <T extends { side: number }>(list: readonly T[], get: (t: T) => THREE.Mesh): THREE.Matrix4[] => [...list].sort((a, b) => a.side - b.side).map((t) => get(t).matrixWorld);
      this.hips.copy(this.tilt.matrixWorld).multiply(this.tmp.makeTranslation(0, seat.hip, hipZ));
      const joints: RiderJoints = { hips: this.hips, chest: this.upperBody.matrixWorld, head: this.head.matrixWorld, thighs: side(this.legs, (l) => l.thigh), shins: side(this.legs, (l) => l.shin), uppers: side(this.arms, (a) => a.upper), fores: side(this.arms, (a) => a.fore), grab: grabbing ? this.grabSide : 0 };
      if (off) {
        // Off the bike: the whole of them goes where they are thrown, over about the hips, and comes back to it.
        const { x, z, far } = this.fall;
        const on = this.spot.setFromMatrixPosition(this.hips);
        const at = this.footTo.set(this.root.position.x + x * far * off.out, this.y + off.up, this.root.position.z + z * far * off.out).lerp(on, off.back);
        this.tilt.getWorldQuaternion(this.riding);
        this.lying.setFromAxisAngle(this.axis.set(z, 0, -x), off.over).multiply(this.root.quaternion).slerp(this.riding, off.back);
        const move = new THREE.Matrix4().makeTranslation(at.x, at.y, at.z).multiply(this.tmp.makeRotationFromQuaternion(this.lying.multiply(this.riding.invert()))).multiply(new THREE.Matrix4().makeTranslation(-on.x, -on.y, -on.z));
        const moved = (m: THREE.Matrix4): THREE.Matrix4 => new THREE.Matrix4().multiplyMatrices(move, m);
        for (const k of ['hips', 'chest', 'head'] as const) joints[k] = moved(joints[k]);
        for (const k of ['thighs', 'shins', 'uppers', 'fores'] as const) joints[k] = joints[k].map(moved);
      }
      this.fine.pose(joints);
    }
  }

  /** Where the soles are in the world, left first. */
  feet(): THREE.Vector3[] {
    return this.sole.map((v) => v.clone().applyMatrix4(this.tilt.matrixWorld));
  }

  /** Smoothed ground height the model is drawn at. */
  get y(): number {
    return ((this.frontY ?? 0) + this.rearY) / 2;
  }

  /** The same, steadier: what the camera follows. */
  get cameraY(): number {
    return this.steadyY;
  }
}
