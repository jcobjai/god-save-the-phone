import * as THREE from 'three';
import { type Held, HeldThings, LANCE } from './heldThings';
import { PuffView } from './PuffView';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CREATORS, DYE, BIKE_MODEL, COURIER, EFFECTS, LOOK, type VehicleId, RIDER_STOP } from '../config';
import { blankAct, seated } from '../people/cast';
import type { Creator, Creators } from '../sim/Creators';
import type { Courier } from '../sim/courier';
import { BODY } from './bodyKit';
import type { Shadows } from './Effects';
import { type Figures, blankPose } from './Figures';
import { applyLook } from './look';
import { dissolvable, dissolveWhole, setDissolve } from './dissolve';
import { lampLit } from './lampMap';
import { farBand } from './handover';
import { RIDES, type Ride } from './rides';
import { FORK_Z, REAR_Z, forkGeometry, frameGeometry, wheelGeometry, type ScooterColors } from './scooter';
import { TileSoup } from './tileSoup';
import { courierOutfit, nedOutfit } from './wardrobe';
import { Bank } from './springs';
import { Stand, armsTo, plantPose } from './stand';

/** The courier's moped: plain slate and putty, no service's colours. */
/** The courier's mate's moped: plain slate. */
export const MATE_COLORS: ScooterColors = { body: 0x4d535b, accent: 0x6e675e, trim: 0x1d2330, light: 0xfff2b0, tail: 0xd8231c };

/** Ned on a scooter, and the courier's mate on a moped: both original, both unbranded. */
export class CreatorView {
  readonly root = new THREE.Group();
  private readonly machine: { group: THREE.Group; ride: Ride; wheels: THREE.Mesh[]; fork: THREE.Group };
  /** Where the far rides come in (m from the lens): everywhere, until `fine` gives them detailed ones to give way to. */
  private readonly bandIn = { value: new THREE.Vector2(...farBand(false)) };
  private readonly outfit = nedOutfit();
  private readonly mate = new THREE.Group();
  private readonly mateWheels: THREE.Mesh[] = [];
  private readonly bank = new Bank();
  private readonly mateBank = new Bank();
  private readonly stand = new Stand();
  private readonly mateStand = new Stand();
  private readonly mateOutfit = courierOutfit();
  private readonly pose = blankPose();
  private readonly base = new THREE.Matrix4();
  private readonly tmp = new THREE.Matrix4();
  private readonly held: HeldThings;
  private readonly out = new THREE.Matrix4();
  private readonly spray = new PuffView(DYE);
  private sprayTime = 0;
  private time = 0;

