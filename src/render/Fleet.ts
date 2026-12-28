import * as THREE from 'three';
import { BIKE_MODEL, LOOK, TRAFFIC_MODEL } from '../config';
import { applyLook, type LookOptions } from './look';
import { wheelGeometry } from './scooter';
import { SIGNAL_OFF, type SignalLit } from './signal';
import { Sway } from './springs';
import { BUILDS, type Build, kindOf, type Rim, roadWheel, vehicleGeometry } from './vehicles';

/** What the view remembers about one vehicle between frames (all of it only for looks). */
interface Seen {
  x: number;
  z: number;
  heading: number;
  roll: number;
  steer: number;
  readonly sway: Sway;
  near: boolean;
  /** Drawn by the detailed fleet. */
  fine: boolean;
  frame: number;
}

/** The detailed fleet (src/slice/fleet.ts), when it is loaded. */
export interface Rider {
  readonly i: number;
  readonly x: number;
  readonly z: number;
  readonly hip: number;
}
export interface FineFleet {
  readonly reach: number;
  readonly band: number;
  begin(): void;
  put(build: Build, base: THREE.Matrix4, tint: number, roll: number, steer: number, brake?: boolean, signal?: SignalLit, body?: THREE.Matrix4): void;
  putMoped(base: THREE.Matrix4, roll: number, brake?: boolean): boolean;
  /** The Patrol's moped is built (it comes after the rest, `setMoped`). */
  readonly hasMoped: boolean;
  seat(build: Build): { x: number; z: number; hip: number };
  /** Step 234: whoever else is aboard: their seats, `i` its number. `n`: which vehicle it is. */
  riders?(build: Build, n: number): readonly Rider[];
  end(): void;
}

const M = TRAFFIC_MODEL;

/**
 * Draws every car, cab, van and bus: one instanced mesh per body and level of detail, and one per kind of wheel. Wheels turn by
 * how far the vehicle actually moved. Also the wheels of the Patrol's mopeds.
 */
export class Fleet {
  readonly root = new THREE.Group();
  private readonly near: Record<Build, THREE.InstancedMesh>;
  private readonly far: Record<Build, THREE.InstancedMesh>;
  private readonly wheels: Record<Rim | 'moped', THREE.InstancedMesh>;
  private readonly all: THREE.InstancedMesh[] = [];
  private readonly seen = new Map<string, Seen>();
  private readonly frustum = new THREE.Frustum();
  private readonly ball = new THREE.Sphere();
  private readonly eye = new THREE.Vector3();
  private readonly base = new THREE.Matrix4();
  /** The body, dipped and leaning; the wheels stay with `base`. */
  private readonly body = new THREE.Matrix4();
  private readonly m = new THREE.Matrix4();
  private readonly t = new THREE.Matrix4();
  private readonly color = new THREE.Color();
  private frame = 0;
  private dt = 0;
  private fineFleet: FineFleet | null = null;
  /** Where the full model comes in over the detailed one; always in until there is a detailed fleet. */
  private readonly bandIn = { value: new THREE.Vector2(...M.dissolve.always) };
  /** The bands for `applyLook`: the full model's and the simple one's (the Patrol moped's bodies use them too). */
  readonly bands = {
    near: { in: this.bandIn, out: M.dissolve.near } satisfies LookOptions['band'],
    far: { in: { value: new THREE.Vector2(M.dissolve.near[0], M.dissolve.near[1]) } } satisfies LookOptions['band'],
    /** The Patrol moped's full model: in over the detailed one only once there is a detailed moped (`mopedTiers`). */
    mopedNear: { in: { value: new THREE.Vector2(...M.dissolve.always) }, out: M.dissolve.near } satisfies LookOptions['band'],
  };
  get fine(): FineFleet | null {
    return this.fineFleet;
  }
  set fine(f: FineFleet | null) {
    this.fineFleet = f;
    if (f) this.bandIn.value.set(M.dissolve.fine[0], M.dissolve.fine[1]);
    else this.bandIn.value.set(...M.dissolve.always);
  }
  /** Where a wheel's outer face is, out from the middle (m), and its axles and radius, for bodies that say; the rest go by their kind. */
  private readonly stands = new Map<Build, { out: number; zs?: readonly [number, number]; r?: number }>();
  /** VEHICLES-REAL: full and simple models cut from the same body as the detailed one, in place of those built here. */
  use(models: ReadonlyMap<Build, { near: THREE.BufferGeometry; far: THREE.BufferGeometry; track: number; axles?: readonly [number, number]; radius?: number }>): void {
    for (const [b, m] of models) {
      for (const [mesh, g] of [[this.near[b], m.near], [this.far[b], m.far]] as const) {
        mesh.geometry.dispose();
        mesh.geometry = g;
      }
      this.stands.set(b, { out: m.track + M.wheelHalf, zs: m.axles, r: m.radius });
    }
  }
  /** Is `b` one of those (rather than built here)? */
  has(b: Build): boolean {
    return this.stands.has(b);
  }
  /** Somebody at the wheel of a detailed vehicle: `base` is the floor under the seat, facing forward. */
  driver: ((id: string, build: Build, base: THREE.Matrix4, hip: number) => void) | null = null;
  /** Step 234: and in seat `i` of it. */
  rider: ((id: string, i: number, base: THREE.Matrix4, hip: number) => void) | null = null;
  private readonly seatAt = new THREE.Matrix4();

