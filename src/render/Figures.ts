import * as THREE from 'three';
import { LOOK, PED_MODEL } from '../config';
import { tileLayer } from '../map/tiles';
import { BODY, HAIRS, type HairKind, TORSOS, type TorsoKind, foreArmGeometry, headGeometry, packGeometry, shinGeometry, thighGeometry, upperArmGeometry } from './bodyKit';
import { type People, Rig, finish } from '../people/People';
import type { Act, Cast } from '../people/cast';
import { HEAD_SCALE, HEAD_UP, JOINT, SHOULDER } from '../people/skeleton';
import { applyLook } from './look';
import { reachArm } from './reach';
import type { Extra } from './wardrobe';

/** What someone looks like. Tiles are names from src/map/tiles.ts; colours are sRGB hex. */
export interface Outfit {
  torso: TorsoKind;
  torsoTile: string;
  armTile: string;
  legTile: string;
  faceTile: string;
  hair: HairKind;
  hairTile: string;
  top: number;
  arms: number;
  legs: number;
  hairColor: number;
  skin: number;
  pack: number | null;
  packTile?: string;
  packScale?: number;
  /** Something carried (drawn by PedView). */
  extra?: Extra;
  /** Wardrobe recipe it came from. */
  recipe?: string;
  /** Face hidden in a balaclava (the snatcher): drawn finely as a knitted shell, not a face. */
  mask?: boolean;
  /** Shoulder-width and overall scale. */
  build: number;
  height: number;
}

/** Joint angles in radians. Positive swings a limb forward; knees bend negative, elbows positive. */
/** The old arm is thinner at the top than the sculpted sleeve: this much further out (m) and their outsides meet. */
const FAR_SHOULDER = 0.012;

/**
 * GFX-MAP, step 62: the tile an old figure's torso wears where it stands in for a sculpted one far off. The old denim jacket
 * and office shirt hang open over white, the coat has an orange scarf and the kurta gold braid; the sculpted ones have
 * none of that, so theirs is plain cloth (the scarf's tile).
 */
export const farTorso = (tile: string): string => (PLAIN.has(tile) ? 'fig_hijab' : tile);
const PLAIN: ReadonlySet<string> = new Set(['fig_denim', 'fig_blouse', 'fig_coat', 'fig_kurta']);

export interface Pose {
  /** Height of the hip joint above the base. */
  hip: number;
  /** Torso lean (positive = forward) and twist. */
  lean: number;
  twist: number;
  nod: number;
  thighL: number;
  thighR: number;
  kneeL: number;
  kneeR: number;
  armL: number;
  armR: number;
  elbowL: number;
  elbowR: number;
  /** Arms held away from the body. */
  spread: number;
  /** Legs apart (riders). */
  straddle: number;
  /** The left leg out to the ground beside a stopped ride: how far (0 to 1), and its angle there (rad). */
  plant: number;
  plantOut: number;
  /** On the phone: the arm (both, when filming) goes to it, whatever `armR` says. */
  hold: Hold | null;
}

export type Hold = keyof typeof PED_MODEL.phoneHold;

export function blankPose(): Pose {
  return { hip: BODY.hip, lean: 0, twist: 0, nod: 0, thighL: 0, thighR: 0, kneeL: 0, kneeR: 0, armL: 0, armR: 0, elbowL: 0.15, elbowR: 0.15, spread: 0.08, straddle: 0, plant: 0, plantOut: 0, hold: null };
}

const SIDES = 8;

/** One instanced part with a per-instance tile, garment tint and skin tone. */
class Pool {
  readonly mesh: THREE.InstancedMesh;
  private readonly layer: THREE.InstancedBufferAttribute;
  private readonly tint: THREE.InstancedBufferAttribute;
  private readonly skin: THREE.InstancedBufferAttribute;
  private n = 0;

  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, readonly capacity: number, name: string) {
    this.layer = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    this.skin = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    for (const a of [this.layer, this.tint, this.skin]) a.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aLayer', this.layer);
    geometry.setAttribute('aTint', this.tint);
    geometry.setAttribute('aSkin', this.skin);
    this.mesh = new THREE.InstancedMesh(geometry, material, capacity);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false; // instances are spread around the player
    this.mesh.name = name;
  }
  begin(): void {
    this.n = 0;
  }
  add(m: THREE.Matrix4, layer: number, tint: THREE.Color, skin: THREE.Color): void {
    if (this.n >= this.capacity) return;
    const i = this.n++;
    this.mesh.setMatrixAt(i, m);
    this.layer.setX(i, layer);
    this.tint.setXYZ(i, tint.r, tint.g, tint.b);
    this.skin.setXYZ(i, skin.r, skin.g, skin.b);
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.layer.needsUpdate = this.tint.needsUpdate = this.skin.needsUpdate = true;
  }
}

/**
 * Draws any number of people with one instanced mesh per body part. Nothing is skinned: limbs are rigid
 * two-piece parts posed here from joint angles.
 */
