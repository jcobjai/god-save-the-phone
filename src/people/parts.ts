import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BODY } from '../render/bodyKit';
import { type Sdf, above, ball, below, blend, block, cone, cut, egg, grow, join, meet, mirror, polygonise, ringY, smax, smin, smooth, wob } from './sdf';
import { ARM_DIR, HEAD_Y, JOINT, SHOULDER, along } from './skeleton';

/**
 * Bodies, clothes, heads, hair and hands, sculpted as blended solids in the modelled pose and skinned to the shared joints.
 * Shapes only: colour, weave, seams, zips and buttons are the shader's.
 */
type V = readonly [number, number, number];
type Weigh = (x: number, y: number, z: number) => readonly (readonly [number, number])[];

// ---------------------------------------------------------------------------
// Skinning

const pair = (a: number, b: number, t: number): [number, number][] => [[a, 1 - t], [b, t]];

/** Chest, arms, waist and neck. */
const upper: Weigh = (x, y) => {
  const s = x < 0 ? -1 : 1;
  const R = x < 0 ? 0 : 1;
  const qx = Math.abs(x) - SHOULDER[0];
  const qy = y - SHOULDER[1];
  const a = qx * ARM_DIR[0] + qy * ARM_DIR[1];
  const lat = qx * -ARM_DIR[1] + qy * ARM_DIR[0];
  const arm = smooth(-0.115, -0.045, lat) * smooth(-0.085, 0.045, a);
  void s;
  const out: [number, number][] = [];
  const waist = smooth(0.9, 1.1, y);
  const neck = smooth(1.42, 1.48, y);
  out.push([JOINT.pelvis, (1 - waist) * (1 - arm)], [JOINT.chest, waist * (1 - neck) * (1 - arm)], [JOINT.head, neck * (1 - arm)]);
  const fore = smooth(BODY.upperArm - 0.055, BODY.upperArm + 0.055, a);
  out.push([JOINT.upperL + R, arm * (1 - fore)], [JOINT.foreL + R, arm * fore]);
  return out;
};
const legs: Weigh = (x, y) => {
  const R = smooth(-0.03, 0.03, x);
  const leg = 1 - smooth(0.76, 0.93, y);
  const shin = 1 - smooth(0.355, 0.485, y);
  const foot = 1 - smooth(0.06, 0.13, y);
  const t = leg * (1 - shin);
  const s = leg * shin * (1 - foot);
  const f = leg * foot;
  return [[JOINT.pelvis, 1 - leg], [JOINT.thighL, t * (1 - R)], [JOINT.thighR, t * R], [JOINT.shinL, s * (1 - R)], [JOINT.shinR, s * R], [JOINT.footL, f * (1 - R)], [JOINT.footR, f * R]];
};
/** Skirts: above the waist as a jacket, below it half with the legs. */
const skirt: Weigh = (x, y, z) => {
  const top = upper(x, y, z);
  const k = (1 - smooth(0.56, 0.86, y)) * 0.72;
  if (k <= 0) return top;
  const R = smooth(-0.14, 0.14, x);
  const low = (1 - smooth(0.2, 0.5, y)) * 0.45;
  return [[JOINT.pelvis, 1 - k], [JOINT.thighL, k * (1 - R) * (1 - low)], [JOINT.thighR, k * R * (1 - low)], [JOINT.shinL, k * (1 - R) * low], [JOINT.shinR, k * R * low]];
};
const only = (j: number): Weigh => () => [[j, 1]];
const headWeigh: Weigh = (_, y) => pair(JOINT.chest, JOINT.head, smooth(HEAD_Y - 0.11, HEAD_Y - 0.01, y));

/** Polygonise, skin, and hand over as geometry. */
/** Coarseness of what is made: 1 for close up, more for further off. */
let coarse = 1;
export function at<T>(level: number, make: () => T): T {
  coarse = level;
  const out = make();
  coarse = 1;
  return out;
}

