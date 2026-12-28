import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GFX } from '../config';
import { type Rig } from '../people/People';
import { cup, pint } from './drinks';
import { JOINT } from '../people/skeleton';

/** GFX-MAP, step 113: what those in the shops and at the tables outside drink from: a cup and a pint, one draw each for everybody. */
export type Drink = 'cup' | 'pint' | 'blade' | 'broom' | 'accordion';
/** Step 387: and what stands by them on the ground. */
export type Thing = Drink | 'bucket' | 'barrow' | 'case';

const OUT = new THREE.Matrix4();
const TIP = new THREE.Matrix4();
const AT = new THREE.Vector3();
/** In the closed right hand's own frame: against the palm, between the fingers and the thumb. */
const GRIP = [-0.042, -0.078, -0.012] as const;

/** Where the drink in somebody's right hand is: upright however the arm is held, and tipped `tip` rad to the mouth. `base`: where they stand. */
export function inHand(rig: Rig, base: THREE.Matrix4, tip: number): THREE.Matrix4 {
  AT.set(...GRIP).applyMatrix4(rig.at[JOINT.handR]!);
  return OUT.extractRotation(base).multiply(TIP.makeRotationX(tip)).setPosition(AT);
}

/** The same for somebody the cast draws: `hand` is `Cast.rightHand`. */
export function cupIn(hand: THREE.Matrix4, base: THREE.Matrix4, tip: number): THREE.Matrix4 {
  const [down, out] = GFX.cast.cup;
  AT.set(0, -down, -out).applyMatrix4(hand);
  return OUT.extractRotation(base).multiply(TIP.makeRotationX(tip)).setPosition(AT);
}

const FOOT = new THREE.Vector3();
const ALONG = new THREE.Vector3();
const SIDE = new THREE.Vector3();
const FACE = new THREE.Vector3();
/** Step 390: a broom held at `hand`: its head on the ground before them, `side` (-1..1) of the middle and `up` (0..1) off the ground, its shaft through the hand. */
export function broomIn(hand: THREE.Vector3, base: THREE.Matrix4, side: number, up = 0): THREE.Matrix4 {
  FOOT.set(-0.42 + side * 0.28, 0.012 + up * 0.05, -0.85 + Math.abs(side) * 0.06).applyMatrix4(base);
  ALONG.copy(hand).sub(FOOT).normalize();
  SIDE.setFromMatrixColumn(base, 0);
  SIDE.addScaledVector(ALONG, -SIDE.dot(ALONG)).normalize();
  FACE.crossVectors(SIDE, ALONG);
  return OUT.makeBasis(SIDE, ALONG, FACE).setPosition(FOOT);
}