export class Figures {
  readonly root = new THREE.Group();
  /** Draws whoever is near the camera finely, if there. */
  people: People | null = null;
  /** PEOPLE-REAL: draws whoever comes with an `Act` from recorded motion, near or far, if there. */
  cast: Cast | null = null;
  /** The last added figure was one of them: a phone goes in their own hand (`cast.phoneAt`). */
  real = false;
  private readonly rig = new Rig();
  /** Right forearm of the last added figure (shopping hangs from it). */
  readonly rightHand = new THREE.Matrix4();

  private readonly torsos: Record<TorsoKind, Pool>;
  private readonly hairs: Record<HairKind, Pool>;
  private readonly head: Pool;
  private readonly thigh: Pool;
  private readonly shin: Pool;
  private readonly upper: Pool;
  private readonly fore: Pool;
  private readonly pack: Pool;
  private readonly all: Pool[] = [];

  private readonly pelvis = new THREE.Matrix4();
  /** Chest and head of the last added figure (a phone goes there). */
  readonly chest = new THREE.Matrix4();
  readonly headAt = new THREE.Matrix4();
  private readonly shoulder = new THREE.Vector3();
  private readonly palm = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly upperAt = new THREE.Matrix4();
  private readonly foreAt = new THREE.Matrix4();
  private readonly limb = new THREE.Matrix4();
  private readonly out = new THREE.Matrix4();
  private readonly tmp = new THREE.Matrix4();
  private readonly tint = new THREE.Color();
  private readonly skin = new THREE.Color();