function solid(f: Sdf, min: V, max: V, step: number, weigh: Weigh, ao = 0.05): THREE.BufferGeometry {
  const s = polygonise(f, min, max, step * coarse, ao);
  const n = s.position.length / 3;
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const w = weigh(s.position[i * 3]!, s.position[i * 3 + 1]!, s.position[i * 3 + 2]!).filter((q) => q[1] > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = w.reduce((t, q) => t + q[1], 0) || 1;
    w.forEach(([j, v], k) => {
      si[i * 4 + k] = j;
      sw[i * 4 + k] = v / total;
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(s.position, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(s.normal, 3));
  g.setAttribute('aOpen', new THREE.BufferAttribute(s.ao, 1));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.setIndex(new THREE.BufferAttribute(s.index, 1));
  return g;
}

// ---------------------------------------------------------------------------
// Bodies

export type Shape = 'm' | 'f';
const E: V = along(BODY.upperArm);
const W: V = along(BODY.upperArm + 0.225);

/** Bare trunk: what clothes hang from. */
function trunk(shape: Shape): Sdf {
  const f = shape === 'f';
  return mirror(
    blend(
      0.07,
      egg([0.045, 0.875, 0.012], f ? [0.13, 0.115, 0.118] : [0.118, 0.11, 0.108]),
      egg([0, 1.03, 0], f ? [0.118, 0.14, 0.092] : [0.134, 0.14, 0.1]),
      egg([0.028, 1.2, 0.004], f ? [0.13, 0.155, 0.105] : [0.148, 0.165, 0.115]),
      cone([0, 1.32, 0.005], [f ? 0.125 : 0.142, 1.325, 0.004], 0.068, f ? 0.05 : 0.055),
      cone([0.014, 1.405, 0.016], [0.12, 1.35, 0.01], 0.044, 0.03),
      ...(f ? [ball([0.066, 1.2, -0.078], 0.058)] : [egg([0.07, 1.25, -0.06], [0.07, 0.05, 0.045])]),
    ),
  );
}
const arms = (r0: number, r1: number, r2: number): Sdf => mirror(blend(0.03, cone([SHOULDER[0] - 0.012, SHOULDER[1] - 0.008, 0], E, r0, r1), cone(E, W, r1, r2)));
/** Past `d` down the sleeve (only out where the arm is: the body goes on down). */
const armCut = (d: number): Sdf => (x, y) => Math.min((Math.abs(x) - SHOULDER[0]) * ARM_DIR[0] + (y - SHOULDER[1]) * ARM_DIR[1] - d, (Math.abs(x) - SHOULDER[0]) * -ARM_DIR[1] + (y - SHOULDER[1]) * ARM_DIR[0] + 0.1);
const isArm = (x: number, y: number): number => smooth(-0.08, -0.03, (Math.abs(x) - SHOULDER[0]) * -ARM_DIR[1] + (y - SHOULDER[1]) * ARM_DIR[0]);

/** Folds: at the elbow, where the sleeve bunches at the wrist, and across the small of the back. */
function folds(f: Sdf, amount: number, sleeve: number): Sdf {
  return (x, y, z) => {
    const d = f(x, y, z);
    if (d > 0.04 || d < -0.04) return d;
    const a = (Math.abs(x) - SHOULDER[0]) * ARM_DIR[0] + (y - SHOULDER[1]) * ARM_DIR[1];
    const arm = isArm(x, y) * smooth(0, 0.08, a);
    const side = x < 0 ? 3.1 : 0;
    const round = Math.sin(a * 95 + wob(x * 18 + side, y * 14, z * 26) * 2.6);
    const atElbow = Math.exp(-(((a - 0.27) / 0.06) ** 2)) + 0.8 * Math.exp(-(((a - sleeve) / 0.055) ** 2)) + 0.22;
    const body = 1 - arm;
    const drag = Math.sin(y * 52 + wob(x * 11 + 2, y * 9, z * 11) * 3.2) * (0.5 * Math.exp(-(((y - 1.0) / 0.11) ** 2)) + 0.6 * Math.exp(-(((y - 1.27) / 0.06) ** 2)) * smooth(0.1, 0.17, Math.abs(x)) + 0.16);
    const long = wob(x * 24 + side, y * 5, z * 24) * 0.45;
    return d - amount * (arm * round * atElbow + body * (drag + long));
  };
}

export type Top = 'jacket' | 'hoodie' | 'shirt' | 'tee' | 'suit' | 'puffer' | 'coat' | 'robe' | 'dress' | 'kurta' | 'lycra';
const ARM_END: Record<Top, number> = { jacket: 0.5, hoodie: 0.49, shirt: 0.49, tee: 0.16, suit: 0.485, puffer: 0.49, coat: 0.5, robe: 0.49, dress: 0.14, kurta: 0.47, lycra: 0.2 };

export function topGeometry(kind: Top, shape: Shape, longSleeve = false): THREE.BufferGeometry {
  const end = longSleeve ? Math.max(ARM_END[kind], 0.48) : ARM_END[kind];
  // Over the hips and the tops of the legs too, so nothing under it shows through.
  const t = blend(0.05, trunk(shape), mirror(cone([BODY.hipHalf - 0.004, 0.88, 0.006], [BODY.hipHalf, 0.7, 0.004], shape === 'f' ? 0.098 : 0.096, 0.1)));
  let f: Sdf;
  let hem = 0.745;
  let weigh: Weigh = upper;
  const collar = (h: number, r: number, thick: number, open: number): Sdf =>
    // A standing band round the neck, open at the throat.
    (x, y, z) => {
      const R = Math.hypot(x, (z - 0.004) * 0.92);
      const d = Math.max(Math.abs(R - r - (y - 1.4) * 0.12) - thick, Math.abs(y - (1.4 + h / 2) + z * 0.22) - h / 2);
      return smax(d, (0.011 + open * smooth(1.36, 1.45, y)) - Math.hypot(x, Math.min(0, z + 0.03) === 0 ? 1 : 0), 0.008);
    };
  switch (kind) {
    case 'hoodie': {
      const hood = cut(egg([0, 1.395, 0.075], [0.135, 0.085, 0.082]), egg([0, 1.44, 0.02], [0.078, 0.1, 0.1]), 0.02);
      const pocket = egg([0, 0.92, -0.095], [0.13, 0.075, 0.032]);
      f = folds(join(blend(0.035, grow(t, 0.026), arms(0.068, 0.056, 0.047), hood, pocket), ringY([0, 1.405, 0.012], 0.088, 0.02)), 0.0052, 0.46);
      hem = 0.765;
      break;
    }
    case 'jacket':
      f = folds(join(blend(0.032, grow(t, 0.024), arms(0.066, 0.053, 0.045)), collar(0.07, 0.078, 0.009, 0.012)), 0.005, 0.46);
      hem = 0.78;
      break;
    case 'shirt':
      f = folds(join(blend(0.03, grow(t, 0.013), arms(0.058, 0.047, 0.039)), collar(0.05, 0.07, 0.006, 0.014)), 0.0048, 0.45);
      hem = 0.79;
      break;
    case 'lycra':
      f = join(blend(0.03, grow(t, 0.007), arms(0.06, 0.048, 0.04)), collar(0.03, 0.066, 0.004, 0));
      hem = 0.8;
      break;
    case 'tee':
      f = folds(blend(0.03, grow(t, 0.016), arms(0.067, 0.064, 0.062), ringY([0, 1.408, 0.004], 0.07, 0.009)), 0.0045, 0.12);
      hem = 0.75;
      break;
    case 'suit': {
      // Squared shoulders, a nipped waist, lapels laid on the chest.
      const lapel = mirror((x, y, z) => {
        const edge = 0.02 + (y - 1.06) * 0.235;
        const wide = 0.058 * smooth(1.05, 1.3, y);
        const flat = Math.abs(x - edge - wide / 2) - wide / 2;
        return Math.max(flat, 1.07 - y, y - 1.4, grow(t, 0.031)(x, y, z), z - 0.02);
      });
      f = folds(join(blend(0.03, grow(t, 0.021), arms(0.064, 0.053, 0.044), mirror(egg([0.15, 1.345, 0.002], [0.056, 0.03, 0.056]))), lapel, collar(0.05, 0.078, 0.007, 0.03)), 0.0034, 0.46);
      const vee: Sdf = (x, y, z) => Math.max(Math.abs(x) - 0.004 - (y - 1.06) * 0.2, 1.06 - y, z + 0.015);
      f = cut(f, vee, 0.004);
      f = join(f, meet(grow(t, 0.012), above(0.9), 0.01), collar(0.045, 0.066, 0.006, 0.004));
      hem = 0.73;
      break;
    }
    case 'puffer': {
      const base = blend(0.035, grow(t, 0.034), arms(0.08, 0.07, 0.054), ringY([0, 1.42, 0.005], 0.085, 0.034));
      f = (x, y, z) => {
        const d = base(x, y, z);
        if (d > 0.05 || d < -0.05) return d;
        const a = (Math.abs(x) - SHOULDER[0]) * ARM_DIR[0] + (y - SHOULDER[1]) * ARM_DIR[1];
        const arm = isArm(x, y) * smooth(0, 0.06, a);
        const u = arm > 0.5 ? a : y;
        const q = Math.abs(Math.sin((u * Math.PI) / 0.066));
        return d + 0.016 * (1 - q ** 0.45) - 0.0028 * wob(x * 40, y * 30, z * 40);
      };
      hem = 0.79;
      break;
    }
    case 'coat': {
      const fall = mirror(cone([0.03, 0.98, 0], [0.045, 0.4, 0.012], 0.15, 0.185));
      const lapel = mirror((x, y, z) => {
        const edge = 0.012 + (y - 1.12) * 0.3;
        const wide = 0.08 * smooth(1.1, 1.32, y);
        return Math.max(Math.abs(x - edge - wide / 2) - wide / 2, 1.12 - y, y - 1.41, grow(t, 0.038)(x, y, z), z - 0.02);
      });
      f = folds(join(blend(0.04, grow(t, 0.028), arms(0.07, 0.058, 0.049), fall), lapel, collar(0.06, 0.084, 0.011, 0.03)), 0.005, 0.46);
      const pleat = f;
      f = (x, y, z) => pleat(x, y, z) + (y < 0.85 ? Math.sin(Math.atan2(x, -z) * 9 + wob(x * 4, y * 3, z * 4)) * 0.006 * smooth(0.85, 0.5, y) : 0);
      hem = 0.44;
      weigh = skirt;
      break;
    }
    case 'robe': {
      const fall = mirror(cone([0.02, 1.0, 0], [0.05, 0.14, 0.004], 0.14, 0.19));
      const body = folds(blend(0.04, grow(t, 0.024), arms(0.066, 0.061, 0.06), fall, ringY([0, 1.41, 0.004], 0.07, 0.01)), 0.005, 0.46);
      f = (x, y, z) => body(x, y, z) + Math.sin(Math.atan2(x, -z) * 8 + wob(x * 3, y * 2.4, z * 3) * 1.6) * 0.009 * smooth(1.0, 0.45, y);
      hem = 0.1;
      weigh = skirt;
      break;
    }
    case 'dress': {
      const fall = mirror(cone([0.02, 0.98, 0], [0.05, 0.44, 0.006], 0.115, 0.2));
      const body = folds(blend(0.035, grow(t, 0.01), arms(0.066, 0.062, 0.06), fall), 0.0034, 0.1);
      f = (x, y, z) => body(x, y, z) + Math.sin(Math.atan2(x, -z) * 13 + wob(x * 4, y * 3, z * 4)) * 0.011 * smooth(0.98, 0.6, y);
      f = cut(f, egg([0, 1.425, -0.05], [0.085, 0.075, 0.1]), 0.01);
      hem = 0.5;
      weigh = skirt;
      break;
    }
    case 'kurta': {
      const fall = mirror(cone([0.02, 1.0, 0], [0.045, 0.5, 0.004], 0.135, 0.165));
      f = folds(join(blend(0.035, grow(t, 0.018), arms(0.068, 0.056, 0.052), fall), collar(0.035, 0.07, 0.006, 0.01)), 0.0046, 0.45);
      hem = 0.52;
      weigh = skirt;
      break;
    }
  }
  // Hems: cut square, with a turned edge.
  const body = f;
  const neck: Sdf = (x, y, z) => Math.max(Math.hypot(x, (z - 0.004) * 0.92) - 0.058, 1.392 - y);
  const done: Sdf = (x, y, z) => smax(smax(smax(body(x, y, z), hem - y + Math.sin(Math.atan2(x, -z) * 3) * 0.004, 0.012), armCut(end)(x, y, z), 0.008), -neck(x, y, z), 0.006);
  return solid(done, [-0.56, Math.max(0.06, hem - 0.05), -0.32], [0.56, 1.54, 0.34], kind === 'suit' || kind === 'coat' ? 0.0075 : 0.0085, weigh, 0.06);
}

export type Legs = 'trousers' | 'jeans' | 'tights' | 'shorts' | 'bare';
export function legGeometry(kind: Legs, shape: Shape): THREE.BufferGeometry {
  const f = shape === 'f';
  const H = BODY.hipHalf;
  const hips = egg([0.045, 0.875, 0.012], f ? [0.13, 0.115, 0.118] : [0.118, 0.11, 0.108]);
  const bare = blend(0.03, cone([H, 0.83, 0.006], [H, 0.42, -0.004], f ? 0.092 : 0.088, 0.056), cone([H, 0.42, -0.002], [H, 0.1, 0.012], 0.053, 0.036), egg([H, 0.3, 0.026], [0.05, 0.1, 0.048]), egg([H, 0.43, -0.022], [0.04, 0.05, 0.035]));
  let d: Sdf;
  let low = 0.075;
  let high = 1.0;
  if (kind === 'bare' || kind === 'tights') {
    d = blend(0.06, hips, grow(bare, kind === 'tights' ? 0.003 : 0));
  } else {
    const slim = kind === 'jeans';
    const loose = blend(0.04, cone([H, 0.83, 0.006], [H, 0.42, -0.004], 0.1, slim ? 0.07 : 0.078), cone([H, 0.42, -0.004], [H, 0.06, 0.014], slim ? 0.068 : 0.077, slim ? 0.058 : 0.072));
    d = blend(0.06, grow(hips, 0.012), kind === 'shorts' ? cone([H, 0.83, 0.004], [H * 1.08, 0.42, 0], 0.104, 0.1) : loose);
    if (kind === 'shorts') low = 0.46;
    const base = d;
    d = (x, y, z) => {
      const v = base(x, y, z);
      if (Math.abs(v) > 0.04) return v;
      const side = x < 0 ? 2.4 : 0;
      const knee = Math.exp(-(((y - 0.43) / 0.06) ** 2));
      const hem = Math.exp(-(((y - 0.11) / 0.06) ** 2));
      const crotch = Math.exp(-(((y - 0.76) / 0.05) ** 2)) * smooth(0.02, -0.06, z);
      return v - 0.0052 * Math.sin(y * 88 + wob(x * 20 + side, y * 12, z * 22) * 2.7) * (knee + hem * 1.1 + crotch * 0.8 + 0.12) - 0.0022 * wob(x * 22 + side, y * 6, z * 22);
    };
  }
  const gap: Sdf = (x, y, z) => smax(d(Math.abs(x), y, z), 0.004 - Math.abs(x) + smooth(0.72, 0.8, y) * 0.1, 0.02);
  const done: Sdf = (x, y, z) => smax(smax(gap(x, y, z), low - y, 0.01), y - high, 0.01);
  return solid(done, [-0.26, low - 0.04, -0.22], [0.26, 1.04, 0.24], 0.0085, legs);
}

export type Shoe = 'trainer' | 'leather' | 'boot';
export function shoeGeometry(kind: Shoe): THREE.BufferGeometry {
  const H = BODY.hipHalf;
  const toe = kind === 'leather' ? -0.17 : -0.162;
  const upperPart = blend(0.04, cone([H, 0.05, 0.045], [H + 0.004, 0.034, toe + 0.045], 0.042, 0.036), egg([H, 0.085, 0.02], [0.04, kind === 'boot' ? 0.11 : 0.06, 0.05]), egg([H + 0.005, 0.03, toe + 0.05], [0.042, 0.03, 0.05]));
  const mouth = egg([H, kind === 'boot' ? 0.22 : 0.15, 0.02], [0.033, 0.06, 0.042]);
  const sole: Sdf = (x, y, z) => {
    const t = smooth(0.08, toe, z);
    const half = 0.035 + 0.012 * Math.sin(t * Math.PI) + 0.004 * t;
    const len = Math.max(z - 0.075, toe - 0.008 - z);
    const corner = Math.hypot(Math.max(0, Math.abs(x - H - 0.005 * t) - half + 0.03), Math.max(0, len + 0.04)) - 0.04;
    const tall = kind === 'trainer' ? 0.028 + 0.01 * smooth(0, 0.08, z) : 0.016 + (z > 0.02 ? 0.012 : 0);
    return Math.max(corner, y - tall, -y);
  };
  const tongue = kind === 'trainer' ? [cone([H, 0.09, -0.03], [H, 0.125, -0.012], 0.022, 0.018)] : [];
  const f = mirror(join(cut(meet(join(upperPart, ...tongue), above(0.006), 0.004), mouth, 0.01), sole));
  return solid(f, [-0.16, -0.012, -0.21], [0.16, 0.24, 0.11], 0.0052, (x, y) => (kind === 'boot' ? pair(x < 0 ? JOINT.footL : JOINT.footR, x < 0 ? JOINT.shinL : JOINT.shinR, smooth(0.1, 0.17, y)) : [[x < 0 ? JOINT.footL : JOINT.footR, 1]]), 0.03);
}

/** Bare forearms (under short sleeves), and the neck and throat. */
export function skinGeometry(shape: Shape, bare: boolean): THREE.BufferGeometry {
  const f = shape === 'f';
  if (!bare) return solid(blend(0.03, meet(grow(trunk(shape), -0.003), above(1.3), 0.02), cone([0, 1.36, 0.012], [0, 1.43, 0.02], 0.058, 0.056)), [-0.2, 1.28, -0.2], [0.2, 1.5, 0.2], 0.0085, upper);
  const arm = mirror(blend(0.03, cone([SHOULDER[0] - 0.01, SHOULDER[1] - 0.01, 0], E, f ? 0.045 : 0.05, f ? 0.036 : 0.041), cone(E, W, f ? 0.039 : 0.044, f ? 0.025 : 0.029), egg([E[0] + 0.015, E[1] - 0.06, 0], [0.038, 0.07, 0.04])));
  const chest = meet(grow(trunk(shape), -0.002), above(1.22), 0.02);
  return solid(blend(0.03, arm, chest), [-0.53, 0.8, -0.2], [0.53, 1.46, 0.2], 0.0085, upper);
}

/** One hand (the right); `curl` 0 hangs loose, 1 holds something. */
export function handGeometry(side: -1 | 1, curl: number): THREE.BufferGeometry {
  // Built hanging from a wrist at the origin: palm faces the thigh (-x for the right hand), thumb forward (-z).
  const palm = blend(0.02, egg([0, -0.045, 0], [0.0155, 0.052, 0.039]), cone([0, 0.04, 0], [0, -0.01, 0], 0.027, 0.023), egg([-0.006, -0.035, -0.024], [0.017, 0.032, 0.018]));
  const fingers: Sdf[] = [];
  const reach = [0.07, 0.078, 0.072, 0.056];
  for (let i = 0; i < 4; i++) {
    const z = -0.029 + i * 0.0192;
    const r = i === 3 ? 0.0075 : 0.0088;
    const L = reach[i]!;
    const at: [number, number, number][] = [[0, -0.086 + Math.abs(i - 1.2) * 0.003, z]];
    let a = 0.12 + curl * 0.75 + i * 0.03;
    for (const share of [0.44, 0.31, 0.25]) {
      const p = at[at.length - 1]!;
      at.push([p[0] - Math.sin(a) * L * share, p[1] - Math.cos(a) * L * share, p[2] + (z > 0 ? 0.001 : -0.0005)]);
      a += 0.2 + curl * 0.85;
    }
    for (let k = 0; k < 3; k++) fingers.push(cone(at[k]!, at[k + 1]!, r * (1 - k * 0.08), r * (1 - (k + 1) * 0.08)));
  }
  const t0: V = [-0.006, -0.02, -0.032];
  const t1: V = [-0.014 - curl * 0.012, -0.055, -0.052 + curl * 0.004];
  const t2: V = [-0.02 - curl * 0.026, -0.083, -0.053 + curl * 0.012];
  const thumb = blend(0.008, cone(t0, t1, 0.0125, 0.0105), cone(t1, t2, 0.0105, 0.0085));
  const finger: Sdf = (x, y, z) => {
    let d = Infinity;
    for (const q of fingers) d = smin(d, q(x, y, z), 0.005);
    return d;
  };
  const f: Sdf = (x, y, z) => smin(smin(palm(x, y, z), finger(x, y, z), 0.014), thumb(x, y, z), 0.014);
  const g = solid(side > 0 ? f : (x, y, z) => f(-x, y, z), [-0.09, -0.2, -0.085], [0.09, 0.07, 0.06], 0.0034, only(side > 0 ? JOINT.handR : JOINT.handL), 0.02);
  // Into the modelled pose.
  const R = new THREE.Matrix4().makeTranslation(side * SHOULDER[0], SHOULDER[1], SHOULDER[2]).multiply(new THREE.Matrix4().makeRotationZ(side * 0.45)).multiply(new THREE.Matrix4().makeTranslation(0, -BODY.upperArm - 0.235, 0));
  g.applyMatrix4(R);
  return g;
}

// ---------------------------------------------------------------------------
// Heads. Local to the base of the skull, -z forward; moved up to the neck at the end.

export interface Face {
  jaw: number;
  chin: number;
  nose: number;
  noseWide: number;
  bridge: number;
  lips: number;
  cheek: number;
  brow: number;
  long: number;
  ear: number;
}
/** A spread of faces. Picked by the appearance seed alone: no feature goes with any complexion. */
export const FACES: readonly Face[] = [
  { jaw: 1, chin: 1, nose: 1, noseWide: 1, bridge: 1, lips: 1, cheek: 1, brow: 1, long: 1, ear: 1 },
  { jaw: 1.16, chin: 1.2, nose: 1.14, noseWide: 1.08, bridge: 1.2, lips: 0.8, cheek: 0.9, brow: 1.35, long: 1.05, ear: 1.1 },
  { jaw: 0.86, chin: 0.85, nose: 0.86, noseWide: 0.92, bridge: 0.8, lips: 1.2, cheek: 1.12, brow: 0.55, long: 0.97, ear: 0.92 },
  { jaw: 0.98, chin: 1.02, nose: 1.0, noseWide: 1.34, bridge: 0.72, lips: 1.5, cheek: 1.08, brow: 0.9, long: 1, ear: 0.95 },
  { jaw: 0.92, chin: 0.95, nose: 1.24, noseWide: 0.94, bridge: 1.35, lips: 0.9, cheek: 0.96, brow: 1.05, long: 1.07, ear: 1.06 },
  { jaw: 1.1, chin: 0.92, nose: 0.9, noseWide: 1.14, bridge: 0.66, lips: 1.08, cheek: 1.24, brow: 0.7, long: 0.95, ear: 0.96 },
  { jaw: 0.82, chin: 1.05, nose: 0.95, noseWide: 0.88, bridge: 1.05, lips: 1.36, cheek: 1.2, brow: 0.5, long: 1.02, ear: 0.9 },
  { jaw: 1.22, chin: 1.1, nose: 1.08, noseWide: 1.26, bridge: 0.95, lips: 1.22, cheek: 0.94, brow: 1.2, long: 1, ear: 1.12 },
];
export const EYE: V = [0.0315, 0.122, -0.0815];
const cranium: Sdf = egg([0, 0.148, 0.012], [0.0765, 0.095, 0.0965]);

export function headSdf(q: Face): Sdf {
  const L = q.long;
  const face = egg([0, 0.088, -0.03], [0.0605, 0.08 * L, 0.06]);
  const jaw = blend(0.02, cone([0.047 * q.jaw, 0.066, 0.002], [0.038 * q.jaw, 0.026, -0.022], 0.02, 0.018), cone([0.038 * q.jaw, 0.026, -0.022], [0.006, 0.01, -0.066], 0.018, 0.0185));
  const chin = egg([0, 0.012, -0.071], [0.018 * q.jaw, 0.0165 * q.chin, 0.0165 * q.chin]);
  const cheek = egg([0.0425, 0.094, -0.057], [0.02, 0.0185, 0.019 * q.cheek]);
  const brow = cone([0.012, 0.1425, -0.0835], [0.046, 0.142, -0.064], 0.0092 + 0.0024 * q.brow, 0.009);
  const socket = egg([0.0315, 0.1235, -0.099], [0.021, 0.0135, 0.0155]);
  const n = q.nose;
  const bridge = cone([0, 0.1335, -0.0865 - 0.003 * q.bridge], [0, 0.089, -0.1025 - 0.0085 * n], 0.0078, 0.0112);
  const tip = ball([0, 0.0855, -0.1045 - 0.0085 * n], 0.0118 * (0.75 + 0.25 * q.noseWide));
  const wing = egg([0.0118 * q.noseWide, 0.0822, -0.0985 - 0.003 * n], [0.0078 * q.noseWide, 0.0088, 0.0112]);
  const nostril = egg([0.0066 * q.noseWide, 0.0755, -0.1045 - 0.005 * n], [0.0032 * q.noseWide, 0.0045, 0.0052]);
  const muzzle = egg([0, 0.052, -0.072], [0.031, 0.026, 0.0235]);
  const F = q.lips;
  const lipU = blend(0.006, cone([0.0035, 0.0555 + 0.0012 * F, -0.0955], [0.0215, 0.0512, -0.0838], 0.0036 + 0.0021 * F, 0.0022));
  const lipL = cone([0, 0.0462 - 0.001 * F, -0.0948], [0.0185, 0.0496, -0.0846], 0.0042 + 0.0026 * F, 0.0024);
  const seam = cone([0, 0.0513, -0.1015], [0.0225, 0.0505, -0.0872], 0.0016, 0.0014);
  const ear = cut(egg([0.0785, 0.108, 0.012], [0.0078, 0.0285 * q.ear, 0.0175 * q.ear]), egg([0.0865, 0.11, 0.0095], [0.0055, 0.0195 * q.ear, 0.0105]), 0.004);
  const lid = ball(EYE, 0.0149);
  // The gap between the lids: a long almond.
  const gap: Sdf = (x, y, z) => {
    const u = (x - EYE[0]) / 0.0148;
    const h = 0.0054 * Math.max(0, 1 - u * u);
    return Math.max(Math.abs(y - EYE[1] + 0.0008 - u * 0.0008) - h, z - EYE[2]);
  };
  const neck = blend(0.03, cone([0, -0.12, 0.018], [0, 0.03, 0.016], 0.058, 0.0505), cone([0.028, 0.03, 0.03], [0.012, -0.07, -0.028], 0.014, 0.012));
  return mirror((x, y, z) => {
    let d = smin(cranium(x, y, z), face(x, y, z), 0.035);
    d = smin(d, jaw(x, y, z), 0.026);
    d = smin(d, chin(x, y, z), 0.018);
    d = smin(d, cheek(x, y, z), 0.022);
    d = smin(d, brow(x, y, z), 0.034);
    d = smin(d, muzzle(x, y, z), 0.024);
    d = smax(d, -socket(x, y, z), 0.013);
    d = smin(d, smin(bridge(x, y, z), smin(tip(x, y, z), wing(x, y, z), 0.007), 0.009), 0.0085);
    d = smax(d, -nostril(x, y, z), 0.003);
    d = smin(d, smin(lipU(x, y, z), lipL(x, y, z), 0.0012), 0.0055);
    d = smax(d, -seam(x, y, z), 0.0024);
    d = smin(d, smax(lid(x, y, z), -gap(x, y, z), 0.0012), 0.0036);
    d = smin(d, ear(x, y, z), 0.005);
    return smin(d, neck(x, y, z), 0.026);
  });
}
const lift = (g: THREE.BufferGeometry): THREE.BufferGeometry => g.translate(0, HEAD_Y, 0);
/** Solid in head space, skinned to the head (and the chest, at the neck). */
const headSolid = (f: Sdf, min: V, max: V, step: number, weigh: Weigh = only(JOINT.head), ao = 0.02): THREE.BufferGeometry => lift(solid(f, min, max, step, (x, y, z) => weigh(x, y + HEAD_Y, z), ao));

export const headGeometry = (q: Face): THREE.BufferGeometry => headSolid(headSdf(q), [-0.1, -0.13, -0.135], [0.1, 0.255, 0.125], 0.0026, headWeigh, 0.014);
export function eyesGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(0.0129, 28, 20).rotateX(-Math.PI / 2);
  const both: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) both.push(g.clone().translate(s * EYE[0], EYE[1] + HEAD_Y, EYE[2]));
  const pos = new Float32Array(both.flatMap((b) => [...b.getAttribute('position').array]));
  const nor = new Float32Array(both.flatMap((b) => [...b.getAttribute('normal').array]));
  const n = pos.length / 3;
  const half = n / 2;
  const idx = [...g.index!.array];
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('aOpen', new THREE.BufferAttribute(new Float32Array(n).fill(0.85), 1));
  const si = new Uint16Array(n * 4);
  const sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    si[i * 4] = JOINT.head;
    sw[i * 4] = 1;
  }
  out.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  out.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  out.setIndex([...idx, ...idx.map((i) => i + half)]);
  return out;
}

