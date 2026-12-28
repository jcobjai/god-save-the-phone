import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 580: the machine on a café's counter, near enough to be known for one through the window: a long one whose
 * hood stands out over the tray, with two heads, handles, gauges, steam pipes and warm cups on top; or a boiler that
 * stands upright under a crown and is polished more often than it is used. Working side to the street.
 */
export const MACHINES = 2;
const [STEEL, BLACK, GILT, CHINA, WOOD] = [0xc9cdcf, 0x1f2224, 0xd6b060, 0xf6f4ee, 0x4a2a18];
/** The long ones are enamelled, the boilers are of one metal or the other. */
const ENAMEL = [0x8c2620, 0xe9e2cf, 0x24483a, STEEL, 0x2c4a66] as const;
const METAL = [0xb8683a, 0xc99a3e, STEEL] as const;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.6 + 0.34 * Math.max(0, n.y) + 0.26 * Math.max(0, n.z) - 0.1 * Math.max(0, -n.y) - 0.08 * n.x;
/** Polished: a dark line where it mirrors the counter, a bright one where it mirrors the lamps. */
const shiny = (_: THREE.Vector3, n: THREE.Vector3): number => {
  const a = n.x * 0.55 + n.y * 0.6;
  return 0.62 + 0.62 * Math.max(0, 1 - Math.abs(a - 0.42) * 4) - 0.3 * Math.max(0, 1 - Math.abs(a + 0.3) * 3.2) + 0.12 * n.y;
};

/** A head with its handle and a cup under it. */
function head(k: Kit, x: number, y: number, z: number, high: number): void {
  k.tube('shop', x, y + high, z, 0.044, 0.05, 0.065, STEEL, 20);
  k.tube('shop', x, y + high - 0.035, z, 0.034, 0.042, 0.035, BLACK, 20);
  k.rod('shop', [x, y + high - 0.012, z + 0.035], [x, y + high - 0.03, z + 0.085], 0.009, STEEL, 12);
  k.rod('shop', [x, y + high - 0.03, z + 0.085], [x, y + high - 0.062, z + 0.2], 0.016, WOOD, 14);
  k.tube('shop', x, y + 0.062, z, 0.024, 0.037, 0.055, CHINA, 20);
}
function gauge(k: Kit, x: number, y: number, z: number, r: number, at: number): void {
  k.add('shop', new THREE.CircleGeometry(r, 12).translate(x, y, z), GILT);
  k.add('shop', new THREE.CircleGeometry(r * 0.78, 12).translate(x, y, z + 0.002), CHINA);
  k.move(x, y, z + 0.004, () => k.add('shop', new THREE.PlaneGeometry(r * 0.16, r * 0.7).translate(0, r * 0.28, 0), 0x8c2620), 0, 0, at);
}
function wand(k: Kit, x: number, y: number, z: number, out: number): void {
  k.tube('shop', x, y - 0.015, z, 0.018, 0.018, 0.03, BLACK, 14);
  k.rod('shop', [x, y, z], [x + out * 0.045, y - 0.05, z + 0.06], 0.007, STEEL, 12);
  k.rod('shop', [x + out * 0.045, y - 0.05, z + 0.06], [x + out * 0.035, y - 0.2, z + 0.075], 0.007, STEEL, 12);
}
function crown(k: Kit, x: number, y: number, z: number, w: number): void {
  k.poly('shop', [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + w * 0.16, z], [x - w / 2, y + w * 0.16, z]], GILT);
  for (const q of [-1, 0, 1]) k.poly('shop', [[x + (q - 0.5) * w * 0.33, y + w * 0.16, z], [x + (q + 0.5) * w * 0.33, y + w * 0.16, z], [x + q * w * 0.42, y + w * (q ? 0.6 : 0.72), z]], GILT);
}