  constructor(capacity: number) {
    const material = applyLook(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), { tiled: true, figure: true, fade: LOOK.figureFade });
    const pool = (g: THREE.BufferGeometry, n: number, name: string): Pool => {
      const p = new Pool(g, material, n, `figure_${name}`);
      this.all.push(p);
      this.root.add(p.mesh);
      return p;
    };
    // The tile in the geometry is a placeholder: instances choose their own.
    const t = 'fig_hoodie';
    this.torsos = Object.fromEntries((Object.keys(TORSOS) as TorsoKind[]).map((k) => [k, pool(TORSOS[k](SIDES, t), capacity, k)])) as Record<TorsoKind, Pool>;
    this.hairs = Object.fromEntries((Object.keys(HAIRS) as HairKind[]).map((k) => [k, pool(HAIRS[k](SIDES, t), capacity, k)])) as Record<HairKind, Pool>;
    this.head = pool(headGeometry(SIDES, t), capacity, 'head');
    this.thigh = pool(thighGeometry(SIDES, t), capacity * 2, 'thigh');
    this.shin = pool(shinGeometry(SIDES, t), capacity * 2, 'shin');
    this.upper = pool(upperArmGeometry(SIDES, t), capacity * 2, 'upper_arm');
    this.fore = pool(foreArmGeometry(SIDES, t), capacity * 2, 'fore_arm');
    this.pack = pool(packGeometry(t), capacity, 'pack');
    this.root.name = 'figures';
  }

  begin(): void {
    for (const p of this.all) p.begin();
    this.people?.begin();
    this.cast?.begin();
  }
  end(): void {
    for (const p of this.all) p.end();
    this.people?.end();
    this.cast?.end();
  }

  /** `base` puts the feet on the ground facing the right way. */
  add(base: THREE.Matrix4, o: Outfit, p: Pose, act: Act | null = null): void {
    const { tmp, out } = this;
    const skin = this.skin.set(o.skin);
    const real = act !== null && this.cast !== null && this.cast.wants(o, base);
    this.real = real;
    const fine = !real && this.people !== null && this.people.wants(o, base) ? this.people : null;
    const at = real ? this.rig.at : fine?.rig.at;

    this.pelvis.copy(base).multiply(tmp.makeScale(o.height, o.height, o.height)).multiply(tmp.makeTranslation(0, p.hip, 0));
    this.chest.copy(this.pelvis);
    if (p.twist !== 0) this.chest.multiply(tmp.makeRotationY(p.twist));
    if (p.lean !== 0) this.chest.multiply(tmp.makeRotationX(-p.lean));

    out.copy(this.chest).multiply(tmp.makeScale(o.build, 1, o.build));
    if (at) {
      at[JOINT.chest]!.copy(out);
      at[JOINT.pelvis]!.copy(this.pelvis).multiply(tmp.makeRotationX(-p.lean * 0.35)).multiply(tmp.makeScale(o.build, 1, o.build));
    } else this.torsos[o.torso].add(out, tileLayer(this.people ? farTorso(o.torsoTile) : o.torsoTile), this.tint.set(o.top), skin);
    if (o.pack !== null) {
      const k = o.packScale ?? 1;
      if (k !== 1) out.multiply(tmp.makeScale(k, k, k)).multiply(tmp.makeTranslation(0, -0.08, -0.04));
    }
    if (o.pack !== null && !at) this.pack.add(out, tileLayer(o.packTile ?? 'fig_pack'), this.tint.set(o.pack), skin);

    const headUp = at ? HEAD_UP : BODY.head;
    const half = at ? SHOULDER[0] : this.people ? SHOULDER[0] + FAR_SHOULDER : BODY.shoulderHalf;
    const shoulderY = at ? SHOULDER[1] - BODY.hip : BODY.shoulder;
    out.copy(this.chest).multiply(tmp.makeTranslation(0, headUp, 0));
    out.multiply(tmp.makeRotationX(-(p.nod - p.lean * 0.8)));
    this.headAt.copy(out);
    if (at) at[JOINT.head]!.copy(out).multiply(tmp.makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE));
    else {
      this.head.add(out, tileLayer(o.faceTile), this.tint.set(o.skin), skin);
      this.hairs[o.hair].add(out, tileLayer(o.hairTile), this.tint.set(o.hairColor), skin);
    }

    const legLayer = tileLayer(o.legTile);
    for (const s of [-1, 1] as const) {
      const out = s < 0 ? p.plant : 0;
      const thigh = (s < 0 ? p.thighL : p.thighR) * (1 - out);
      const knee = (s < 0 ? p.kneeL : p.kneeR) * (1 - out);
      const apart = p.straddle + (p.plantOut - p.straddle) * out;
      this.limb.copy(this.pelvis).multiply(tmp.makeTranslation(s * BODY.hipHalf, 0, 0));
      if (apart !== 0) this.limb.multiply(tmp.makeRotationZ(s * apart));
      this.limb.multiply(tmp.makeRotationX(thigh));
      if (at) at[s < 0 ? JOINT.thighL : JOINT.thighR]!.copy(this.limb);
      else this.thigh.add(this.limb, legLayer, this.tint.set(o.legs), skin);
      this.limb.multiply(tmp.makeTranslation(0, -BODY.thigh, 0)).multiply(tmp.makeRotationX(knee));
      if (at) at[s < 0 ? JOINT.shinL : JOINT.shinR]!.copy(this.limb);
      else this.shin.add(this.limb, legLayer, this.tint, skin);
    }

    const armLayer = tileLayer(o.armTile);
    for (const s of [-1, 1] as const) {
      const arm = s < 0 ? p.armL : p.armR;
      const elbow = s < 0 ? p.elbowL : p.elbowR;
      if (p.hold !== null && (s > 0 || p.hold === 'film')) {
        const h = PED_MODEL.phoneHold[p.hold];
        this.shoulder.set(s * half * o.build, shoulderY, 0);
        this.palm.set(s * h.palm[0], h.palm[1], h.palm[2]);
        // The ear moves with the head.
        if (p.hold === 'ear') {
          this.palm.applyMatrix4(tmp.makeRotationX(-(p.nod - p.lean * 0.8)));
          this.palm.y += headUp;
        }
        this.pole.set(s * h.pole[0], h.pole[1], h.pole[2]);
        reachArm(this.shoulder, this.palm, this.pole, BODY.upperArm, BODY.foreArm + BODY.grip, this.upperAt, this.foreAt);
        this.limb.copy(this.chest).multiply(this.upperAt);
        if (at) at[s < 0 ? JOINT.upperL : JOINT.upperR]!.copy(this.limb);
        else this.upper.add(this.limb, armLayer, this.tint.set(o.arms), skin);
        this.limb.copy(this.chest).multiply(this.foreAt);
        if (at) at[s < 0 ? JOINT.foreL : JOINT.foreR]!.copy(this.limb);
        else this.fore.add(this.limb, armLayer, this.tint, skin);
        if (s > 0) this.rightHand.copy(this.limb);
        continue;
      }
      this.limb.copy(this.chest).multiply(tmp.makeTranslation(s * half * o.build, shoulderY, 0));
      this.limb.multiply(tmp.makeRotationZ(s * p.spread)).multiply(tmp.makeRotationX(arm));
      if (at) at[s < 0 ? JOINT.upperL : JOINT.upperR]!.copy(this.limb);
      else this.upper.add(this.limb, armLayer, this.tint.set(o.arms), skin);
      this.limb.multiply(tmp.makeTranslation(0, -BODY.upperArm, 0)).multiply(tmp.makeRotationX(elbow));
      if (at) at[s < 0 ? JOINT.foreL : JOINT.foreR]!.copy(this.limb);
      else this.fore.add(this.limb, armLayer, this.tint, skin);
      if (s > 0) this.rightHand.copy(this.limb);
    }
    if (real) {
      this.cast!.add(base, o, act!, p, this.rig.at);
      this.rightHand.copy(this.cast!.rightHand);
    } else if (fine) {
      finish(fine.rig, p.kneeL * (1 - p.plant), p.kneeR, p.thighL * (1 - p.plant), p.thighR, tmp);
      fine.draw(o, p.hold === 'film', p.hold !== null);
    }
  }
}
