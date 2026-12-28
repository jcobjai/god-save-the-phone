import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LOOK } from '../config';
import { hash01 } from '../map/geom2d';
import { lampLit } from './lampMap';
import { applyLook } from './look';
import { phoneBody, phoneScreen } from './phone';

/**
 * GFX-MAP, step 178: the small things in people's hands and on their chests: one shape each, the colours in its corners. Held ones have
 * the palm at 0, stand upright and face the way their owner does (-z).
 */
export const HELD = ['mug', 'biscuit', 'chips', 'phone', 'notebook', 'radio', 'camera', 'map', 'mask', 'tank', 'lance'] as const;
export type Held = (typeof HELD)[number];

class Bits {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly c = new THREE.Color();
  put(g: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const out = g.index ? g.toNonIndexed() : g;
    out.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    const n = out.getAttribute('position').count;
    const a = new Float32Array(n * 3);
    this.c.set(color);
    for (let i = 0; i < n; i++) this.c.toArray(a, i * 3);
    out.setAttribute('color', new THREE.BufferAttribute(a, 3));
    out.deleteAttribute('uv');
    this.parts.push(out);
    return this;
  }
  box(color: number, x: number, y: number, z: number, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0): this {
    return this.put(new THREE.BoxGeometry(w, h, d), color, x, y, z, rx, ry, rz);
  }
  tube(color: number, x: number, y: number, z: number, top: number, foot: number, h: number, rx = 0, rz = 0, n = 14, open = false): this {
    return this.put(new THREE.CylinderGeometry(top, foot, h, n, 1, open), color, x, y, z, rx, 0, rz);
  }
  done(): THREE.BufferGeometry {
    return mergeGeometries(this.parts)!;
  }
}