// ---------------------------------------------------------------------------
// Hair and hats

export type Hair = 'short' | 'crop' | 'bob' | 'long' | 'bun' | 'afro' | 'beanie' | 'cap' | 'flatcap' | 'sunhat' | 'hijab' | 'kufi' | 'hardhat' | 'cyclehelmet' | 'helmet' | 'hood';
const scalp = (r: number): Sdf => grow(blend(0.035, cranium, egg([0, 0.1, 0.02], [0.066, 0.075, 0.078])), r);
/** Above the hairline: high at the brow, past the ears, down to the nape. */
const hairline = (front: number, nape: number): Sdf => (x, y, z) => {
  const t = smooth(-0.085, 0.095, z);
  const side = smooth(0.035, 0.07, Math.abs(x));
  const line = front + (nape - front) * t - side * 0.05 * smooth(-0.075, -0.03, z) * smooth(0.05, 0, z);
  return line - y;
};
/** Locks: ridges that run down from the crown. */
const locks = (f: Sdf, n: number, depth: number, curl = 0): Sdf => (x, y, z) => {
  const d = f(x, y, z);
  if (d > 0.03 || d < -0.03) return d;
  const a = Math.atan2(x, z + 0.005);
  return d - depth * (Math.sin(a * n + wob(x * 30, y * 20 + curl * y * 60, z * 30) * 2.2) * 0.6 + wob(x * 70, y * 26, z * 70) * 0.6);
};