const dyed = (g: THREE.BufferGeometry, color: number): THREE.BufferGeometry => {
  const c = new THREE.Color(color);
  const n = g.getAttribute('position').count;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [c.r, c.g, c.b][i % 3]!), 3));
  return g;
};
/** Step 558: a shovel's head, its socket at 0 and its mouth up +y, hollow to -z. It was a flat card, and looked from the street like a notice nobody had written. */
export const shovel = (): THREE.BufferGeometry[] => {
  const [STEEL, WORN, DARK] = [0x5f666a, 0xa9afb2, 0x33383b];
  const pan = new THREE.Shape([[-0.03, 0], [0.03, 0], [0.1, 0.045], [0.125, 0.09], [0.135, 0.3], [-0.135, 0.3], [-0.125, 0.09], [-0.1, 0.045]].map(([x, y]) => new THREE.Vector2(x, y)));
  return [
    dyed(new THREE.ShapeGeometry(pan), STEEL),
    dyed(new THREE.BoxGeometry(0.272, 0.022, 0.0075).translate(0, 0.3, 0.003), WORN),
    ...[-1, 1].map((s) => dyed(new THREE.BoxGeometry(0.007, 0.2, 0.05).rotateZ(s * -0.045).translate(s * 0.129, 0.19, -0.02), STEEL)),
    dyed(new THREE.BoxGeometry(0.2, 0.007, 0.04).translate(0, 0.055, -0.015), DARK),
    dyed(new THREE.CylinderGeometry(0.011, 0.02, 0.17, 8).translate(0, 0.04, 0.008), DARK),
  ];
};
const SHAPES: Record<Thing, () => THREE.BufferGeometry[]> = {
  cup,
  pint,
  // A window cleaner's: held upright, the rubber on the glass ahead (-z).
  blade: () => [
    dyed(new THREE.CylinderGeometry(0.013, 0.015, 0.2, 8).translate(0, -0.01, 0), 0x23262a),
    dyed(new THREE.CylinderGeometry(0.008, 0.008, 0.07, 6).rotateX(-0.9).translate(0, 0.11, -0.025), 0xb08a3c),
    dyed(new THREE.BoxGeometry(0.36, 0.022, 0.016).translate(0, 0.135, -0.05), 0xb08a3c),
    dyed(new THREE.BoxGeometry(0.37, 0.03, 0.005).translate(0, 0.15, -0.058), 0x15171a),
  ],
  // Its foot at 0, the shaft up +y; the bristles worn to one side.
  broom: () => [
    dyed(new THREE.CylinderGeometry(0.013, 0.014, 1.42, 8).translate(0, 0.79, 0), 0xc49a62),
    dyed(new THREE.BoxGeometry(0.44, 0.045, 0.065).translate(0, 0.095, 0), 0x8a5a2e),
    ...Array.from({ length: 11 }, (_, i) => dyed(new THREE.BoxGeometry(0.036, 0.085, 0.07).rotateX(0.12).rotateZ((i - 5) * 0.02).translate((i - 5) * 0.04, 0.04, 0), i % 2 ? 0x9c3b22 : 0x8a321c)),
  ],
  // Two bins on a frame with a pair of wheels, its handle to them (-z); a shovel and a spare broom on it.
  barrow: () => [
    ...[-0.2, 0.2].flatMap((x) => [
      dyed(new THREE.CylinderGeometry(0.19, 0.16, 0.66, 16).translate(x, 0.5, 0), 0x2f6f86),
      dyed(new THREE.TorusGeometry(0.192, 0.014, 6, 18).rotateX(Math.PI / 2).translate(x, 0.83, 0), 0x25586b),
      dyed(new THREE.CylinderGeometry(0.175, 0.175, 0.004, 16).translate(x, 0.79, 0), 0x15181a),
      dyed(new THREE.CylinderGeometry(0.1935, 0.186, 0.06, 16, 1, true).translate(x, 0.67, 0), 0xe4e2d8),
    ]),
    ...[[-0.05, 0.8, 0.05, 0xd8d4c8], [-0.24, 0.81, -0.05, 0xa9834f], [0.2, 0.8, 0.03, 0x8c9a3a], [0.13, 0.81, -0.06, 0xb8482e], [0.27, 0.8, -0.02, 0xa9834f]].map(([x, y, z, c]) => dyed(new THREE.SphereGeometry(0.06, 6, 4).scale(1.2, 0.5, 0.9).translate(x!, y!, z!), c!)),
    dyed(new THREE.BoxGeometry(0.86, 0.03, 0.4).translate(0, 0.15, 0), 0x3a3d40),
    ...[-1, 1].flatMap((s) => [
      dyed(new THREE.TorusGeometry(0.135, 0.028, 8, 18).rotateY(Math.PI / 2).translate(s * 0.46, 0.163, 0.05), 0x17181a),
      dyed(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 14).rotateZ(Math.PI / 2).translate(s * 0.46, 0.163, 0.05), 0xb9bcbd),
      dyed(new THREE.CylinderGeometry(0.013, 0.013, 0.95, 8).rotateX(-0.42).translate(s * 0.42, 0.6, -0.36), 0x3a3d40),
    ]),
    dyed(new THREE.CylinderGeometry(0.016, 0.016, 0.86, 8).rotateZ(Math.PI / 2).translate(0, 1.034, -0.553), 0x17181a),
    dyed(new THREE.CylinderGeometry(0.012, 0.012, 1.15, 8).rotateX(0.06).translate(0.02, 0.76, 0.2), 0xc49a62),
    ...shovel().map((g) => g.rotateX(0.06).translate(0.02, 1.27, 0.231)),
  ],
  // Step 405. About its middle, the keys to their right (+x) and the buttons to their left, its front to -z.
  accordion: () => [
    ...[-1, 1].flatMap((s) => [
      dyed(new THREE.BoxGeometry(0.085, 0.36, 0.17).translate(s * 0.145, 0, 0), 0x9a1f26),
      dyed(new THREE.BoxGeometry(0.087, 0.012, 0.172).translate(s * 0.145, 0.15, 0), 0xa07c34),
      dyed(new THREE.BoxGeometry(0.087, 0.012, 0.172).translate(s * 0.145, -0.15, 0), 0xa07c34),
      dyed(new THREE.BoxGeometry(0.05, 0.2, 0.006).translate(s * 0.145, 0, -0.087), 0xa07c34),
      // Over the shoulders.
      dyed(new THREE.BoxGeometry(0.036, 0.007, 0.2).rotateX(-0.3).translate(s * 0.145, 0.2, 0.14), 0x1c1a1a),
    ]),
    ...Array.from({ length: 9 }, (_, i) => dyed(new THREE.BoxGeometry(0.013, 0.345 - (i % 2) * 0.03, 0.155 - (i % 2) * 0.03).translate((i - 4) * 0.0235, 0, 0), i % 2 ? 0xe8dcc0 : 0x1c1a1e)),
    dyed(new THREE.BoxGeometry(0.03, 0.38, 0.055).translate(0.2, 0, -0.06), 0x141214),
    ...Array.from({ length: 13 }, (_, i) => dyed(new THREE.BoxGeometry(0.03, 0.025, 0.05).translate(0.204, (i - 6) * 0.0285, -0.075), 0xcfc8b6)),
    ...Array.from({ length: 9 }, (_, i) => dyed(new THREE.BoxGeometry(0.024, 0.014, 0.03).translate(0.212, (i - 4) * 0.04, -0.085), 0x141214)),
  ],
  // Open before them (their -z away), lined in red: what people have thought it worth.
  case: () => [
    dyed(new THREE.BoxGeometry(0.72, 0.03, 0.42).translate(0, 0.015, 0), 0x211c1a),
    dyed(new THREE.BoxGeometry(0.66, 0.012, 0.36).translate(0, 0.034, 0), 0x8a1a24),
    ...[-1, 1].flatMap((s) => [
      dyed(new THREE.BoxGeometry(0.72, 0.13, 0.03).translate(0, 0.065, s * 0.195), 0x211c1a),
      dyed(new THREE.BoxGeometry(0.03, 0.13, 0.42).translate(s * 0.345, 0.065, 0), 0x211c1a),
    ]),
    dyed(new THREE.BoxGeometry(0.72, 0.42, 0.05).rotateX(0.3).translate(0, 0.32, 0.28), 0x211c1a),
    dyed(new THREE.BoxGeometry(0.64, 0.35, 0.012).rotateX(0.3).translate(0, 0.32, 0.252), 0x8a1a24),
    ...Array.from({ length: 16 }, (_, i) => dyed(new THREE.CylinderGeometry(0.014, 0.014, 0.004, 8).translate(Math.sin(i * 2.4) * 0.05 * Math.sqrt(i), 0.043 + (i % 3) * 0.002, Math.cos(i * 2.4) * 0.032 * Math.sqrt(i)), i % 3 ? 0xd8b04a : 0xc9ccd0)),
    ...[[-0.2, 0.05, 0.5, 0x7fa8a0], [0.17, -0.08, -0.4, 0xc08a5a], [0.06, 0.1, 1.2, 0x7fa8a0]].map(([x, z, r, c]) => dyed(new THREE.BoxGeometry(0.13, 0.002, 0.066).rotateZ(0.06).rotateY(r!).translate(x!, 0.046, z!), c!)),
  ],
  // On the ground, water and suds in it, a cloth over the side.
  bucket: () => [
    dyed(new THREE.CylinderGeometry(0.155, 0.12, 0.28, 18, 1, true).translate(0, 0.15, 0), 0x2456a0),
    dyed(new THREE.CylinderGeometry(0.12, 0.12, 0.01, 18).translate(0, 0.015, 0), 0x1c4480),
    dyed(new THREE.TorusGeometry(0.157, 0.008, 6, 20).rotateX(Math.PI / 2).translate(0, 0.29, 0), 0x2f66b8),
    dyed(new THREE.CircleGeometry(0.146, 18).rotateX(-Math.PI / 2).translate(0, 0.23, 0), 0xb9c4c6),
    ...[[0.05, 0.04], [-0.06, 0.02], [0.01, -0.07], [-0.03, 0.08]].map(([x, z]) => dyed(new THREE.SphereGeometry(0.04, 8, 5).scale(1, 0.45, 1).translate(x!, 0.232, z!), 0xdfe4e4)),
    dyed(new THREE.TorusGeometry(0.16, 0.005, 5, 16, Math.PI).rotateX(-1.25).translate(0, 0.28, 0), 0x9aa0a4),
    dyed(new THREE.BoxGeometry(0.012, 0.16, 0.13).rotateZ(-0.12).translate(0.163, 0.22, 0.02), 0xd9b64a),
  ],
};

