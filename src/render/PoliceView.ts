import * as THREE from 'three';
import { blankAct, seated, standing } from '../people/cast';
import { BEACONS, BIKE_MODEL, EFFECTS, LOOK, PEDS, POLICE_MODEL, TRAFFIC_MODEL, RIDER_STOP } from '../config';
import { TileSoup } from './tileSoup';
import type { PoliceUnit } from '../sim/Police';
import { BODY } from './bodyKit';
import { type Figures, type Outfit, blankPose } from './Figures';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type MovingCoronas, type Shadows, coronaUniforms } from './Effects';
import { beacons, flash } from '../gfx/beacons';
import { lampLitAll } from './lampMap';
import { applyLook, type LookOptions } from './look';
import type { Fleet } from './Fleet';
import { type Held, HeldThings } from './heldThings';
import type { PatrolDog } from '../people/patrolDog';
import type { SculptedBike } from '../slice/sculpted';
import { FORK_Z, REAR_Z, farMoped, forkGeometry, frameGeometry } from './scooter';
import { patrolOutfit } from './wardrobe';
import { Bank } from './springs';
import { Stand, plantPose } from './stand';

const C = POLICE_MODEL;

/**
 * "City Patrol": an invented force. Lime kit, blue and yellow chequers, flashing lights.
 * Officers go through the shared figure renderer and cars through the fleet; mopeds and lights are one instanced mesh each.
 */
export class PoliceView {
  readonly root = new THREE.Group();
  /** Debug: draw each unit's line of sight to the player. */
  showLos = false;

  private readonly mopeds: THREE.InstancedMesh;
  private readonly mopedsFar: THREE.InstancedMesh;
  private readonly lights: THREE.InstancedMesh;
  private readonly dogs: THREE.InstancedMesh;
  private readonly props: THREE.InstancedMesh;
  private propCount = 0;
  private readonly beat: [number, number] = [0, 0];
  /** How open the way is from each unit to the rider, eased. */
  private readonly open: Float32Array;
  private readonly held: HeldThings;
  /** Step 176: the sculpted dog, once it is there; the boxes until then. */
  private dog: PatrolDog | null = null;
  private readonly palm = new THREE.Vector3();
  private readonly losLines: THREE.LineSegments;
  private readonly losPositions: Float32Array;
  private readonly losColors: Float32Array;
  private readonly onFoot: Outfit[];
  private readonly mounted: Outfit[];
  private readonly banks: Bank[];
  private readonly stands: Stand[];
  private readonly pose = blankPose();
  private readonly base = new THREE.Matrix4();
  private readonly tmp = new THREE.Matrix4();
  private readonly out = new THREE.Matrix4();
  private readonly colorA = new THREE.Color();
  private readonly colorB = new THREE.Color();
  private readonly colorC = new THREE.Color();
  private readonly seen = new THREE.Color(C.losSeenColor);
  private readonly blocked = new THREE.Color(C.losBlockedColor);
  private time = 0;
  private bike: SculptedBike | null = null;