/** `alone`: a hat without the head of hair under it, and nothing thinner than a coarse one can hold. */
export function hairGeometry(kind: Hair, alone = false): THREE.BufferGeometry {
  const none: Sdf = () => 1;
  const thin = alone ? 0.0055 : 0.0028;
  const B: [V, V] = [[-0.16, -0.36, -0.2], [0.16, 0.36, 0.2]];
  const make = (f: Sdf, step = 0.004, weigh: Weigh = only(JOINT.head)): THREE.BufferGeometry => headSolid(f, B[0], B[1], step, weigh, 0.03);
  const sides = alone ? none : meet(scalp(0.005), hairline(0.15, 0.03), 0.01);
  switch (kind) {
    case 'crop':
      return make(locks(meet(scalp(0.0075), hairline(0.183, 0.035), 0.008), 60, 0.0012));
    case 'short': {
      const quiff = egg([0.01, 0.222, -0.052], [0.062, 0.03, 0.05]);
      return make(locks(blend(0.025, meet(scalp(0.014), hairline(0.186, 0.04), 0.012), quiff, egg([0, 0.225, 0.015], [0.07, 0.035, 0.07])), 26, 0.003));
    }
    case 'bob': {
      const curtain = mirror(blend(0.03, cone([0.082, 0.17, 0.0], [0.083, 0.02, 0.0], 0.02, 0.026), egg([0.035, 0.07, 0.075], [0.07, 0.09, 0.045])));
      const fringe = egg([0, 0.196, -0.075], [0.06, 0.028, 0.03]);
      return make(locks(blend(0.025, meet(scalp(0.016), hairline(0.18, 0.05), 0.012), curtain, fringe), 30, 0.0028));
    }
    case 'long': {
      const fall = mirror(blend(0.035, cone([0.08, 0.17, 0.002], [0.092, -0.08, 0.0], 0.02, 0.024), cone([0.092, -0.08, 0.0], [0.075, -0.19, 0.012], 0.024, 0.014), cone([0.03, 0.13, 0.085], [0.05, -0.2, 0.085], 0.045, 0.03)));
      return make(locks(blend(0.03, meet(scalp(0.015), hairline(0.188, 0.05), 0.012), fall), 34, 0.0034, 1), 0.0045, (x, y, z) => {
        void x;
        void z;
        return pair(JOINT.chest, JOINT.head, smooth(HEAD_Y - 0.2, HEAD_Y - 0.02, y));
      });
    }
    case 'bun':
      return make(locks(blend(0.016, meet(scalp(0.0105), hairline(0.185, 0.045), 0.012), ball([0, 0.222, 0.095], 0.046)), 40, 0.0017));
    case 'afro': {
      const f = blend(0.05, egg([0, 0.195, 0.03], [0.142, 0.122, 0.132]), egg([0, 0.11, 0.07], [0.118, 0.09, 0.085]));
      const open = cut(f, egg([0, 0.07, -0.11], [0.085, 0.105, 0.09]), 0.03);
      return make((x, y, z) => open(x, y, z) - 0.0045 * wob(x * 170, y * 170, z * 170) - 0.004 * wob(x * 60, y * 60, z * 60));
    }
    case 'beanie': {
      const f = meet(blend(0.03, scalp(0.016), egg([0, 0.24, 0.025], [0.07, 0.055, 0.075])), (_, y, z) => 0.158 - z * 0.28 - y, 0.006);
      const cuff: Sdf = (x, y, z) => Math.max(scalp(0.0225)(x, y, z), Math.abs(y - 0.182 + z * 0.28) - 0.026);
      const ribs: Sdf = (x, y, z) => Math.sin(Math.atan2(x, z) * 44) * 0.0011 + smin(f(x, y, z), cuff(x, y, z), 0.006);
      return make(join(ribs, sides), 0.0042);
    }
    case 'cap': {
      const dome = meet(scalp(0.015), (_, y, z) => 0.166 - z * 0.1 - y, 0.004);
      const peak: Sdf = (x, y, z) => {
        const r = Math.hypot(x / 0.074, (z + 0.095) / 0.085) - 1;
        const dip = 0.172 - x * x * 5.5 + (z + 0.09) * 0.16;
        return Math.max(r * 0.07, Math.abs(y - dip) - thin, z + 0.07);
      };
      return make(join(blend(0.006, dome, peak), ball([0, 0.2605, 0.012], 0.007), sides), 0.0042);
    }
    case 'flatcap':
      return make(join(blend(0.02, meet(egg([0, 0.215, -0.012], [0.098, 0.047, 0.128]), above(0.17), 0.01), meet(scalp(0.012), (_, y, z) => 0.165 - z * 0.15 - y, 0.006), egg([0, 0.182, -0.115], [0.06, 0.009, 0.035])), sides), 0.0042);
    case 'sunhat': {
      const brim: Sdf = (x, y, z) => Math.max(Math.hypot(x, z * 0.95) - 0.205, Math.abs(y - 0.172 + Math.hypot(x, z) ** 2 * 0.55 + Math.sin(Math.atan2(x, z) * 3) * 0.004) - thin);
      const crown = meet(egg([0, 0.2, 0.006], [0.097, 0.085, 0.112]), above(0.168), 0.004);
      return headSolid(join(blend(0.008, crown, brim), sides), [-0.23, -0.02, -0.23], [0.23, 0.32, 0.23], 0.0045, only(JOINT.head), 0.03);
    }
    case 'hijab': {
      const over = blend(0.03, scalp(0.014), egg([0, 0.07, 0.0], [0.085, 0.11, 0.095]), egg([0, -0.05, 0.0], [0.095, 0.085, 0.105]), egg([0, -0.135, 0.0], [0.15, 0.05, 0.13]));
      const face = egg([0, 0.093, -0.115], [0.057, 0.083, 0.085]);
      const f = cut(over, face, 0.012);
      const drape: Sdf = (x, y, z) => f(x, y, z) - 0.0042 * Math.sin((y + x * 0.5) * 95 + wob(x * 16, y * 14, z * 16) * 2.6) * smooth(0.12, -0.02, y) - 0.002 * wob(x * 34, y * 30, z * 34);
      return headSolid(drape, [-0.2, -0.22, -0.2], [0.2, 0.28, 0.2], 0.0045, (_, y) => pair(JOINT.chest, JOINT.head, smooth(HEAD_Y - 0.11, HEAD_Y + 0.01, y)), 0.03);
    }
    case 'kufi':
      return make(join(meet(meet(scalp(0.012), above(0.188), 0.003), below(0.262), 0.012), sides), 0.0042);
    case 'hardhat': {
      const dome = meet(egg([0, 0.185, 0.008], [0.116, 0.112, 0.135]), above(0.178), 0.004);
      const brim: Sdf = (x, y, z) => Math.max(Math.hypot(x / 0.128, (z + 0.008) / (z < 0 ? 0.178 : 0.146)) * 0.13 - 0.13, Math.abs(y - 0.18) - 0.004);
      const ridge: Sdf = (x, y, z) => Math.max(egg([0, 0.185, 0.008], [0.122, 0.119, 0.141])(x, y, z), Math.abs(x) - 0.017, 0.19 - y);
      return headSolid(join(blend(0.008, dome, brim, ridge), sides), [-0.16, -0.02, -0.21], [0.16, 0.33, 0.18], 0.0042, only(JOINT.head), 0.03);
    }
    case 'cyclehelmet': {
      const shell = meet(egg([0, 0.19, 0.016], [0.112, 0.1, 0.148]), (_, y, z) => 0.188 - z * 0.12 - y, 0.01);
      const vents: Sdf = (x, y, z) => Math.max(Math.abs(Math.abs(Math.abs(x) - 0.034) - 0.018) - 0.008, Math.abs(Math.abs(z - 0.02) - 0.052) - 0.034, 0.215 - y, -grow(scalp(0.016), 0.004)(x, y, z));
      const strap = mirror(blend(0.004, cone([0.082, 0.19, -0.03], [0.066, 0.07, -0.005], 0.0035, 0.0035), cone([0.082, 0.18, 0.04], [0.066, 0.07, -0.005], 0.0035, 0.0035), cone([0.066, 0.07, -0.005], [0.02, -0.012, -0.045], 0.0035, 0.0035)));
      return make(join(cut(shell, vents, 0.006), strap, alone ? none : meet(scalp(0.006), hairline(0.18, 0.03), 0.01)), 0.0042);
    }
    case 'helmet': {
      // On its own it is open from the brow down and stops at the jaw.
      if (alone) return headSolid(meet(cut(egg([0, 0.155, 0.006], [0.118, 0.135, 0.142]), blend(0.02, egg([0, 0.09, -0.13], [0.086, 0.092, 0.115]), egg([0, 0.0, -0.1], [0.08, 0.1, 0.11])), 0.01), above(0.045), 0.02), [-0.16, -0.04, -0.18], [0.16, 0.32, 0.18], 0.0045, only(JOINT.head), 0.03);
      const shell = cut(egg([0, 0.15, 0.006], [0.125, 0.148, 0.145]), egg([0, 0.105, -0.14], [0.082, 0.07, 0.085]), 0.012);
      return headSolid(meet(shell, above(-0.005), 0.02), [-0.16, -0.04, -0.18], [0.16, 0.32, 0.18], 0.0045, only(JOINT.head), 0.03);
    }
    case 'hood': {
      const out = blend(0.04, scalp(0.034), egg([0, 0.2, 0.05], [0.1, 0.1, 0.115]), egg([0, -0.01, 0.01], [0.1, 0.1, 0.11]), egg([0, -0.11, 0.005], [0.14, 0.055, 0.115]));
      const face = blend(0.03, egg([0, 0.105, -0.12], [0.07, 0.105, 0.1]), egg([0, 0.02, -0.11], [0.04, 0.05, 0.06]));
      const inside = grow(scalp(0.018), 0);
      const f = cut(cut(out, face, 0.016), inside, 0.01);
      return headSolid((x, y, z) => f(x, y, z) - 0.004 * wob(x * 30, y * 26, z * 30), [-0.18, -0.19, -0.19], [0.18, 0.33, 0.2], 0.0045, (_, y) => pair(JOINT.chest, JOINT.head, smooth(HEAD_Y - 0.09, HEAD_Y + 0.02, y)), 0.04);
    }
  }
}
/**
 * The snatcher's balaclava: one knitted shell for head, face and neck, an eye slot, ribs round the slot. Stands in for the
 * whole sculpted face, which is the finest thing on a person: fewer triangles, and nobody's features.
 */