  constructor(count: number) {
    // FB-1210-1: the full model keeps the pixels between the detailed one and the simple one, so none of them swaps at once.
    const bands = this.bands;
    const paint = (to: { from: number; to: number }, band?: LookOptions['band']): THREE.Material => applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, vehicle: true, fade: to, band });
    const road = { near: paint(LOOK.vehicleFade, bands.near), far: paint(LOOK.vehicleFade, bands.far) };
    const patrol = { near: paint(LOOK.figureFade, bands.near), far: paint(LOOK.figureFade, bands.far) };
    const make = (g: THREE.BufferGeometry, m: THREE.Material, n: number, name: string, tinted: boolean): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(g, m, n);
      mesh.frustumCulled = false;
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      if (tinted) mesh.setColorAt(0, this.color.set(0xffffff));
      mesh.count = 0;
      mesh.name = name;
      this.root.add(mesh);
      this.all.push(mesh);
      return mesh;
    };
    const body = (b: Build, d: 'near' | 'far'): THREE.InstancedMesh => make(vehicleGeometry(b, d), (b === 'patrol' ? patrol : road)[d], count, `fleet_${b}_${d}`, true);
    this.near = Object.fromEntries(BUILDS.map((b) => [b, body(b, 'near')])) as Record<Build, THREE.InstancedMesh>;
    this.far = Object.fromEntries(BUILDS.map((b) => [b, body(b, 'far')])) as Record<Build, THREE.InstancedMesh>;
    // Wheels go with the full body, cars' and the Patrol moped's alike.
    const wheelMat = paint(LOOK.figureFade, bands.near);
    this.wheels = {
      alloy: make(roadWheel('alloy'), wheelMat, count * 4, 'fleet_wheel_alloy', false),
      steel: make(roadWheel('steel'), wheelMat, count * 4, 'fleet_wheel_steel', false),
      moped: make(wheelGeometry(), paint(LOOK.figureFade, bands.mopedNear), count * 2, 'fleet_wheel_moped', false),
    };
    this.root.name = 'fleet';
  }

  /** Call with the camera already where it will be drawn from, `dt` s after the last. */
  begin(camera: THREE.Camera, dt = 0): void {
    this.dt = dt;
    this.frame++;
    for (const m of this.all) m.count = 0;
    this.fine?.begin();
    camera.updateMatrixWorld();
    this.eye.setFromMatrixPosition(camera.matrixWorld);
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }

  end(): void {
    this.fine?.end();
    for (const m of this.all) {
      m.visible = m.count > 0;
      if (!m.visible) continue;
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    if (this.frame % 600 === 0) for (const [k, s] of this.seen) if (s.frame < this.frame - 300) this.seen.delete(k);
  }

  /** Where `id` has got to since last frame: turns its wheels. */
  private track(id: string, x: number, z: number, heading: number, radius: number, wheelbase: number): Seen {
    let s = this.seen.get(id);
    // Drawn twice, where one model hands over to the other.
    if (s?.frame === this.frame) return s;
    if (!s || s.frame !== this.frame - 1 || Math.hypot(x - s.x, z - s.z) > 4) {
      s = { x, z, heading, roll: 0, steer: 0, sway: new Sway(), near: false, fine: false, frame: this.frame };
      this.seen.set(id, s);
      return s;
    }
    const moved = (x - s.x) * Math.sin(heading) - (z - s.z) * Math.cos(heading);
    s.roll = (s.roll + moved / radius) % (Math.PI * 2);
    const turn = Math.atan2(Math.sin(heading - s.heading), Math.cos(heading - s.heading));
    if (this.dt > 0) s.sway.step(this.dt, moved / this.dt, turn / this.dt);
    if (Math.abs(moved) > 0.01) {
      const want = Math.max(-M.steer, Math.min(M.steer, Math.atan((turn / moved) * wheelbase)));
      s.steer += (want - s.steer) * Math.min(1, Math.abs(moved) * M.steerRate * 0.1);
    }
    s.x = x;
    s.z = z;
    s.heading = heading;
    s.frame = this.frame;
    return s;
  }

  /** Close enough for the full model (with a band, so nobody flickers between the two). */
  isNear(id: string, x: number, z: number): boolean {
    return Math.hypot(x - this.eye.x, z - this.eye.z) < (this.seen.get(id)?.near ? M.near + M.band : M.near);
  }

  add(id: string, build: Build, x: number, y: number, z: number, heading: number, tint: number, brake = false, signal: SignalLit = SIGNAL_OFF): void {
    const k = M.kinds[kindOf(build)];
    const stand = this.stands.get(build);
    const r = stand?.r ?? k.wheel.radius;
    const front = stand?.zs?.[0] ?? (k.wheel.at[0] - 0.5) * k.length;
    const rear = stand?.zs?.[1] ?? (k.wheel.at[1] - 0.5) * k.length;
    const s = this.track(id, x, z, heading, r, rear - front);
    s.near = this.isNear(id, x, z);
    this.ball.center.set(x, y + k.height / 2, z);
    this.ball.radius = k.length * 0.62;
    if (!this.frustum.intersectsSphere(this.ball)) return;
    // The lens is inside it: better no bus than the inside of one.
    const lx = this.eye.x - x;
    const lz = this.eye.z - z;
    if (this.eye.y - y < k.height + M.clearance + M.lens && Math.abs(lx * Math.sin(heading) - lz * Math.cos(heading)) < k.length / 2 + M.lens && Math.abs(lx * Math.cos(heading) + lz * Math.sin(heading)) < k.width / 2 + M.lens) return;
    this.base.makeRotationY(-heading).setPosition(x, y, z);
    // A long one dips no further at its ends than a car.
    this.body.copy(this.base).multiply(this.t.makeTranslation(0, r, 0)).multiply(this.t.makeRotationX((s.sway.pitch * M.kinds.car.length) / k.length));
    this.body.multiply(this.t.makeRotationZ(s.sway.roll)).multiply(this.t.makeTranslation(0, -r, 0));
    // FB-1210-1: every model whose band this vehicle can be in is drawn; each pixel shows only one of them (dissolve.ts).
    const D = M.dissolve;
    const d = Math.hypot(x - this.eye.x, z - this.eye.z);
    const slack = k.length / 2 + D.slack;
    s.fine = this.fine !== null && d < D.fine[1] + slack;
    if (s.fine) {
      this.fine!.put(build, this.base, tint, s.roll, s.steer, brake, signal, this.body);
      if (this.driver) {
        const seat = this.fine!.seat(build);
        this.driver(id, build, this.seatAt.copy(this.body).multiply(this.t.makeTranslation(seat.x, 0, seat.z)), seat.hip);
      }
      if (this.rider && this.fine!.riders) for (const r of this.fine!.riders(build, Number(id.slice(1)) || 0)) this.rider(id, r.i, this.seatAt.copy(this.body).multiply(this.t.makeTranslation(r.x, 0, r.z)), r.hip);
    }
    if (d > D.near[0] - slack) {
      const far = this.far[build];
      if (far.count < far.instanceMatrix.count) {
        far.setMatrixAt(far.count, this.body);
        far.setColorAt(far.count++, this.color.set(tint));
      }
    }
    if ((this.fine && d < D.fine[0] - slack) || d > D.near[1] + slack) return;
    const mesh = this.near[build];
    if (mesh.count >= mesh.instanceMatrix.count) return;
    mesh.setMatrixAt(mesh.count, this.body);
    mesh.setColorAt(mesh.count++, this.color.set(tint));
    const pool = this.wheels[k.wheel.rim];
    const out = (stand?.out ?? k.width / 2 + (build === 'bus' ? 0.07 : 0.01)) - r * 0.31;
    for (let i = 0; i < 2; i++)
      for (const side of [1, -1]) {
        if (pool.count >= pool.instanceMatrix.count) return;
        this.m.copy(this.base).multiply(this.t.makeTranslation(side * out, r, i === 0 ? front : rear));
        if (i === 0) this.m.multiply(this.t.makeRotationY(-s.steer));
        // The face is on +x: turned about for the other side, where it has to roll the other way.
        if (side < 0) this.m.multiply(this.t.makeRotationY(Math.PI));
        this.m.multiply(this.t.makeRotationX(-s.roll * side)).multiply(this.t.makeScale(r, r, r));
        pool.setMatrixAt(pool.count++, this.m);
      }
  }

  /**
   * FB-1210-1: which of a Patrol moped's models to draw at (x, z), `half` its half length: the same bands as the cars, so
   * across one two are drawn and each pixel shows one.
   */
  mopedTiers(x: number, z: number, half: number): { fine: boolean; near: boolean; far: boolean } {
    const D = M.dissolve;
    const d = Math.hypot(x - this.eye.x, z - this.eye.z);
    const slack = half + D.slack;
    // Until the detailed moped is built (it loads last) the full one is drawn whole up close, as before.
    const has = this.fine?.hasMoped === true;
    this.bands.mopedNear.in.value.set(...(has ? D.fine : D.always));
    const fine = has && d < D.fine[1] + slack;
    return { fine, near: !(has && d < D.fine[0] - slack) && d < D.near[1] + slack, far: d > D.near[0] - slack };
  }

  /** A Patrol moped drawn whole by the detailed fleet, if there is one (the caller asks `mopedTiers` first); false if not. */
  fineMoped(id: string, x: number, y: number, z: number, heading: number, zs: readonly [number, number], radius: number, lean = 0, brake = false): boolean {
    if (!this.fine) return false;
    const s = this.track(id, x, z, heading, radius, zs[1] - zs[0]);
    s.fine = true;
    s.near = true;
    this.base.makeRotationY(-heading).multiply(this.t.makeRotationZ(-lean)).setPosition(x, y, z);
    return this.fine.putMoped(this.base, s.roll, brake);
  }

  /** The paint of the plain bodies, for the Patrol's motorbike. */
  plainPaint(band: LookOptions['band']): THREE.Material {
    return applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, vehicle: true, fade: LOOK.figureFade, band });
  }

  /** The two wheels of a moped whose body is drawn elsewhere. */
  mopedWheels(id: string, x: number, y: number, z: number, heading: number, zs: readonly [number, number], radius: number, lean = 0): void {
    const s = this.track(id, x, z, heading, radius, zs[1] - zs[0]);
    s.near = true;
    this.base.makeRotationY(-heading).multiply(this.t.makeRotationZ(-lean)).setPosition(x, y, z);
    const pool = this.wheels.moped;
    for (const at of zs) {
      if (pool.count >= pool.instanceMatrix.count) return;
      pool.setMatrixAt(pool.count++, this.m.copy(this.base).multiply(this.t.makeTranslation(0, radius, at)).multiply(this.t.makeRotationX(-s.roll)).multiply(this.t.makeScale(1, radius / BIKE_MODEL.wheelRadius, radius / BIKE_MODEL.wheelRadius)));
    }
  }
}