/** A sheet by its corners across and along, seen from both sides. */
function folded(points: readonly (readonly [number, number, number])[][]): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let i = 0; i + 1 < points.length; i++)
    for (let j = 0; j + 1 < points[i]!.length; j++) {
      const [a, b, c, d] = [points[i]![j]!, points[i + 1]![j]!, points[i + 1]![j + 1]!, points[i]![j + 1]!];
      pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

const SHAPES: Record<Held, () => THREE.BufferGeometry> = {
  // Enamel, white, with a blue rim: the Patrol brings its own.
  mug: () => {
    const wall = new THREE.LatheGeometry([[0, -0.045], [0.034, -0.045], [0.038, -0.041], [0.041, 0.042], [0.037, 0.042], [0.034, -0.038], [0, -0.038]].map(([x, y]) => new THREE.Vector2(x, y)), 18);
    return new Bits().put(wall, 0xf1efe8).put(new THREE.TorusGeometry(0.039, 0.0028, 6, 18).rotateX(Math.PI / 2), 0x274a8c, 0, 0.043).put(new THREE.CircleGeometry(0.036, 18).rotateX(-Math.PI / 2), 0x8a5a30, 0, 0.026)
      .put(new THREE.TorusGeometry(0.024, 0.0052, 6, 12, Math.PI), 0xf1efe8, 0.038, 0, 0, 0, 0, -Math.PI / 2).tube(0x274a8c, 0, -0.012, 0, 0.0405, 0.0398, 0.008, 0, 0, 18, true).done();
  },
  // A rich tea, with a bite gone.
  biscuit: () => {
    const s = new THREE.Shape();
    const bite = 0.55;
    s.absarc(0, 0, 0.036, bite, Math.PI * 2 - 0.35, false);
    for (let i = 1; i < 4; i++) {
      const a = -0.35 + ((bite + 0.35) * i) / 4;
      s.lineTo(Math.cos(a) * (0.022 + 0.004 * (i % 2)), Math.sin(a) * 0.026);
    }
    const b = new Bits().put(new THREE.ExtrudeGeometry(s, { depth: 0.005, bevelSize: 0.0015, bevelThickness: 0.0015, bevelSegments: 1, curveSegments: 18 }), 0xc99852, 0, 0.03, 0);
    for (let i = 0; i < 9; i++) for (const z of [-0.002, 0.007]) b.tube(0x8a5f2c, ((i % 3) - 1) * 0.013 - 0.007, 0.03 + (((i / 3) | 0) - 1) * 0.015, z, 0.0016, 0.0016, 0.0008, Math.PI / 2, 0, 5);
    return b.done();
  },
  // In paper, with a wooden fork.
  chips: () => {
    const b = new Bits();
    b.put(new THREE.CylinderGeometry(0.066, 0.03, 0.13, 10, 1, true).scale(1, 1, 0.72), 0xefe9da, 0, 0.01, 0).put(new THREE.CylinderGeometry(0.0655, 0.0295, 0.129, 10, 1, true).scale(-1, 1, 0.72), 0xcfc7b2, 0, 0.01, 0);
    b.box(0x274a8c, 0, -0.005, -0.0372, 0.05, 0.03, 0.001, -0.18);
    for (let i = 0; i < 26; i++) {
      const [a, r] = [i * 2.4, 0.047 * Math.sqrt((i + 0.5) / 26)];
      b.box([0xe2b046, 0xd9a136, 0xecc566][i % 3]!, Math.cos(a) * r, 0.068 + 0.018 * hash01(i, 3) - r * 0.25, Math.sin(a) * r * 0.7, 0.011, 0.06, 0.011, (hash01(i, 1) - 0.5) * 1.3, a, (hash01(i, 2) - 0.5) * 1.3);
    }
    b.box(0xc9a878, 0.02, 0.115, 0.004, 0.009, 0.07, 0.0025, 0.2, 0.5, -0.35);
    return b.done();
  },
  phone: () => new Bits().put(phoneBody(), 0x23272d, 0, 0.05, -0.02).put(phoneScreen(0), 0xbfe6f2, 0, 0.05, -0.02).done(),
  // Open, on its spiral, written in.
  notebook: () => {
    const b = new Bits();
    b.box(0x15181c, 0, 0, 0, 0.112, 0.004, 0.17, 0.45);
    b.box(0xf3efe0, 0, 0.0045, 0.0015, 0.104, 0.005, 0.162, 0.45);
    const at = (z: number): [number, number] => [0.0082 - z * Math.sin(0.45), 0.003 + z * Math.cos(0.45)];
    for (let i = 0; i < 9; i++) {
      const [y, z] = at(-0.056 + i * 0.0145);
      const w = 0.084 * (0.55 + 0.45 * hash01(i, 5));
      b.box(0x3a4a78, -0.042 + w / 2, y, z, w, 0.0006, 0.0026, 0.45);
    }
    for (let i = 0; i < 9; i++) {
      const [y, z] = at(-0.084);
      b.put(new THREE.TorusGeometry(0.0062, 0.0011, 4, 8).rotateY(Math.PI / 2), 0xa8adb2, -0.044 + i * 0.011, y - 0.004, z);
    }
    return b.done();
  },
  radio: () => {
    const b = new Bits().box(0x17191c, 0, 0.02, 0, 0.056, 0.115, 0.034).box(0x202327, 0, 0.022, 0.0175, 0.048, 0.1, 0.003);
    b.tube(0x0e0f11, -0.018, 0.13, 0, 0.0045, 0.0065, 0.11, 0, 0, 8).tube(0x24272b, 0.014, 0.085, 0, 0.0085, 0.0095, 0.016, 0, 0, 10);
    for (let i = 0; i < 6; i++) b.box(0x08090a, 0, 0.0 + i * 0.0065, 0.0195, 0.034, 0.0028, 0.001);
    return b.box(0x9fd8a8, 0, 0.055, 0.0195, 0.034, 0.016, 0.001).box(0xe0702a, 0.0285, 0.045, 0, 0.002, 0.018, 0.012).box(0xd02020, 0.021, 0.072, 0.0195, 0.004, 0.004, 0.001).done();
  },
  camera: () => {
    const b = new Bits().box(0x1a1b1e, 0, 0, 0, 0.128, 0.078, 0.046).box(0x232529, 0, 0.05, -0.003, 0.046, 0.026, 0.044).box(0x101113, -0.053, -0.002, -0.026, 0.024, 0.07, 0.018);
    b.tube(0x151619, 0.008, -0.004, -0.053, 0.033, 0.031, 0.062, Math.PI / 2, 0, 18).tube(0x2c2f34, 0.008, -0.004, -0.062, 0.0345, 0.0345, 0.014, Math.PI / 2, 0, 18).tube(0x33456a, 0.008, -0.004, -0.0845, 0.025, 0.025, 0.0012, Math.PI / 2, 0, 18);
    b.tube(0x0c0d0e, -0.046, 0.043, -0.008, 0.007, 0.007, 0.01, 0, 0, 10).tube(0x2c2f34, 0.044, 0.044, 0, 0.012, 0.012, 0.011, 0, 0, 12).box(0x4a6a86, 0, 0, 0.0235, 0.076, 0.052, 0.001);
    const strap = new THREE.CatmullRomCurve3([[-0.064, 0.03, 0], [-0.085, -0.06, 0.01], [-0.02, -0.15, 0.02], [0.05, -0.11, 0.02], [0.064, 0.03, 0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    return b.put(new THREE.TubeGeometry(strap, 22, 0.0045, 4).scale(1, 1, 1), 0x7a1c22).done();
  },
  // Opened out, and creased where it was folded; what is printed on it helps nobody.
  map: () => {
    const [cols, rows] = [6, 3];
    const spot = (u: number, v: number, lift: number): [number, number, number] => {
      const x = (u - 0.5) * 0.46;
      const fold = Math.abs(((u * cols) % 2) - 1) - 0.5;
      const row = Math.abs(((v * rows) % 2) - 1) - 0.5;
      return [x * 0.97, 0.04 + (v - 0.5) * 0.32, -0.03 + fold * 0.024 + row * 0.01 - 0.35 * x * x + (v - 0.5) * -0.12 + lift];
    };
    const sheet = (u0: number, v0: number, u1: number, v1: number, lift: number): THREE.BufferGeometry => {
      // Bent only where it is creased.
      const between = (a: number, b: number, n: number): number[] => [a, ...Array.from({ length: n - 1 }, (_, i) => (i + 1) / n).filter((t) => t > a && t < b), b];
      return folded(between(u0, u1, cols).map((u) => between(v0, v1, rows).map((v) => spot(u, v, lift))));
    };
    const b = new Bits().put(sheet(0, 0, 1, 1, 0), 0xe8e4d6);
    // The side that is read faces the reader; the cover shows to everyone else.
    for (const [u0, v0, u1, v1, c] of [[0.02, 0.46, 0.98, 0.5, 0xe0b45a], [0.28, 0.02, 0.31, 0.98, 0xe0b45a], [0.66, 0.02, 0.68, 0.98, 0xffffff], [0.02, 0.76, 0.98, 0.785, 0xffffff], [0.36, 0.55, 0.6, 0.72, 0x9cbf8a], [0.72, 0.1, 0.95, 0.4, 0x9cbf8a], [0.02, 0.06, 0.24, 0.13, 0x8fb6d0], [0.4, 0.2, 0.6, 0.36, 0xd2b9a8], [0.06, 0.56, 0.22, 0.7, 0xd2b9a8]] as const)
      b.put(sheet(u0, v0, u1, v1, 0.0016), c);
    for (const [u0, v0, u1, v1, c] of [[0.02, 0.03, 0.155, 0.97, 0x7a1c22], [0.04, 0.6, 0.135, 0.8, 0xe8d9a8], [0.2, 0.08, 0.31, 0.9, 0xc9c4b2], [0.36, 0.08, 0.47, 0.9, 0xc9c4b2], [0.53, 0.3, 0.64, 0.9, 0xc9c4b2]] as const) b.put(sheet(u0, v0, u1, v1, -0.0016), c);
    return b.done();
  },
  // Ned's respirator.
  mask: () => {
    const b = new Bits().put(new THREE.SphereGeometry(0.05, 14, 10).scale(1, 0.95, 0.75), 0x2f3438).tube(0x16181a, 0, -0.012, -0.036, 0.017, 0.02, 0.016, Math.PI / 2, 0, 12);
    for (const s of [-1, 1]) {
      b.put(new THREE.CylinderGeometry(0.029, 0.029, 0.026, 16), 0xb02a50, s * 0.056, -0.016, -0.018, Math.PI / 2, 0, s * 0.75).put(new THREE.CylinderGeometry(0.024, 0.024, 0.004, 16), 0xe6e2da, s * 0.066, -0.016, -0.029, Math.PI / 2, 0, s * 0.75);
      b.box(0x16181a, s * 0.066, 0.018, 0.045, 0.004, 0.014, 0.1, 0, s * 0.18);
    }
    return b.done();
  },
  // What it comes out of.
  lance: () => new Bits().tube(0x15171a, 0, 0, -0.02, 0.016, 0.016, 0.15, Math.PI / 2, 0, 12).box(0xd02020, 0, 0.026, -0.03, 0.012, 0.012, 0.09, 0.12).tube(0xb48a3a, 0, 0, -0.22, 0.0065, 0.0065, 0.28, Math.PI / 2, 0, 10).tube(0xb48a3a, 0, 0, -0.375, 0.017, 0.009, 0.05, -Math.PI / 2, 0, 12).done(),
  // His dye: two bottles on a frame, a gauge, a hose.
  tank: () => {
    const b = new Bits().box(0x24272b, 0, 0, -0.045, 0.22, 0.38, 0.014).box(0x24272b, 0, -0.17, 0.02, 0.22, 0.018, 0.13);
    for (const s of [-1, 1]) {
      b.tube(0x9a1a16, s * 0.058, -0.01, 0.022, 0.053, 0.053, 0.28, 0, 0, 18).put(new THREE.SphereGeometry(0.053, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1), 0x9a1a16, s * 0.058, 0.13, 0.022);
      b.tube(0xb48a3a, s * 0.058, 0.178, 0.022, 0.012, 0.014, 0.03, 0, 0, 10).tube(0xe8e2d4, s * 0.058, 0.03, 0.022, 0.0537, 0.0537, 0.06, 0, 0, 18, true);
      b.box(0x15171a, 0, s * 0.09, 0.024, 0.232, 0.016, 0.112);
    }
    b.tube(0xb48a3a, 0, 0.186, 0.022, 0.007, 0.007, 0.116, 0, Math.PI / 2, 8).tube(0xf1efe8, 0, 0.206, 0.03, 0.017, 0.017, 0.01, Math.PI / 2, 0, 14).box(0xd02020, 0.003, 0.21, 0.036, 0.002, 0.013, 0.001, 0, 0, -0.6);
    const hose = new THREE.CatmullRomCurve3([[0.06, 0.186, 0.022], [0.14, 0.19, 0.02], [0.2, 0.06, -0.06], [0.23, -0.02, -0.2]].map((p) => new THREE.Vector3(...(p as [number, number, number]))));
    return b.put(new THREE.TubeGeometry(hose, 18, 0.009, 7), 0x15171a).done();
  },
};
export const LANCE = 0.4;
export const heldShape = (kind: Held): THREE.BufferGeometry => SHAPES[kind]();

/** Where in the hand each sits (m along the forearm, and out of the palm), how far it leans back towards its owner, and how far to the right of the hand its middle is. */
const GRIP: Partial<Record<Held, readonly [down: number, out: number, lean: number, aside?: number]>> = {
  mug: [0.33, 0.03, 0.06], biscuit: [0.36, 0, 0], chips: [0.34, 0.02, 0.1], phone: [0.33, 0, 0], notebook: [0.35, 0.01, 0], radio: [0.32, 0.01, 0.15], camera: [0.36, 0, 0], map: [0.33, 0, 0.35, -0.2], lance: [0.33, 0, 0],
};

export class HeldThings {
  private readonly meshes = new Map<Held, THREE.InstancedMesh>();
  private readonly m = new THREE.Matrix4();
  private readonly tilt = new THREE.Matrix4();
  private readonly spot = new THREE.Vector3();

  constructor(root: THREE.Object3D, private readonly most: number, kinds: readonly Held[] = HELD) {
    const material = lampLit(applyLook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), { fade: LOOK.figureFade }));
    for (const kind of kinds) {
      const mesh = new THREE.InstancedMesh(heldShape(kind), material, most);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.name = `held_${kind}`;
      mesh.count = 0;
      mesh.visible = false;
      this.meshes.set(kind, mesh);
      root.add(mesh);
    }
  }

  /** Another shape for it. */
  swap(kind: Held, g: THREE.BufferGeometry): void {
    const mesh = this.mesh(kind);
    mesh.geometry.dispose();
    mesh.geometry = g;
  }

  mesh(kind: Held): THREE.InstancedMesh {
    return this.meshes.get(kind)!;
  }

  begin(): void {
    for (const m of this.meshes.values()) m.count = 0;
  }

  /** Exactly there. */
  at(kind: Held, m: THREE.Matrix4): void {
    const mesh = this.mesh(kind);
    if (mesh.count < this.most) mesh.setMatrixAt(mesh.count++, m);
  }

  /** Where the last thing put in a hand is. */
  get where(): Readonly<THREE.Vector3> {
    return this.spot;
  }

  /** In a hand (`Figures.rightHand`), upright, facing as its owner does. */
  inHand(kind: Held, hand: THREE.Matrix4, heading: number): void {
    const [down, out, lean, aside = 0] = GRIP[kind] ?? [0.33, 0, 0];
    this.spot.set(0, -down, -out).applyMatrix4(hand);
    this.spot.x += Math.cos(heading) * aside;
    this.spot.z += Math.sin(heading) * aside;
    this.at(kind, this.m.makeRotationY(-heading).multiply(this.tilt.makeRotationX(lean)).setPosition(this.spot));
  }

  end(): void {
    for (const m of this.meshes.values()) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }
}