export class Held {
  readonly root = new THREE.Group();
  private readonly meshes: Record<Thing, THREE.InstancedMesh>;
  private readonly m = new THREE.Matrix4();

  constructor(most: number) {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.25, side: THREE.DoubleSide });
    const make = (kind: Thing): THREE.InstancedMesh => {
      const mesh = new THREE.InstancedMesh(mergeGeometries(SHAPES[kind]())!, material, most);
      mesh.name = `held_${kind}`;
      mesh.frustumCulled = false;
      // Or it stands in the sun while whoever holds it stands in the shade.
      mesh.receiveShadow = true;
      mesh.count = 0;
      // (Nobody's: a mesh with none of anything in it is still put through every pass, and there are eight of these for each lot of people.)
      mesh.visible = false;
      this.root.add(mesh);
      return mesh;
    };
    this.meshes = { cup: make('cup'), pint: make('pint'), blade: make('blade'), bucket: make('bucket'), broom: make('broom'), barrow: make('barrow'), accordion: make('accordion'), case: make('case') };
  }

  clear(): void {
    for (const m of Object.values(this.meshes)) {
      m.count = 0;
      m.visible = false;
    }
  }
  /** `there`: how much of whoever holds it is there. */
  add(kind: Thing, at: THREE.Matrix4, there: number): void {
    const mesh = this.meshes[kind];
    mesh.setMatrixAt(mesh.count++, this.m.copy(at).scale(AT.setScalar(Math.max(0.001, there))));
    mesh.visible = true;
    mesh.instanceMatrix.needsUpdate = true;
  }
}
