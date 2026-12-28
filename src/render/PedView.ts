import * as THREE from 'three';
import { cueGem, cueStone } from './cue';
import { EFFECTS, LOOK, PED_MODEL, SNATCH, SAID } from '../config';
import type { Ped } from '../sim/Pedestrians';
import { blankAct } from '../people/cast';
import { BODY } from './bodyKit';
import { type Figures, type Outfit, blankPose } from './Figures';
import { type Shadows, coronaUniforms } from './Effects';
import { lampLit } from './lampMap';
import { applyLook } from './look';
import { dogGeometry } from './PoliceView';
import { HeldThings } from './heldThings';
import { CAMERA_APP, CASES, phoneBody, phoneCase, phoneGlow, phoneScreen } from './phone';
import { type Extra, pedOutfit } from './wardrobe';

const M = PED_MODEL;

/**
 * Poses the pedestrian pool into the shared figure renderer: a two-piece walk cycle computed from the sim's
 * phase, plus phones, contact shadows and the debug highlight. Nothing is skinned.
 */
/** 0 to 1, slow at both ends. */
function ease(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

export class PedView {
  readonly root = new THREE.Group();
  /** Debug: beams over phone users and a ring at snatch range. */
  highlight = false;

  /** Their screens; the phones themselves, which are where the screens are; and what is on each. */
  private readonly phones: THREE.InstancedMesh;
  private readonly phoneBodies: THREE.InstancedMesh;
  private readonly held: HeldThings;
  private readonly apps: THREE.InstancedBufferAttribute;
  private readonly extras: THREE.InstancedMesh;
  private readonly dogs: THREE.InstancedMesh;
  /** Finer bags, and a finer dog, if there are any: shape by what is carried. */
  bags: Partial<Record<Extra, THREE.InstancedMesh>> = {};
  private readonly bagCount = new Map<Extra, number>();
  private readonly spot = new THREE.Vector3();
  private readonly extraColor = new THREE.Color();
  private extraCount = 0;
  private readonly beams: THREE.InstancedMesh;
  /** FB-1211-3: a diamond over everyone who can be robbed; and a white one, bigger, over the one in reach. */
  private readonly cues: THREE.InstancedMesh;
  private readonly targetCue: THREE.Mesh;
  private clock = 0;
  private readonly ring: THREE.LineLoop;
  private readonly outfits: Outfit[] = [];
  private readonly looks: number[] = [];
  private readonly pose = blankPose();
  private readonly act = blankAct();
  private readonly base = new THREE.Matrix4();
  private readonly tmp = new THREE.Matrix4();
  private readonly out = new THREE.Matrix4();
  private readonly euler = new THREE.Euler();
  private readonly view = new THREE.Frustum();
  private readonly body = new THREE.Sphere(new THREE.Vector3(), PED_MODEL.cullRadius);

  constructor(
    private readonly count: number,
    private readonly figures: Figures,
    private readonly shadows: Shadows,
  ) {
    const make = (geometry: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.frustumCulled = false; // instances are spread around the player; culling the origin would hide them
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.count = 0;
      this.root.add(mesh);
      return mesh;
    };
    const box = new THREE.BoxGeometry(1, 1, 1);
    const screen = phoneScreen(0);
    this.phones = make(screen, phoneGlow(0xffffff, true));
    this.apps = new THREE.InstancedBufferAttribute(new Float32Array(this.phones.instanceMatrix.count), 1);
    screen.setAttribute('aApp', this.apps);
    this.phoneBodies = make(phoneBody(), phoneCase());
    this.phoneBodies.instanceMatrix = this.phones.instanceMatrix;
    this.phoneBodies.setColorAt(0, this.extraColor.set(0xffffff));
    this.phones.setColorAt(0, this.extraColor.set(M.phoneColor));
    this.extras = make(box, lampLit(applyLook(new THREE.MeshLambertMaterial(), { fade: LOOK.figureFade })));
    this.extras.setColorAt(0, this.extraColor.set(0xffffff));
    this.dogs = make(dogGeometry(false).scale(0.52, 0.52, 0.52), applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, fade: LOOK.figureFade }));
    this.beams = make(box, applyLook(new THREE.MeshBasicMaterial({ color: M.highlightColor, transparent: true, opacity: 0.55, depthWrite: false })));
    const diamond = cueGem();
    this.cues = make(diamond, cueStone());
    this.cues.setColorAt(0, this.extraColor.set(0xffffff));
    this.cues.renderOrder = 2;
    this.cues.name = 'cues';
    this.targetCue = new THREE.Mesh(diamond, applyLook(new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, fog: false })));
    this.targetCue.visible = false;
    this.targetCue.name = 'cue_target';
    this.root.add(this.targetCue);

    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 32; i++) pts.push(new THREE.Vector3(Math.sin((i / 32) * Math.PI * 2) * SNATCH.range, 0.3, Math.cos((i / 32) * Math.PI * 2) * SNATCH.range));
    this.ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: M.highlightColor }));
    this.ring.visible = false;
    this.root.add(this.ring);
    this.root.name = 'pedestrians';
    this.held = new HeldThings(this.root, 48, ['camera', 'map']);
  }

  private outfit(i: number, look: number): Outfit {
    if (this.looks[i] !== look) {
      this.looks[i] = look;
      this.outfits[i] = pedOutfit(look);
    }
    return this.outfits[i]!;
  }

  /** A box hanging from (or held in) the right hand, or against the chest. */
  private carry(m: THREE.Matrix4, color: number, y: number, z: number, w: number, h: number, d: number): void {
    if (this.extraCount >= this.count) return;
    this.out.copy(m).multiply(this.tmp.makeTranslation(0, y, z)).multiply(this.tmp.makeScale(w, h, d));
    this.extras.setMatrixAt(this.extraCount, this.out);
    this.extras.setColorAt(this.extraCount++, this.extraColor.set(color));
  }

  /** Hang a bag straight down from the hand, if there is a fine one of that sort. */
  private hang(kind: Extra | undefined, hand: THREE.Matrix4, heading: number): boolean {
    const mesh = kind ? this.bags[kind] : undefined;
    if (!mesh || !kind) return false;
    const i = this.bagCount.get(kind) ?? 0;
    if (i >= mesh.instanceMatrix.count) return false;
    this.spot.set(0, -0.33, 0).applyMatrix4(hand);
    mesh.setMatrixAt(i, this.out.makeRotationY(-heading).setPosition(this.spot));
    this.bagCount.set(kind, i + 1);
    return true;
  }

  /** Call between `figures.begin()` and `figures.end()`, with the camera already where it will be drawn from. */
  update(peds: readonly Ped[], alpha: number, bikeX: number, bikeY: number, bikeZ: number, camera: THREE.Camera, target = -1, dt = 0): void {
    this.clock += dt;
    const C = M.cue;
    let cues = 0;
    this.targetCue.visible = false;
    camera.updateMatrixWorld();
    this.view.setFromProjectionMatrix(this.tmp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const { pose, tmp, out } = this;
    const reach = LOOK.figureFade.to;
    let phones = 0;
    this.held.begin();
    let beams = 0;
    let dogs = 0;
    this.extraCount = 0;
    this.bagCount.clear();
    const n = Math.min(peds.length, this.count);
    for (let i = 0; i < n; i++) {
      const p = peds[i]!;
      if (!p.active) continue;
      const x = p.px + (p.x - p.px) * alpha;
      const y = p.py + (p.y - p.py) * alpha;
      const z = p.pz + (p.z - p.pz) * alpha;
      if (Math.hypot(x - bikeX, z - bikeZ) > reach + 10) continue;
      const o = this.outfit(i, p.look);
      // Nobody behind the camera is drawn: they are instances, so nothing else leaves them out.
      this.body.center.set(x, y + 0.9, z);
      if (!this.highlight && !this.view.intersectsSphere(this.body)) continue;
      let dh = p.heading - p.pheading;
      if (dh > Math.PI) dh -= Math.PI * 2;
      if (dh < -Math.PI) dh += Math.PI * 2;
      const heading = p.pheading + dh * alpha;

      // Base: position, facing (compass -> Three), and the stumble (tips forward onto the floor).
      this.base.makeTranslation(x, y, z);
      this.base.multiply(tmp.makeRotationY(-heading));
      if (p.down > 0.01) this.base.multiply(tmp.makeTranslation(0, 0.1 * p.down, 0)).multiply(tmp.makeRotationX(-p.down * M.knockTilt));

      // GFX-LIFE: a step aside is walked too, so the legs go by its ground speed as well.
      const moving = Math.min(1, (p.speed + p.shift) / 1.2);
      const swing = Math.sin(p.phase) * moving;
      const cos = Math.cos(p.phase) * moving;
      const alarmed = p.state === 'alarmed' && p.flinch === 0;
      const flinch = p.state === 'alarmed' ? p.flinch : 0;
      const usingPhone = p.state === 'using_phone';
      // A street act's audience films it, screens up (STAGE-DIALS).
      const filming = p.state === 'film' || (usingPhone && p.watch >= 0 && !p.queue && p.speed < 0.3);
      const charging = p.state === 'chase';

      pose.hip = BODY.hip - 0.012 * moving - Math.abs(swing) * 0.03;
      pose.lean = charging ? 0.28 : alarmed ? 0.18 : usingPhone ? 0.08 : 0.03 * moving;
      pose.twist = -swing * 0.12;
      // Either talking into it or reading it: by where they are in the pool, which has nothing to do with who they are.
      pose.hold = filming ? 'film' : !usingPhone ? null : i % 10 < M.phoneCallers ? 'ear' : 'screen';
      pose.nod = pose.hold === 'screen' ? M.phoneNod : pose.hold === 'ear' ? M.callTilt : 0;
      const stride = M.legSwing * (o.torso === 'robe' ? 0.42 : o.torso === 'dress' ? 0.75 : 1);
      pose.thighL = swing * stride;
      pose.thighR = -swing * stride;
      // The knee folds while that leg swings through from behind.
      pose.kneeL = -Math.max(0, cos) * M.kneeBend - 0.06;
      pose.kneeR = -Math.max(0, -cos) * M.kneeBend - 0.06;
      pose.armL = alarmed ? M.alarmedArm + swing * 0.3 : charging ? -swing * 1.1 : -swing * M.armSwing;
      pose.armR = alarmed ? M.alarmedArm - swing * 0.3 : charging ? 1.2 + swing * 0.4 : swing * M.armSwing;
      pose.elbowL = alarmed ? 0.4 : charging ? 1.3 : 0.2 + Math.max(0, -swing) * 0.3;
      pose.elbowR = alarmed ? 0.4 : charging ? 0.5 : 0.2 + Math.max(0, swing) * 0.3;
      pose.spread = alarmed ? 0.35 : 0.09;
      // GFX-LIFE: a shoulder turned to pass somebody head-on.
      pose.twist += p.turn * PED_MODEL.round.shoulder;
      if (p.brush > 0 && p.state !== 'knocked') {
        // GFX-LIFE: the body follows the bike as far as it comfortably turns.
        let to = Math.atan2(p.gazeX - x, -(p.gazeZ - z)) - heading;
        to = Math.atan2(Math.sin(to), Math.cos(to));
        const B = PED_MODEL.brush;
        pose.twist += Math.max(-B.turn, Math.min(B.turn, to)) * B.share;
        if (p.brush === 2) {
          // Drawn in: shoulders up, elbows tucked.
          pose.spread = 0.02;
          pose.elbowL = pose.elbowR = 0.7;
          pose.lean -= 0.04;
        }
      }
      if (p.robbed >= 0 && p.state !== 'knocked') {
        // GFX-LIFE: the empty hand, then up, then the point. The line is said on the point (`SAID.robbed`).
        const R = SAID.robbed;
        const H = PED_MODEL.robbed;
        const hand = ease(p.robbed / R.handIn) * (1 - ease((p.robbed - R.look) / (R.point - R.look)));
        const point = ease((p.robbed - R.look) / (R.point - R.look));
        pose.armR += (H.hand.arm - pose.armR) * hand + (H.point.arm - pose.armR) * point;
        pose.elbowR += (H.hand.elbow - pose.elbowR) * hand + (H.point.elbow - pose.elbowR) * point;
        pose.nod += H.hand.nod * hand;
        pose.lean += H.point.lean * point;
        pose.hold = null;
      } else if (p.act > 0 && p.actIn <= 0 && p.brush === 0 && p.state !== 'knocked') {
        // GFX-LIFE: something small and wordless near a snatch, eased in and out.
        const A = PED_MODEL.gawk;
        const w = ease(Math.min(p.actAge, p.actT) * A.ease);
        let to = Math.atan2(p.gazeX - x, -(p.gazeZ - z)) - heading;
        to = Math.atan2(Math.sin(to), Math.cos(to));
        const B = PED_MODEL.brush;
        if (p.act !== 4) pose.twist += Math.max(-B.turn, Math.min(B.turn, to)) * B.share * w;
        if (p.act === 2) pose.lean += A.back * w;
        else if (p.act === 3) {
          pose.armL += (A.mouth.arm - pose.armL) * w;
          pose.elbowL += (A.mouth.elbow - pose.elbowL) * w;
        } else if (p.act === 4) {
          pose.armL += (A.pocket.arm - pose.armL) * w;
          pose.elbowL += (A.pocket.elbow - pose.elbowL) * w;
          pose.nod += A.pocket.nod * w;
        }
      }
      if (flinch === 1) {
        // Frozen, hands half up.
        pose.armL = pose.armR = 0.9;
        pose.elbowL = pose.elbowR = 1.5;
      } else if (flinch === 2) {
        // That one, officer.
        pose.armR = 1.5;
        pose.elbowR = 0.05;
        pose.lean = 0.06;
      } else if (flinch === 4) {
        // GFX-LIFE: stepped clear, one arm thrown up after the rider, leaning back from where the bike was.
        const J = PED_MODEL.brush.jump;
        pose.armR = J.arm;
        pose.elbowR = J.elbow;
        pose.armL = -0.3 + swing * 0.3;
        pose.elbowL = 0.5;
        pose.lean = J.lean;
        pose.spread = 0.3;
      } else if (flinch === 3) {
        // Ducked, hands over the head.
        pose.hip -= 0.24;
        pose.thighL = pose.thighR = 0.9;
        pose.kneeL = pose.kneeR = -1.5;
        pose.lean = 0.55;
        pose.armL = pose.armR = 2.4;
        pose.elbowL = pose.elbowR = 1.9;
      }
      if (p.kneel > 0.01) {
        // FB-1211-19: up on the knees, hands on the thighs, before standing.
        const K = M.kneel;
        const k = p.kneel;
        pose.hip -= K.drop * k;
        pose.thighL += (K.thigh - pose.thighL) * k;
        pose.thighR += (K.thigh - pose.thighR) * k;
        pose.kneeL += (K.knee - pose.kneeL) * k;
        pose.kneeR += (K.knee - pose.kneeR) * k;
        pose.armL += (K.arm - pose.armL) * k;
        pose.armR += (K.arm - pose.armR) * k;
        pose.elbowL += (K.elbow - pose.elbowL) * k;
        pose.elbowR += (K.elbow - pose.elbowR) * k;
        pose.nod = K.nod * k;
      }
      const free = !usingPhone && !alarmed && flinch === 0 && !filming && !charging && p.state !== 'knocked';
      if (free && o.extra === 'map') {
        // Held open in both hands, and read on the way.
        pose.armL = pose.armR = 0.55;
        pose.elbowL = pose.elbowR = 1.05;
        pose.spread = 0.04;
        pose.nod = 0.4;
      }
      // PEOPLE-REAL: how much of that pose is laid over recorded motion.
      const act = this.act;
      const robbed = p.robbed >= 0 && p.state !== 'knocked';
      const gawk = !robbed && p.act > 0 && p.actIn <= 0 && p.brush === 0 && p.state !== 'knocked';
      act.dt = dt;
      act.speed = p.speed + p.shift;
      act.phase = p.phase;
      act.hold = pose.hold === 'film' ? null : pose.hold;
      act.armR = pose.hold === 'film' || robbed || flinch > 0 || p.kneel > 0.01 ? 1 : 0;
      act.armL = pose.hold === 'film' || flinch === 1 || flinch >= 3 || p.kneel > 0.01 || (gawk && p.act >= 3) ? 1 : 0;
      act.legs = flinch === 3 ? 1 : p.kneel;
      act.twist = pose.twist + swing * 0.12;
      act.lean = flinch === 3 || flinch === 4 || gawk || robbed ? pose.lean : 0;
      act.nod = pose.hold === null ? pose.nod : 0;
      if (free && o.extra === 'map') {
        act.armL = act.armR = 1;
        act.nod = pose.nod;
      }
      this.figures.add(this.base, o, pose, act);

      this.shadows.add(x, y, z, heading, EFFECTS.shadow.ped, EFFECTS.shadow.ped);

      // Things people carry. A phone or a fright takes priority over the shopping.
      if (free) {
        const hand = this.figures.rightHand;
        if (this.hang(o.extra, hand, heading)) {
          // Drawn finely.
        } else if (o.extra === 'briefcase') this.carry(hand, 0x2a1d16, -0.5, 0, 0.09, 0.28, 0.4);
        else if (o.extra === 'tote') this.carry(hand, 0xd8cdb4, -0.52, 0, 0.1, 0.36, 0.32);
        else if (o.extra === 'shopping') this.carry(hand, 0x8a6a48, -0.52, 0, 0.16, 0.34, 0.28);
        else if (o.extra === 'camera') this.held.inHand('camera', hand, heading);
        else if (o.extra === 'map') this.held.inHand('map', hand, heading);
      }
      if (o.extra === 'dog' && p.state !== 'knocked') {
        out.copy(this.base).multiply(tmp.makeTranslation(0.5, Math.abs(Math.sin(p.phase * 2)) * 0.03 * moving, -0.55));
        const fine = this.bags.dog;
        const at = this.bagCount.get('dog') ?? 0;
        if (fine && at < fine.instanceMatrix.count) {
          fine.setMatrixAt(at, out);
          this.bagCount.set('dog', at + 1);
        } else this.dogs.setMatrixAt(dogs++, out);
      }

      // The phone: a small glowing slab against the ear, under the nose, or up in front of the eyes. Never offered to anyone.
      if (pose.hold !== null && (p.hasPhone || filming)) {
        const h = M.phoneHold[pose.hold];
        // PEOPLE-REAL: in their own hand, its screen out of the palm.
        if (this.figures.real && pose.hold !== 'film') out.copy(this.figures.cast!.phoneAt);
        else {
          out.copy(pose.hold === 'ear' ? this.figures.headAt : this.figures.chest).multiply(tmp.makeTranslation(h.phone[0], h.phone[1], h.phone[2]));
          out.multiply(tmp.makeRotationFromEuler(this.euler.set(h.turn[0], h.turn[1], h.turn[2])));
          // Its screen to the cheek, or to the eyes.
          if (h.flat === 'x') out.multiply(tmp.makeRotationY(-Math.PI / 2));
        }
        this.phoneBodies.setColorAt(phones, this.extraColor.set(CASES[i % CASES.length]!));
        this.apps.setX(phones, filming ? CAMERA_APP : i % CAMERA_APP);
        this.phones.setColorAt(phones, this.extraColor.set(filming ? M.phoneColor : M.tierColors[p.tier]));
        this.phones.setMatrixAt(phones++, out);
        const night = coronaUniforms.uLamps.value;
        if (night > 0.02) (this.figures.real ? this.figures.cast : this.figures.people)?.screen(o, out, this.extraColor, night);
      }
      if (usingPhone && Math.hypot(x - bikeX, z - bikeZ) < C.range) {
        const far = Math.hypot(x - camera.position.x, z - camera.position.z);
        const k = (i === target ? C.target : 1) * (1 + Math.max(0, far / C.near - 1) * C.grow);
        const bob = Math.sin(this.clock * C.rate + i) * C.bob;
        out.makeTranslation(x, y + C.above + bob + (k - 1) * C.size[1] * 0.5, z)
          .multiply(tmp.makeRotationY(this.clock * C.spin + i))
          .multiply(tmp.makeScale(C.size[0] * k, C.size[1] * k, C.size[2] * k));
        this.cues.setColorAt(cues, this.extraColor.set(M.tierColors[p.tier]));
        this.cues.setMatrixAt(cues++, out);
        if (i === target) {
          this.targetCue.matrixAutoUpdate = false;
          this.targetCue.matrix.copy(out).multiply(tmp.makeScale(C.edge, C.edge, C.edge));
          this.targetCue.visible = true;
        }
      }
      if (this.highlight && usingPhone) {
        out.makeTranslation(x, y + 3.4, z).multiply(tmp.makeScale(0.18, 3, 0.18));
        this.beams.setMatrixAt(beams++, out);
      }
    }

    this.held.end();
    if (this.phones.instanceColor) this.phones.instanceColor.needsUpdate = true;
    if (this.phoneBodies.instanceColor) this.phoneBodies.instanceColor.needsUpdate = true;
    this.apps.needsUpdate = true;
    if (this.extras.instanceColor) this.extras.instanceColor.needsUpdate = true;
    if (this.cues.instanceColor) this.cues.instanceColor.needsUpdate = true;
    for (const [mesh, used] of [[this.phones, phones], [this.phoneBodies, phones], [this.beams, beams], [this.cues, cues], [this.extras, this.extraCount], [this.dogs, dogs]] as const) {
      mesh.count = used;
      mesh.visible = used > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const [kind, mesh] of Object.entries(this.bags)) {
      mesh.count = this.bagCount.get(kind as Extra) ?? 0;
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.ring.visible = this.highlight;
    this.ring.position.set(bikeX, bikeY, bikeZ);
  }
}