export function balaclavaGeometry(): THREE.BufferGeometry {
  const shell = blend(0.03, scalp(0.009), egg([0, 0.088, -0.03], [0.068, 0.088, 0.066]), egg([0, 0.03, -0.045], [0.05, 0.05, 0.05]), cone([0, -0.12, 0.018], [0, 0.04, 0.0], 0.062, 0.056));
  const slot: Sdf = (x, y, z) => Math.max(Math.abs(y - EYE[1] + 0.002) - 0.0145 + 0.06 * x * x, Math.abs(x) - 0.057, -(z + 0.05));
  const f = cut(shell, slot, 0.006);
  const knit: Sdf = (x, y, z) => f(x, y, z) + 0.0007 * Math.sin(Math.atan2(x, -z) * 70) * smooth(0.005, -0.03, Math.abs(y - EYE[1]) - 0.03);
  return headSolid(knit, [-0.11, -0.14, -0.13], [0.11, 0.26, 0.13], 0.0042, headWeigh, 0.03);
}
/** Skin seen through the eye slot: the brow and the bridge of the nose, no more. */
export function browGeometry(): THREE.BufferGeometry {
  const f = blend(0.01, egg([0, EYE[1] + 0.002, -0.07], [0.058, 0.024, 0.028]), cone([0, EYE[1] + 0.008, -0.088], [0, EYE[1] - 0.02, -0.098], 0.008, 0.01));
  return headSolid(cut(f, mirror(ball(EYE, 0.0135)), 0.002), [-0.08, 0.06, -0.12], [0.08, 0.17, -0.03], 0.003, only(JOINT.head), 0.02);
}