  constructor(
    count: number,
    private readonly figures: Figures,
    private readonly shadows: Shadows,
    private readonly coronas: MovingCoronas,
    private readonly fleet: Fleet,
  ) {
    this.banks = Array.from({ length: count }, () => new Bank());
    this.stands = Array.from({ length: count }, () => new Stand());
    const material = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, fade: LOOK.figureFade });
    const make = (g: THREE.BufferGeometry, m: THREE.Material, n: number, name: string): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(g, m, n);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      mesh.name = name;
      this.root.add(mesh);
      return mesh;
    };
    // Panniers, a top box and the stalk the light sits on.
    const kit = new TileSoup();
    kit.frame(0, 0, 0);
    for (const x of [-0.27, 0.27]) {
      kit.box(x, 0.42, 0.66, 0.14, 0.26, 0.36, 0xeceff1);
      const e = x + Math.sign(x) * 0.072;
      const [l, r] = x < 0 ? [0.5, 0.82] : [0.82, 0.5];
      kit.quad([e, 0.46, l], [e, 0.46, r], [e, 0.64, r], [e, 0.64, l], 'veh_patrol_side', 0xffffff, [0, 0.37, 0.25, 0.57]);
    }
    kit.box(0, 0.82, 0.86, 0.36, 0.14, 0.3, 0xeceff1);
    kit.box(0, 0.95, 0.94, 0.05, 0.06, 0.05, 0x2b2d30);
    // FB-1210-1: the moped's models hand over by distance a pixel at a time, as the cars' do (Fleet.bands).
    const moped = (band: LookOptions['band']): THREE.Material => applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, fade: LOOK.figureFade, band });
    this.mopeds = make(mergeGeometries([frameGeometry(C.moped), forkGeometry(C.moped).translate(0, 0, FORK_Z), kit.geometry()]), moped(fleet.bands.mopedNear), count, 'patrol_mopeds');
    this.mopedsFar = make(farMoped(C.moped), moped(fleet.bands.far), count, 'patrol_mopeds_far');
    this.dogs = make(dogGeometry(), material, 2, 'patrol_dogs');
    this.props = make(new THREE.BoxGeometry(1, 1, 1), applyLook(new THREE.MeshLambertMaterial(), { fade: LOOK.figureFade }), count * 3, 'patrol_props');
    this.props.setColorAt(0, this.colorA.set(0xffffff));
    this.lights = make(new RoundedBoxGeometry(1, 1, 1, 2, 0.22), applyLook(new THREE.MeshBasicMaterial()), count * 2, 'patrol_lights');
    this.lights.setColorAt(0, this.colorA.set(0xffffff));
    this.open = new Float32Array(count).fill(BEACONS.hidden);
    this.held = new HeldThings(this.root, count, ['mug', 'biscuit', 'chips', 'phone', 'notebook', 'radio']);
    this.onFoot = Array.from({ length: count }, (_, i) => patrolOutfit(i, false));
    this.mounted = Array.from({ length: count }, (_, i) => patrolOutfit(i, true));

    this.losPositions = new Float32Array(count * 6);
    this.losColors = new Float32Array(count * 6);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.losPositions, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.losColors, 3));
    this.losLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ vertexColors: true, fog: false }));
    this.losLines.frustumCulled = false;
    this.losLines.visible = false;
    this.root.add(this.losLines);
    lampLitAll(this.root);
    this.root.name = 'police';
  }

  /** VEHICLES-REAL: the motorbike in place of the moped built in code. */
  useBike(b: SculptedBike): void {
    this.bike = b;
    for (const [mesh, g, band] of [[this.mopeds, b.near, this.fleet.bands.mopedNear], [this.mopedsFar, b.far, this.fleet.bands.far]] as const) {
      mesh.geometry.dispose();
      mesh.geometry = g;
      mesh.material = this.fleet.plainPaint(band);
    }
    lampLitAll(this.root);
  }

  private light(i: number, x: number, y: number, z: number, w: number, h: number, d: number, color: THREE.Color): number {
    this.out.copy(this.base).multiply(this.tmp.makeTranslation(x, y, z)).multiply(this.tmp.makeScale(w, h, d));
    this.lights.setMatrixAt(i, this.out);
    this.lights.setColorAt(i, color);
    return i + 1;
  }

  /** What a unit's lights throw about, and the halo at the lamp: `ox`, `oy`, `oz` from its middle. Less from one out of sight. */
  private beacon(i: number, u: PoliceUnit, x: number, z: number, heading: number, ox: number, oy: number, oz: number, blue: number, red: number, level: number, dt: number): void {
    const [s, c] = [Math.sin(heading), Math.cos(heading)];
    const [lx, lz] = [x + c * ox - s * oz, z + s * ox + c * oz];
    const seen = (this.open[i]! += ((u.sees ? 1 : BEACONS.hidden) - this.open[i]!) * (1 - Math.exp(-dt * 4)));
    const k = Math.max(blue, red);
    const color = this.colorC.set(blue > 0 ? C.lightA : C.lightB);
    beacons.add(lx, u.y + oy + 0.5, lz, color.r, color.g, color.b, k * level * seen * BEACONS.level);
    if (k > 0.05) this.coronas.add(lx, u.y + oy, lz, blue > 0 ? C.lightA : C.lightB, EFFECTS.corona.head * BEACONS.glow * k, 0, 0);
  }

  /** A small box in the hand that was posed last. */
  private prop(color: number, y: number, z: number, w: number, h: number, d: number, tilt = 0): void {
    this.out.copy(this.figures.rightHand).multiply(this.tmp.makeTranslation(0, y, z));
    if (tilt !== 0) this.out.multiply(this.tmp.makeRotationX(tilt));
    this.out.multiply(this.tmp.makeScale(w, h, d));
    this.props.setMatrixAt(this.propCount, this.out);
    this.props.setColorAt(this.propCount++, this.colorC.set(color));
  }

  private readonly act = blankAct();
  private dt = 0;

  /** Not policing: stand about with something in hand. */
  private vignette(u: PoliceUnit, outfit: Outfit, heading: number): void {
    const { pose } = this;
    const hold = (kind: Held): void => this.held.inHand(kind, this.figures.rightHand, heading);
    const t = this.time + u.slot * 1.7 + u.post;
    const sip = Math.max(0, Math.sin(t * 0.9));
    pose.kneeL = pose.kneeR = -0.04;
    switch (u.vignette) {
      case 'tea':
      case 'biscuit':
        pose.armR = 0.5 + sip * 0.35;
        pose.elbowR = 1.5 + sip * 0.55;
        pose.nod = -0.1 * sip;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        hold(u.vignette === 'tea' ? 'mug' : 'biscuit');
        break;
      case 'chips':
        pose.armR = 0.7;
        pose.elbowR = 1.4;
        pose.armL = 0.6 + Math.sin(t * 3) * 0.2;
        pose.elbowL = 1.5 + Math.sin(t * 3) * 0.5;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        hold('chips');
        break;
      case 'selfie':
        pose.armR = 1.5;
        pose.elbowR = 0.35;
        pose.nod = -0.15;
        pose.twist = Math.sin(t * 0.8) * 0.2;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        hold('phone');
        break;
      case 'notebook':
        pose.armR = 0.55;
        pose.elbowR = 1.3;
        pose.armL = 0.6 + Math.sin(t * 9) * 0.05;
        pose.elbowL = 1.5;
        pose.nod = 0.45;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        hold('notebook');
        break;
      case 'radio':
        pose.armR = 0.9;
        pose.elbowR = 2.1;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        hold('radio');
        break;
      case 'traffic':
        pose.armR = 1.5;
        pose.elbowR = 0.3 + Math.max(0, Math.sin(t * 2)) * 1.3;
        pose.armL = 1.4;
        pose.spread = 0.5;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        break;
      case 'dance':
        pose.hip -= Math.abs(Math.sin(t * 4)) * 0.06;
        pose.kneeL = pose.kneeR = -Math.abs(Math.sin(t * 4)) * 0.5;
        pose.thighL = pose.thighR = Math.abs(Math.sin(t * 4)) * 0.25;
        pose.twist = Math.sin(t * 4) * 0.5;
        pose.armL = 1.2 + Math.sin(t * 8) * 0.6;
        pose.armR = 1.2 - Math.sin(t * 8) * 0.6;
        pose.elbowL = pose.elbowR = 1.2;
        this.figures.add(this.base, outfit, pose, standing(this.act, pose, 0, 0, 1, this.dt));
        break;
    }
  }

  setDog(dog: PatrolDog): void {
    this.dog = dog;
    this.root.add(dog.root);
  }

  /** Call between `figures.begin()` and `figures.end()`. */
  update(units: readonly PoliceUnit[], alpha: number, frameDt: number, playerX: number, playerY: number, playerZ: number): void {
    this.time += frameDt;
    this.dt = frameDt;
    const { pose, tmp } = this;
    const [blue, red] = flash(this.time, this.beat);
    this.colorA.set(C.lightA).multiplyScalar(0.12 + 2.4 * blue);
    this.colorB.set(C.lightB).multiplyScalar(0.12 + 2.4 * red);
    const night = BEACONS.byDay + (1 - BEACONS.byDay) * Math.min(1, coronaUniforms.uLamps.value);
    beacons.begin(playerX, playerZ);

    let mopeds = 0;
    let mopedsFar = 0;
    let lights = 0;
    let dogs = 0;
    let dogOut = false;
    this.held.begin();
    this.propCount = 0;
    for (let i = 0; i < this.onFoot.length; i++) {
      const u = units[i];
      const o = i * 6;
      if (!u || !u.active) {
        this.losPositions.fill(0, o, o + 6);
        continue;
      }
      const x = u.px + (u.x - u.px) * alpha;
      const z = u.pz + (u.z - u.pz) * alpha;
      let dh = u.heading - u.pheading;
      if (dh > Math.PI) dh -= Math.PI * 2;
      if (dh < -Math.PI) dh += Math.PI * 2;
      this.base.makeTranslation(x, u.y, z).multiply(tmp.makeRotationY(-(u.pheading + dh * alpha)));

      const heading = u.pheading + dh * alpha;
      const size = u.kind === 'car' ? TRAFFIC_MODEL.kinds.car : null;
      const idle = u.state === 'post' || (u.state === 'tea' && u.speed < 0.4);
      const S = EFFECTS.shadow;
      this.shadows.add(x, u.y, z, heading, size ? size.width * 0.62 : u.kind === 'moped' ? S.moped * 0.6 : S.ped, size ? size.length * 0.58 : u.kind === 'moped' ? S.moped * 1.4 : S.ped);
      if (size) this.coronas.vehicle(x, u.y, z, heading, size.length, size.width, 0.62, u.braking && !idle);
      else if (u.kind === 'moped' && lampsSeen(Math.hypot(x - playerX, z - playerZ))) this.coronas.vehicle(x, u.y, z, heading, 1.7, 0.01, 0.9, u.braking);

      Object.assign(pose, blankPose());
      if (idle && u.kind === 'foot') {
        this.vignette(u, this.onFoot[i]!, heading);
      } else if (u.kind === 'foot' || u.kind === 'dog') {
        const led = u.kind === 'dog' && dogs < 1 ? this.dog : null;
        if (led) {
          led.root.position.set(x, u.y, z);
          led.root.rotation.y = -heading;
          led.pose(u.speed, frameDt);
          dogOut = true;
          this.base.multiply(tmp.makeTranslation(0.25, 0, 1.5));
        } else if (u.kind === 'dog' && dogs < 2) {
          // The dog leads; the handler is dragged along a lead's length behind.
          this.dogs.setMatrixAt(dogs++, this.out.copy(this.base).multiply(tmp.makeTranslation(0, Math.abs(Math.sin(u.phase * 2.6)) * 0.07, 0)));
          this.base.multiply(tmp.makeTranslation(0.25, 0, 1.5));
        }
        // Knocked-down officers lie on their back.
        if (u.stun > 0.4) this.base.multiply(tmp.makeTranslation(0, 0.12, 0)).multiply(tmp.makeRotationX(1.45));
        const run = Math.min(1, u.speed / 2);
        const swing = Math.sin(u.phase * 3.4) * run;
        const cos = Math.cos(u.phase * 3.4) * run;
        pose.hip = BODY.hip - 0.04 * Math.abs(swing);
        pose.lean = 0.2 * run;
        pose.twist = -swing * 0.18;
        pose.thighL = swing * 0.85;
        pose.thighR = -swing * 0.85;
        pose.kneeL = -Math.max(0, cos) * 1.4 - 0.1;
        pose.kneeR = -Math.max(0, -cos) * 1.4 - 0.1;
        pose.armL = -swing * 0.8;
        pose.armR = swing * 0.8;
        pose.elbowL = pose.elbowR = 0.25 + run * 1.1;
        if (led) {
          // One arm out, pulled along.
          pose.armL = 0.95 - 0.1 * swing;
          pose.elbowL = 0.3;
          pose.lean = 0.12 * run - 0.08;
          const [a, e] = [pose.armL + pose.lean, pose.armL + pose.lean + pose.elbowL];
          this.palm.set(-BODY.shoulderHalf - 0.06, 1.38 - 0.28 * Math.cos(a) - 0.3 * Math.cos(e), -0.28 * Math.sin(a) - 0.3 * Math.sin(e) - 0.5 * pose.lean).applyMatrix4(this.base);
          led.hold(this.palm.x, this.palm.y, this.palm.z);
        }
        const act = standing(this.act, pose, u.stun > 0 ? 0 : u.speed, u.phase * PEDS.strideRate, 0, frameDt);
        // The arm the lead pulls.
        if (led) act.armL = 1;
        this.figures.add(this.base, this.onFoot[i]!, pose, act);
        if (u.kind === 'dog' && !led) this.prop(0x3a2a1c, -0.4, -0.5, 0.02, 0.02, 1.1, -0.35);
      } else if (u.kind === 'moped') {
        const own = this.bike;
        const zs = own?.axles ?? ([FORK_Z - 0.12, REAR_Z] as const);
        const radius = own?.radius ?? BIKE_MODEL.wheelRadius;
        const B = own ? C.bike : C.scooter;
        const lean = this.banks[i]!.step(frameDt, x, z, heading) - RIDER_STOP.bank * this.stands[i]!.step(frameDt, this.banks[i]!.speed);
        this.base.multiply(tmp.makeRotationZ(-lean));
        const tiers = this.fleet.mopedTiers(x, z, (zs[1] - zs[0]) / 2 + radius);
        if (tiers.fine) this.fleet.fineMoped(`p${i}`, x, u.y, z, heading, zs, radius, lean, u.braking);
        if (tiers.far) this.mopedsFar.setMatrixAt(mopedsFar++, this.base);
        if (tiers.near) {
          this.mopeds.setMatrixAt(mopeds++, this.base);
          this.fleet.mopedWheels(`p${i}`, x, u.y, z, heading, zs, radius, lean);
        }
        const [lx, ly, lz] = B.light;
        lights = this.light(lights, lx, ly, lz, ...B.lamp, this.colorA);
        if (!idle) this.beacon(i, u, x, z, heading, lx, ly + C.halo.bike, lz, blue, 0, night * 0.6, frameDt);
        pose.hip = B.hip;
        pose.lean = B.lean;
        pose.thighL = pose.thighR = B.thigh;
        pose.kneeL = pose.kneeR = B.knee;
        pose.straddle = B.straddle;
        pose.armL = pose.armR = B.arm;
        pose.elbowL = pose.elbowR = B.elbow;
        pose.spread = B.spread;
        this.base.multiply(tmp.makeTranslation(0, 0, B.seat - plantPose(pose, this.stands[i]!.down)));
        this.figures.add(this.base, this.mounted[i]!, pose, seated(this.act, pose, frameDt));
      } else {
        this.fleet.add(`p${i}`, 'patrol', x, u.y, z, heading, 0xffffff, u.braking && !idle);
        const own = this.fleet.has('patrol');
        const [lx, ly, lz] = own ? C.roof.at : C.roof.plain;
        const [lw, lh, ld] = own ? C.roof.size : C.roof.plainSize;
        if (idle) {
          // Lights off, kettle on: the driver stands by the bonnet.
          this.colorC.set(0x26384a);
          lights = this.light(lights, -lx, ly, lz, lw, lh, ld, this.colorC);
          lights = this.light(lights, lx, ly, lz, lw, lh, ld, this.colorC);
          this.base.multiply(tmp.makeTranslation(-1.35, 0, -1.2)).multiply(tmp.makeRotationY(-1.2));
          this.vignette(u, this.onFoot[i]!, heading + 1.2);
        } else {
          lights = this.light(lights, -lx, ly, lz, lw, lh, ld, this.colorA);
          lights = this.light(lights, lx, ly, lz, lw, lh, ld, this.colorB);
          this.beacon(i, u, x, z, heading, lx * Math.sign(red - blue), ly + C.halo.car, lz, blue, red, night, frameDt);
        }
      }

      this.losPositions.set([x, u.y + 1.4, z, playerX, playerY + 1, playerZ], o);
      const c = u.sees ? this.seen : this.blocked;
      this.losColors.set([c.r, c.g, c.b, c.r, c.g, c.b], o);
    }
    for (const [mesh, used] of [[this.mopeds, mopeds], [this.mopedsFar, mopedsFar], [this.lights, lights], [this.dogs, dogs], [this.props, this.propCount]] as const) {
      mesh.count = used;
      mesh.visible = used > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    this.held.end();
    this.dog?.show(dogOut);
    this.losLines.visible = this.showLos;
    if (this.showLos) {
      (this.losLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.losLines.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}

/** Step 68: a moped is drawn out to where figures end; its lamps, and the light they throw, go no further than it does. */
export const lampsSeen = (d: number): boolean => d < LOOK.figureFade.to;

/** A patrol dog: low-poly, all ears and enthusiasm. Nose towards -z. */
export function dogGeometry(vest = true): THREE.BufferGeometry {
  const s = new TileSoup();
  s.frame(0, 0, 0);
  const coat = 0x6a4a2a;
  const dark = 0x2a2018;
  s.box(0, 0.4, 0, 0.26, 0.26, 0.72, coat);
  if (vest) s.box(0, 0.4, 0.05, 0.28, 0.2, 0.4, 0x1f3f7a); // working vest
  s.box(0, 0.56, -0.42, 0.2, 0.22, 0.24, coat);
  s.box(0, 0.56, -0.6, 0.12, 0.11, 0.18, dark);
  for (const x of [-0.07, 0.07]) s.box(x, 0.77, -0.36, 0.05, 0.12, 0.05, dark);
  for (const x of [-0.1, 0.1]) for (const z of [-0.28, 0.28]) s.box(x, 0, z, 0.08, 0.42, 0.09, coat);
  s.box(0, 0.6, 0.44, 0.06, 0.06, 0.26, dark);
  return s.geometry();
}