  constructor(private readonly figures: Figures, private readonly shadows: Shadows) {
    const mat = lampLit(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, fade: LOOK.figureFade, band: { in: this.bandIn } }));
    const ride = RIDES.scooter;
    const group = new THREE.Group();
    const wheel = ride.wheel();
    const fork = new THREE.Group();
    fork.position.z = ride.forkZ;
    fork.add(new THREE.Mesh(ride.fork(), mat));
    const front = new THREE.Mesh(wheel, mat);
    front.position.set(0, ride.wheelRadius, ride.axleZ);
    fork.add(front);
    const rear = new THREE.Mesh(wheel, mat);
    rear.position.set(0, ride.wheelRadius, ride.rearZ);
    group.add(new THREE.Mesh(ride.frame(), mat), fork, rear);
    group.visible = false;
    this.root.add(group);
    this.machine = { group, ride, wheels: [front, rear], fork };
    // The courier mate rides the Patrol's moped model, in plain slate, with a plain box on the back.
    const kit = new TileSoup();
    kit.frame(0, 0, 0);
    kit.box(0, 0.78, 0.5, 0.4, 0.32, 0.4, COURIER.box);
    this.mate.add(new THREE.Mesh(mergeGeometries([frameGeometry(MATE_COLORS), forkGeometry(MATE_COLORS).translate(0, 0, FORK_Z), kit.geometry()]), mat));
    for (const z of [FORK_Z - 0.12, REAR_Z]) {
      const w = new THREE.Mesh(wheelGeometry(), mat);
      w.position.set(0, BIKE_MODEL.wheelRadius, z);
      this.mate.add(w);
      this.mateWheels.push(w);
    }
    this.mate.visible = false;
    this.root.add(this.mate);
    this.held = new HeldThings(this.root, 2, ['mask', 'tank', 'lance']);
    this.root.add(this.spray.mesh);
    this.root.name = 'creators';
  }

  private sprayer = false;
  /** VEHICLES-REAL: a hand sprayer with its own dye, in place of the lance and the tank on the back. */
  useSprayer(g: THREE.BufferGeometry): void {
    this.held.swap('lance', g);
    this.sprayer = true;
  }

  private readonly act = blankAct();
  private dt = 0;

  /** The courier mate on the moped. */
  private courier(c: Courier, alpha: number, frameDt: number, bikeX: number, bikeZ: number): void {
    const { mate } = this;
    mate.visible = Math.hypot(c.x - bikeX, c.z - bikeZ) < LOOK.figureFade.to + 10;
    if (!mate.visible) return;
    const x = c.px + (c.x - c.px) * alpha;
    const z = c.pz + (c.z - c.pz) * alpha;
    const dh = Math.atan2(Math.sin(c.heading - c.pheading), Math.cos(c.heading - c.pheading));
    const heading = c.pheading + dh * alpha;
    const lean = this.mateBank.step(frameDt, x, z, heading);
    mate.position.set(x, 0, z);
    mate.rotation.set(0, -heading, RIDER_STOP.bank * this.mateStand.step(frameDt, this.mateBank.speed) - lean, 'YXZ');
    for (const w of this.mateWheels) w.rotation.x = -c.phase / BIKE_MODEL.wheelRadius;
    this.shadows.add(x, 0, z, heading, EFFECTS.shadow.ped, EFFECTS.shadow.moped);
    mate.updateMatrix();
    const pose = Object.assign(this.pose, blankPose());
    pose.hip = 0.85;
    pose.lean = 0.2;
    pose.thighL = pose.thighR = 1.15;
    pose.kneeL = pose.kneeR = -1.0;
    pose.straddle = 0.16;
    pose.armL = pose.armR = 0.95;
    pose.elbowL = pose.elbowR = 0.35;
    pose.spread = 0.12;
    this.base.copy(mate.matrix).multiply(this.tmp.makeTranslation(0, 0, 0.24 - plantPose(pose, this.mateStand.down)));
    this.figures.add(this.base, this.mateOutfit, pose, seated(this.act, pose, this.dt));
  }

  /** Ned let fly. */
  /**
   * GFX-MAP, step 19: Ned rides the model the player does (`slice/rides.ts`) near the camera: the scooter shares that
   * model's numbers and takes a copy of the paint (the player's changes colour); each detailed ride goes
   * inside the far one's own frame, fork and wheels, so it moves as that does, and the two hand over by distance.
   */
  fine(parts: (id: VehicleId) => { frame: THREE.Group; fork: THREE.Group; wheels: [THREE.Group, THREE.Group] }, paint: THREE.Material, mate: { frame: THREE.Group; fork: THREE.Group; wheels: [THREE.Group, THREE.Group] }, box: THREE.Group): void {
    const [from, to] = farBand(true);
    const own = new Map<THREE.Material, THREE.Material>();
    const material = (m: THREE.Material): THREE.Material => {
      let o = own.get(m);
      if (!o) {
        o = m === paint ? m.clone() : m;
        dissolvable(o);
        if (o instanceof THREE.MeshStandardMaterial) lampLit(o);
        own.set(m, o);
      }
      return o;
    };
    const put = (src: THREE.Group, into: THREE.Object3D): void => {
      for (const o of src.children) {
        if (!(o instanceof THREE.Mesh)) continue;
        const g = dissolveWhole(o.geometry as THREE.BufferGeometry);
        setDissolve(g, 0, 0, from, to);
        const m = new THREE.Mesh(g, material(o.material as THREE.Material));
        m.castShadow = true;
        m.receiveShadow = true;
        into.add(m);
      }
    };
    const { machine } = this;
    const p = parts('scooter');
    put(p.frame, machine.group);
    put(p.fork, machine.fork);
    put(p.wheels[0], machine.wheels[0]!);
    put(p.wheels[1], machine.wheels[1]!);
    // The courier's mate: the moped, and the box on the back of it.
    const fork = new THREE.Group();
    fork.position.z = FORK_Z;
    this.mate.add(fork);
    put(mate.frame, this.mate);
    put(mate.fork, fork);
    put(mate.wheels[0], this.mateWheels[0]!);
    put(mate.wheels[1], this.mateWheels[1]!);
    put(box, this.mate);
    this.bandIn.value.set(from, to);
  }

  puff(): void {
    this.sprayTime = 0.45;
  }

  private ned(c: Creator, alpha: number, frameDt: number, bikeX: number, bikeZ: number, put: (kind: Held, m: THREE.Matrix4, x: number, y: number, z: number) => void): void {
    const { group, ride, wheels } = this.machine;
    // Past the fade there is nothing of Ned to see.
    group.visible = c.active && Math.hypot(c.x - bikeX, c.z - bikeZ) < LOOK.figureFade.to + 10;
    if (!group.visible) return;
    const x = c.px + (c.x - c.px) * alpha;
    const z = c.pz + (c.z - c.pz) * alpha;
    const dh = Math.atan2(Math.sin(c.heading - c.pheading), Math.cos(c.heading - c.pheading));
    const heading = c.pheading + dh * alpha;
    const down = c.stun > 0.2;
    const aims = c.state === 'windup' || this.sprayTime > 0;
    const { bank, stand } = this;
    const lean = bank.step(frameDt, x, z, heading);
    group.position.set(x, 0, z);
    group.rotation.set(0, -heading, down ? 1.2 : RIDER_STOP.bank * stand.step(frameDt, bank.speed) - lean, 'YXZ');
    for (const w of wheels) w.rotation.x = -c.phase / ride.wheelRadius;
    this.shadows.add(x, 0, z, heading, EFFECTS.shadow.ped, EFFECTS.shadow.moped);
    group.updateMatrix();
    const pose = Object.assign(this.pose, blankPose());
    pose.hip = ride.hip.y;
    pose.lean = ride.lean;
    pose.thighL = pose.thighR = 0.3;
    pose.kneeL = pose.kneeR = -0.45;
    pose.armL = 0.95;
    pose.armR = aims ? 1.5 : 0.95;
    pose.elbowL = 0.6;
    pose.elbowR = aims ? 0.1 : 0.6;
    const hipZ = ride.hip.z - (down ? 0 : plantPose(pose, stand.down));
    if (!down && !aims) armsTo(pose, hipZ, stand.down, { y: ride.grip.y, z: ride.forkZ + ride.grip.z });
    this.base.copy(group.matrix).multiply(this.tmp.makeTranslation(0, 0, hipZ));
    this.figures.add(this.base, this.outfit, pose, Object.assign(seated(this.act, pose, frameDt), { gripR: !aims }));
    // Respirator and dye tank.
    const chest = new THREE.Matrix4().copy(this.base).multiply(this.tmp.makeTranslation(0, pose.hip, 0)).multiply(new THREE.Matrix4().makeRotationX(-pose.lean));
    put('mask', chest, 0, BODY.head + 0.06, -0.12);
    if (!this.sprayer) put('tank', chest, 0, 0.26, 0.2);
    if (!aims) return;
    this.held.inHand('lance', this.figures.rightHand, heading);
    const from = this.held.where;
    const reach = this.sprayer ? CREATORS.mark.nozzle.along : LANCE;
    if (this.sprayTime > 0) this.spray.jet(from.x + Math.sin(heading) * reach, from.y + (this.sprayer ? CREATORS.mark.nozzle.up : 0), from.z - Math.cos(heading) * reach, Math.sin(heading), -Math.cos(heading), frameDt);
  }

  update(list: Creators, alpha: number, frameDt: number, bikeX: number, bikeZ: number, courier?: Courier): void {
    this.time += frameDt;
    this.dt = frameDt;
    this.sprayTime = Math.max(0, this.sprayTime - frameDt);
    this.held.begin();
    const put = (kind: Held, m: THREE.Matrix4, x: number, y: number, z: number): void => this.held.at(kind, this.out.copy(m).multiply(this.tmp.makeTranslation(x, y, z)));
    this.ned(list.ned, alpha, frameDt, bikeX, bikeZ, put);
    this.spray.update(frameDt);
    if (courier) this.courier(courier, alpha, frameDt, bikeX, bikeZ);
    else this.mate.visible = false;
    this.held.end();
  }
}