export function beardGeometry(q: Face): THREE.BufferGeometry {
  const h = grow(headSdf(q), 0.0055);
  const zone: Sdf = (x, y, z) => {
    const side = Math.abs(x);
    const top = 0.034 + smooth(0.02, 0.07, side) * 0.075;
    const lip = Math.max(Math.abs(y - 0.0505) - 0.0115, side - 0.0265, z + 0.06);
    const tash = Math.max(Math.abs(y - 0.0665) - 0.006, side - 0.03, z + 0.06);
    return Math.max(Math.min(y - top, tash), -0.032 - y, z - 0.012, -lip);
  };
  const f = meet(h, zone, 0.006);
  return headSolid((x, y, z) => f(x, y, z) - 0.0012 * wob(x * 190, y * 120, z * 190), [-0.09, -0.06, -0.13], [0.09, 0.14, 0.04], 0.003, headWeigh, 0.012);
}
export function glassesGeometry(): THREE.BufferGeometry {
  const rim: Sdf = (x, y, z) => {
    const u = (Math.abs(x) - 0.033) / 1.12;
    const v = y - 0.121;
    const r = Math.hypot(u, v) - 0.0215;
    return Math.hypot(r, z + 0.1065 - Math.abs(x) * 0.16) - 0.0019;
  };
  const bits = mirror(join(cone([0, 0.126, -0.107], [0.012, 0.125, -0.106], 0.0018, 0.0018), cone([0.057, 0.127, -0.097], [0.078, 0.124, 0.015], 0.0019, 0.0019), cone([0.078, 0.124, 0.015], [0.077, 0.102, 0.03], 0.0019, 0.0016)));
  return headSolid(join(rim, bits), [-0.1, 0.08, -0.13], [0.1, 0.16, 0.05], 0.0016, only(JOINT.head), 0.01);
}