/** The one of a café that looks like `look`, its foot at (x, y, z), 0.8 m wide. */
export function espresso(k: Kit, x: number, y: number, z: number, look: number): void {
  const pick = Math.abs(Math.floor(look));
  if (pick % MACHINES) return boiler(k, x, y, z, METAL[(pick >> 1) % METAL.length]!);
  const color = ENAMEL[(pick >> 1) % ENAMEL.length]!;
  const W = 0.78;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.tube('shop', x + a * (W / 2 - 0.06), y, z + b * 0.17, 0.018, 0.018, 0.03, BLACK, 12);
  // The tray, with its grille.
  k.box('shop', x, y + 0.03, z, W - 0.03, 0.026, 0.46, STEEL, 0, lit);
  for (let i = 0; i < 6; i++) k.add('shop', new THREE.PlaneGeometry(W - 0.09, 0.018).rotateX(-Math.PI / 2).translate(x, y + 0.0575, z + 0.05 + i * 0.03), BLACK);
  // Its back, and the hood over the heads.
  k.box('shop', x, y + 0.056, z - 0.13, W - 0.04, 0.25, 0.17, STEEL, 0, (p, n) => lit(p, n) * (n.z > 0.5 ? 0.62 : 1));
  const [back, under, top] = [z - 0.225, y + 0.275, y + 0.455];
  const side: [number, number][] = [[back, under], [z + 0.12, under], [z + 0.165, under + 0.03], [z + 0.13, top - 0.03], [z + 0.1, top], [back, top]];
  for (let i = 0; i < side.length; i++) {
    const [[az, ay], [bz, by]] = [side[i]!, side[(i + 1) % side.length]!];
    const face = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-W / 2, ay, az, W / 2, ay, az, W / 2, by, bz, -W / 2, ay, az, W / 2, by, bz, -W / 2, by, bz].map((v, q) => (q % 3 ? v : v + x)), 3));
    face.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(12), 2));
    face.computeVertexNormals();
    k.add('shop', face, i === 2 ? color : STEEL, i === 0 ? () => 0.35 : lit);
  }
  // The cheeks: a shape cut out of a sheet, the enamel's colour.
  for (const e of [-1, 1]) {
    const s = new THREE.Shape([[-0.24, 0.02], [0.2, 0.02], [0.2, 0.05], [-0.02, 0.09], [-0.03, 0.24], [0.185, 0.29], [0.15, 0.47], [-0.24, 0.47]].map(([a, b]) => new THREE.Vector2(a, b)));
    for (const d of [0, 0.018]) k.add('shop', new THREE.ShapeGeometry(s).rotateY(-Math.PI / 2).translate(x + e * (W / 2 + d), y, z).toNonIndexed(), color, () => (e < 0 ? 0.92 : 0.8) * (d ? 1 : 0.8));
    k.box('shop', x + e * (W / 2 + 0.009), y + 0.468, z - 0.045, 0.02, 0.006, 0.39, color, 0, lit);
  }
  for (const q of [-0.19, 0.19]) head(k, x + q, y, z + 0.075, 0.215);
  for (const e of [-1, 1]) wand(k, x + e * 0.34, y + 0.27, z + 0.13, e);
  k.move(x, y + 0.31, z + 0.1665, () => {
    crown(k, 0, 0.03, 0.002, 0.1);
    for (const e of [-1, 1]) gauge(k, e * 0.27, 0.06, 0.002, 0.034, e * 0.9);
    for (const e of [-1, 1]) for (let i = 0; i < 3; i++) k.add('shop', new THREE.CircleGeometry(0.009, 8).translate(e * 0.16 + (i - 1) * 0.03, 0.06, 0.002), i === 1 ? 0x7fd08a : CHINA);
  }, 0, -0.27);
  // Cups put to warm, one in another, behind a rail.
  for (let i = 0; i < 6; i++)
    for (let up = 0; up < 1 + ((i * 7 + pick) % 3); up++) k.tube('shop', x - 0.3 + i * 0.12, y + 0.457 + up * 0.03, z - 0.06 + (i % 2) * 0.05, 0.028, 0.042, 0.055, up % 2 ? 0xe8e4da : CHINA, 16, true);
  k.rod('shop', [x - W / 2, y + 0.52, z + 0.09], [x + W / 2, y + 0.52, z + 0.09], 0.006, GILT, 10);
  for (const e of [-1, 0, 1]) k.rod('shop', [x + e * (W / 2 - 0.006), y + 0.455, z + 0.09], [x + e * (W / 2 - 0.006), y + 0.52, z + 0.09], 0.006, GILT, 10);
}