// ---------------------------------------------------------------------------
// Carried

export function packGeometry(big: boolean): THREE.BufferGeometry {
  const k = big ? 1.45 : 1;
  const sack = big
    ? block([0, 1.1, 0.3], [0.235, 0.25, 0.17], 0.03)
    : blend(0.03, block([0, 1.13, 0.2], [0.145, 0.2, 0.075], 0.05), block([0, 1.05, 0.275], [0.115, 0.1, 0.04], 0.03), cone([-0.03, 1.36, 0.17], [0.03, 1.36, 0.17], 0.012, 0.012));
  void k;
  const strap = mirror((x, y, z) => {
    const cx = 0.105 + Math.max(0, 1.2 - y) * 0.16;
    const body = trunk('m')(x, y, z);
    return Math.max(Math.abs(x - cx) - 0.024, Math.abs(body - 0.044) - 0.007, 0.98 - y, y - 1.46);
  });
  return solid(join(sack, strap), [-0.28, 0.82, -0.22], [0.28, 1.46, 0.5], 0.008, only(JOINT.chest), 0.05);
}

// ---------------------------------------------------------------------------
// Bags, and the dog. Not skinned: each hangs from (or stands on) its own origin.

const still = (f: Sdf, min: V, max: V, step: number): THREE.BufferGeometry => {
  const g = solid(f, min, max, step, only(0), 0.03);
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  return g;
};
const loop = (y0: number, y1: number, half: number, z: number, r: number): Sdf => mirror(blend(0.01, cone([half, y0, z], [half * 0.62, y1 + 0.03, z * 0.5], r, r), cone([half * 0.62, y1 + 0.03, z * 0.5], [0, y1, 0], r, r)));
/** Hung from the hand at the origin, long side along z. */
export function bagGeometry(kind: 'tote' | 'shopping' | 'briefcase'): THREE.BufferGeometry {
  const turn = (f: Sdf): Sdf => (x, y, z) => f(z, y, x);
  if (kind === 'briefcase') return still(turn(join(block([0, -0.22, 0], [0.2, 0.145, 0.042], 0.016), loop(-0.075, 0, 0.06, 0, 0.0085), block([0, -0.13, -0.044], [0.016, 0.03, 0.004], 0.003))), [-0.07, -0.4, -0.23], [0.07, 0.03, 0.23], 0.006);
  const deep = kind === 'shopping' ? 0.075 : 0.04;
  const sack: Sdf = (x, y, z) => block([0, -0.36, 0], [0.16 + (y + 0.36) * 0.05, 0.19, deep * (kind === 'tote' ? 1.2 - (y + 0.36) * 1.6 : 1)], 0.014)(x, y, z) - 0.003 * wob(x * 22, y * 18, z * 22);
  return still(turn(join(sack, loop(-0.18, 0, 0.085, deep * 0.8, 0.0055), loop(-0.18, 0, 0.085, -deep * 0.8, 0.0055))), [-0.12, -0.58, -0.22], [0.12, 0.03, 0.22], 0.006);
}
/** A terrier: feet at 0, facing -z. */
export function dogGeometry(): THREE.BufferGeometry {
  const body = blend(0.05, egg([0, 0.27, -0.1], [0.085, 0.095, 0.11]), egg([0, 0.275, 0.1], [0.08, 0.085, 0.12]), cone([0, 0.31, -0.17], [0, 0.4, -0.235], 0.058, 0.05), egg([0, 0.43, -0.265], [0.056, 0.052, 0.062]), cone([0, 0.415, -0.3], [0, 0.4, -0.365], 0.036, 0.024));
  const limbs = mirror(blend(0.02, cone([0.052, 0.26, -0.15], [0.056, 0.13, -0.15], 0.04, 0.022), cone([0.056, 0.13, -0.15], [0.056, 0.02, -0.155], 0.021, 0.018), egg([0.056, 0.016, -0.167], [0.023, 0.016, 0.032]), cone([0.052, 0.27, 0.16], [0.06, 0.15, 0.2], 0.052, 0.024), cone([0.06, 0.15, 0.2], [0.058, 0.02, 0.17], 0.021, 0.017), egg([0.058, 0.016, 0.158], [0.022, 0.016, 0.032])));
  const ears = mirror(blend(0.01, cone([0.036, 0.465, -0.25], [0.056, 0.505, -0.245], 0.017, 0.009)));
  const tail = cone([0, 0.33, 0.19], [0, 0.43, 0.24], 0.018, 0.009);
  const nose = egg([0, 0.407, -0.386], [0.013, 0.011, 0.01]);
  const all = blend(0.022, body, limbs, ears, tail);
  return still((x, y, z) => Math.min(all(x, y, z) - 0.0035 * wob(x * 95, y * 70, z * 80), nose(x, y, z)), [-0.14, -0.01, -0.42], [0.14, 0.54, 0.28], 0.006);
}

/**
 * GFX-MAP, step 176: the Patrol's dog's joints: whose child each is, and where. Chest, hips, head; fore legs (shoulder, wrist) left then right;
 * hind legs (hip, stifle, hock) left then right; the tail's two.
 */
export const DOG_JOINTS: readonly (readonly [parent: number, at: V])[] = [
  [-1, [0, 0.5, -0.12]], [0, [0, 0.52, 0.1]], [0, [0, 0.6, -0.33]],
  [0, [-0.085, 0.42, -0.23]], [3, [-0.088, 0.2, -0.205]], [0, [0.085, 0.42, -0.23]], [5, [0.088, 0.2, -0.205]],
  [1, [-0.08, 0.45, 0.29]], [7, [-0.09, 0.3, 0.25]], [8, [-0.088, 0.165, 0.39]], [1, [0.08, 0.45, 0.29]], [10, [0.09, 0.3, 0.25]], [11, [0.088, 0.165, 0.39]],
  [1, [0, 0.55, 0.42]], [13, [0, 0.42, 0.56]],
];
const dogTrunk = blend(0.07, egg([0, 0.485, -0.17], [0.13, 0.168, 0.2]), egg([0, 0.5, 0.05], [0.108, 0.115, 0.2]), egg([0, 0.505, 0.28], [0.1, 0.105, 0.15]));
const dogWeigh: Weigh = (x, y, z) => {
  const side = smooth(0.02, 0.05, Math.abs(x)) * (1 - smooth(0.31, 0.43, y));
  const fore = side * (1 - smooth(-0.1, -0.03, z));
  const hind = side * smooth(0.12, 0.19, z);
  const tail = smooth(0.41, 0.47, z - Math.max(0, 0.36 - y)) * (1 - hind);
  const head = (1 - smooth(-0.42, -0.27, z + (0.62 - y) * 0.5)) * (1 - fore);
  const back = smooth(-0.08, 0.24, z);
  const rest = Math.max(0, 1 - fore - hind - tail - head);
  const [f, h] = x < 0 ? [3, 7] : [5, 10];
  const wrist = 1 - smooth(0.17, 0.23, y);
  const stifle = 1 - smooth(0.26, 0.34, y);
  const hock = 1 - smooth(0.14, 0.19, y);
  const tip = smooth(0.52, 0.6, z);
  return [[0, rest * (1 - back)], [1, rest * back], [2, head], [f, fore * (1 - wrist)], [f + 1, fore * wrist], [h, hind * (1 - stifle)], [h + 1, hind * (stifle - hock * stifle)], [h + 2, hind * hock * stifle], [13, tail * (1 - tip)], [14, tail * tip]];
};
/** A paw: the pad's body and four arched toes, the middle two in front. `z`: its middle. */
const dogPaw = (z: number): Sdf => {
  const x = 0.088;
  const toe = (dx: number, dz: number): Sdf => blend(0.006, egg([x + dx, 0.026, z - 0.024 + dz], [0.0115, 0.02, 0.026]), egg([x + dx * 1.08, 0.014, z - 0.046 + dz], [0.0095, 0.0135, 0.016]));
  return blend(0.005, egg([x, 0.032, z], [0.03, 0.028, 0.038]), toe(-0.026, 0.013), toe(-0.0088, 0), toe(0.0088, 0), toe(0.026, 0.013));
};
/** Where the finer-cut feet and shins take over from the body (m up): both left open there, so the light runs on across. */
const DOG_SHIN = 0.215;
const DOG_ANKLE = 0.0735;
export function patrolDogGeometry(): THREE.BufferGeometry {
  const neck = blend(0.05, cone([0, 0.55, -0.27], [0, 0.72, -0.43], 0.125, 0.092), egg([0, 0.775, -0.5], [0.08, 0.07, 0.092]), cone([0, 0.758, -0.56], [0, 0.742, -0.672], 0.05, 0.034));
  const ears = mirror(meet(cone([0.05, 0.82, -0.47], [0.074, 0.925, -0.475], 0.044, 0.009), (x, _, z) => Math.abs(z + 0.476 + (0.06 - x) * 0.4) - 0.011, 0.012));
  // Shoulder, elbow, a forearm that narrows, the knuckle of the wrist, a pastern leaning forward.
  const fore = mirror(blend(0.018, blend(0.03, egg([0.074, 0.47, -0.25], [0.058, 0.115, 0.082]), cone([0.082, 0.42, -0.215], [0.086, 0.35, -0.205], 0.05, 0.04)), egg([0.086, 0.392, -0.165], [0.022, 0.032, 0.026]),
    cone([0.086, 0.35, -0.205], [0.088, 0.2, -0.21], 0.038, 0.0225), egg([0.088, 0.185, -0.214], [0.025, 0.03, 0.0265]), cone([0.088, 0.165, -0.21], [0.088, 0.055, -0.226], 0.0205, 0.0225), dogPaw(-0.242)));
  // Thigh, knee, second thigh, the point of the hock with its tendon, and an upright shank.
  const hind = mirror(blend(0.018, blend(0.035, egg([0.07, 0.445, 0.28], [0.058, 0.13, 0.118]), egg([0.084, 0.36, 0.24], [0.044, 0.075, 0.066])), cone([0.088, 0.325, 0.245], [0.089, 0.2, 0.37], 0.045, 0.0225),
    cone([0.088, 0.31, 0.335], [0.088, 0.2, 0.402], 0.02, 0.0125), egg([0.088, 0.183, 0.396], [0.0225, 0.029, 0.027]), cone([0.088, 0.17, 0.392], [0.088, 0.055, 0.376], 0.0205, 0.022), dogPaw(0.36)));
  const tail = blend(0.03, cone([0, 0.545, 0.4], [0, 0.43, 0.55], 0.036, 0.052), cone([0, 0.43, 0.55], [0, 0.29, 0.62], 0.052, 0.018));
  const all = blend(0.035, blend(0.05, dogTrunk, neck), fore, hind, tail);
  const hair: Sdf = (x, y, z) => smin(all(x, y, z), ears(x, y, z), 0.014) - 0.003 * smooth(0.05, 0.3, y) * wob(x * 60, y * 45, z * 70);
  // Shins and paws, each cut finer than the last, in boxes that end just inside the next one up (whole blocks of eight cells).
  const part = (side: number, a: number, b: number, top: number, step: number, blocks: number): THREE.BufferGeometry =>
    solid(hair, [side < 0 ? -0.142 : 0.036, top + 0.012 - blocks * 8 * step, a], [side < 0 ? -0.036 : 0.142, top + 0.011, b], step, dogWeigh, 0.03);
  const legs = [-1, 1].flatMap((side) => [[-0.325, -0.13], [0.275, 0.44]].flatMap(([a, b]) => [part(side, a!, b!, DOG_SHIN, 0.0098, 2), part(side, a!, b!, DOG_ANKLE, 0.006, 2)]));
  const body = solid(hair, [-0.2, DOG_SHIN - 0.01, -0.74], [0.2, 0.98, 0.7], 0.0145, dogWeigh, 0.05);
  return mergeGeometries([body, ...legs])!;
}
/** What it wears: a harness over the back and round the chest. */
export function patrolDogVest(): THREE.BufferGeometry {
  const f: Sdf = (x, y, z) => smax(smax(dogTrunk(x, y, z) - 0.016, Math.abs(z + 0.135) - 0.16, 0.008), Math.min(0.415 - y, Math.abs(z + 0.04) - 0.03), 0.008);
  return solid(f, [-0.18, 0.3, -0.32], [0.18, 0.7, 0.06], 0.012, dogVestWeigh, 0.04);
}
const dogVestWeigh: Weigh = (_, __, z) => {
  const back = smooth(-0.08, 0.24, z);
  return [[0, 1 - back], [1, back]];
};

/** A shape by name and plain arguments, so it can be made on another thread. Faces go by their number in `FACES`. */
export type Recipe = readonly [fn: string, ...args: (string | number | boolean)[]];
export function shapeOf(r: Recipe): THREE.BufferGeometry {
  const [fn, ...a] = r;
  switch (fn) {
    case 'top': return topGeometry(a[0] as Top, a[1] as Shape, a[2] as boolean);
    case 'skin': return skinGeometry(a[0] as Shape, a[1] as boolean);
    case 'leg': return legGeometry(a[0] as Legs, a[1] as Shape);
    case 'shoe': return shoeGeometry(a[0] as Shoe);
    case 'head': return headGeometry(FACES[a[0] as number]!);
    case 'beard': return beardGeometry(FACES[a[0] as number]!);
    case 'eyes': return eyesGeometry();
    case 'hair': return hairGeometry(a[0] as Hair, a[1] === true);
    case 'glasses': return glassesGeometry();
    case 'balaclava': return balaclavaGeometry();
    case 'brow': return browGeometry();
    case 'pack': return packGeometry(a[0] as boolean);
    case 'hand': return handGeometry(a[0] as -1 | 1, a[1] as number);
    case 'bag': return at(1.2, () => bagGeometry(a[0] as 'tote' | 'shopping' | 'briefcase'));
    case 'dog': return dogGeometry();
    case 'patrolDog': return patrolDogGeometry();
    case 'patrolDogVest': return patrolDogVest();
    default: throw new Error(`people: no shape "${fn}"`);
  }
}