/** Upright: a domed boiler, a crown on it, two heads at its foot. */
function boiler(k: Kit, x: number, y: number, z: number, metal: number): void {
  const turned = (points: readonly (readonly [number, number])[], n: number): THREE.BufferGeometry => new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), n);
  k.add('shop', turned([[0.25, 0], [0.25, 0.03], [0.2, 0.055], [0.001, 0.055]], 16).toNonIndexed().translate(x, y, z), BLACK, lit);
  k.add('shop', turned([[0.12, 0.05], [0.1, 0.13], [0.185, 0.25], [0.175, 0.28], [0.175, 0.58], [0.165, 0.68], [0.1, 0.745], [0.03, 0.77]], 16).toNonIndexed().translate(x, y, z), metal, shiny);
  for (const h of [0.285, 0.565]) k.add('shop', new THREE.CylinderGeometry(0.183, 0.183, 0.016, 16, 1, true).toNonIndexed().translate(x, y + h, z), GILT, shiny);
  k.tube('shop', x, y + 0.77, z, 0.03, 0.03, 0.02, GILT, 14);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    k.rod('shop', [x + Math.sin(a) * 0.03, y + 0.785, z + Math.cos(a) * 0.03], [x + Math.sin(a) * 0.048, y + 0.835, z + Math.cos(a) * 0.048], 0.007, GILT, 10);
  }
  k.ball('shop', x, y + 0.82, z, 0.02, 0x8c2620, 1, 5);
  k.move(x, y + 0.43, z + 0.176, () => {
    gauge(k, 0, 0.06, 0.004, 0.045, -0.7);
    crown(k, 0, -0.075, 0.004, 0.1);
  });
  for (const q of [-0.1, 0.1]) {
    k.rod('shop', [x + q * 0.8, y + 0.262, z + 0.1], [x + q, y + 0.262, z + 0.18], 0.03, metal, 16);
    head(k, x + q, y, z + 0.17, 0.215);
    // A lever over each.
    k.rod('shop', [x + q, y + 0.27, z + 0.19], [x + q * 1.15, y + 0.42, z + 0.25], 0.008, STEEL, 12);
    k.ball('shop', x + q * 1.15, y + 0.43, z + 0.254, 0.018, BLACK, 1, 5);
  }
  for (const e of [-1, 1]) wand(k, x + e * 0.2, y + 0.33, z + 0.05, e);
  // What it is all for.
  for (const e of [-1, 1]) for (let i = 0; i < 2; i++) for (let up = 0; up < 3 - i; up++) k.tube('shop', x + e * 0.36, y + up * 0.036, z - 0.12 + i * 0.1, 0.028, 0.042, 0.055, CHINA, 16, true);
}

/** Step 600: what grinds for it: a column in the machine's enamel, clear hopper of beans, a mouth over a fork and a tray. */
export function grinder(k: Kit, x: number, y: number, z: number, look: number): void {
  const paint = look % MACHINES ? METAL[(look >> 1) % METAL.length]! : ENAMEL[(look >> 1) % ENAMEL.length]!;
  k.move(x, y, z, () => {
    k.box('shop', 0, 0, 0.03, 0.15, 0.03, 0.3, BLACK, 0, lit);
    k.box('shop', 0, 0.03, -0.04, 0.12, 0.27, 0.13, paint, 0, lit);
    k.fine(() => {
      const o = new Faces();
      const g = (hex: number, by = 1): THREE.Color => col(hex, by);
      // The collar, with its notches.
      o.turned(0, -0.02, [[0.075, 0.3, g(STEEL, 0.6)], [0.078, 0.335, g(STEEL, 1.05)], [0.05, 0.337, g(BLACK)]], 12);
      // Beans, heaped in the hopper.
      o.turned(0, -0.02, [[0.034, 0.34, g(0x2a140a)], [0.088, 0.44, g(0x4a2612)], [0.05, 0.455, g(0x6a3a1c)], [0, 0.458, g(0x5a3016)]], 10);
      o.turned(0, -0.02, [[0.098, 0.52, g(BLACK, 1.6)], [0.098, 0.53, g(BLACK, 2.2)], [0.016, 0.534, g(BLACK, 1.8)], [0.014, 0.552, g(GILT)], [0, 0.554, g(GILT, 1.2)]], 12);
      // The mouth, the fork beneath, what has fallen in the tray.
      o.stick([0, 0.262, 0.02], [0, 0.225, 0.105], 0.05, g(paint, 0.85));
      o.turned(0, 0.105, [[0.014, 0.19, g(BLACK, 0.7)], [0.026, 0.228, g(STEEL)], [0, 0.23, g(STEEL)]], 7);
      for (const s of [-1, 1]) o.stick([s * 0.028, 0.13, 0.02], [s * 0.028, 0.13, 0.135], 0.011, g(STEEL));
      o.turned(0, 0.1, [[0.06, 0.032, g(STEEL)], [0.05, 0.032, g(0x3a2010)], [0, 0.044, g(0x5a3218)]], 9);
      // A crown, as on the machine.
      for (const e of [-1, 0, 1]) o.tri([e * 0.014 - 0.01, 0.075, 0.0262], [e * 0.014 + 0.01, 0.075, 0.0262], [e * 0.02, 0.108 - Math.abs(e) * 0.005, 0.0262], g(GILT));
      o.put(k);
      k.add('glassware', new THREE.CylinderGeometry(0.1, 0.036, 0.182, 12, 1, true).translate(0, 0.428, -0.02), 0xffffff);
    });
  });
}
