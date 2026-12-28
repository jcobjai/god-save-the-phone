import * as THREE from 'three';
import type { Stage } from '../map/stage';
import { EYE, FACES, headSdf } from '../people/parts';
import { type Sdf, ball, blend, block, cone, cut, egg, join, meet, ringY, smin, smooth, wob } from '../people/sdf';
import { Kit } from './kit';
import { face } from './props';
import type { Piece } from './signature';
import { arrived, carve, near, offThread } from './statue';

/**
 * GFX-MAP, step 328: the two living statues of the piazza (Stage.acts), carved as the king in Golden Square is: a gold
 * Liberty with a phone for a torch, and a silver gentleman who sits on nothing. Both carved facing -z, feet at 0, and put
 * up facing +z.
 */
const [GOLD, SILVER] = [0xe0ac42, 0xc2c7cc];
const GILT = 0xd8b35a;

/** A lettered card on a stick, for the acts. */
function card(k: Kit, mats: Map<string, THREE.Material>, key: string, lines: readonly string[], x: number, z: number, yaw: number): void {
  const tex = face(mats, key, 256, 192, (g, W, H) => {
    g.fillStyle = '#efe6cf';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#1c1c22';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => {
      let size = 30;
      do g.font = `bold ${size}px 'Marker Felt', 'Chalkboard', 'Comic Sans MS', sans-serif`;
      while (g.measureText(l).width > W * 0.9 && (size -= 2) > 10);
      g.fillText(l, W / 2, (H * (i + 1)) / (lines.length + 1));
    });
  });
  k.move(x, 0, z, () => {
    k.rod('timber', [0, 0, 0], [0, 0.9, -0.05], 0.02, 0x6a4a30, 5);
    k.add(tex, new THREE.PlaneGeometry(0.62, 0.46).translate(0, 1.1, 0));
    // A plain back, so the card does not read backwards from behind.
    k.box('paint', 0, 0.87, -0.008, 0.62, 0.46, 0.01, 0xd9cfb6);
  }, yaw);
}

/** The hat for the money, with some in it. */
function hat(k: Kit, x: number, z: number): void {
  k.tube('canvas', x, 0, z, 0.24, 0.24, 0.03, 0x1d1d22, 16);
  k.tube('canvas', x, 0.03, z, 0.15, 0.16, 0.12, 0x1d1d22, 16, true);
  for (let i = 0; i < 6; i++) k.tube('brass', x + Math.sin(i * 2.4) * 0.08, 0.04 + i * 0.004, z + Math.cos(i * 2.4) * 0.08, 0.022, 0.022, 0.006, GILT, 8);
}

/** Body paint on cloth and skin: dull in the folds, worn a little. */
function painted(k: Kit, g: THREE.BufferGeometry, color: number): void {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  let i = 0;
  k.add('bodyPaint', g, color, (p) => (0.3 + 0.7 * uv.getX(i++) ** 1.3) * (0.94 + 0.06 * wob(p.x * 14, p.y * 14, p.z * 14)));
}

/** A head on its neck, eyes shut to a line, its chin about 0.14 over 0. */
function head(which: number): Sdf {
  const f = headSdf(FACES[which]!);
  const lids = join(...[-1, 1].map((q) => egg([q * EYE[0], EYE[1], EYE[2]], [0.0145, 0.0105, 0.0125])));
  return (x, y, z) => smin(f(x, y - 0.13, z), lids(x, y - 0.13, z), 0.004);
}

/** Four fingers and a thumb closed round something upright at `at`, from the side `q`. */
const grip = (at: readonly [number, number, number], r: number, q: number): Sdf =>
  near(at, 0.1, blend(0.008, egg([at[0] + q * (r + 0.018), at[1], at[2] + 0.012], [0.019, 0.044, 0.034]), ...[-0.03, -0.01, 0.01, 0.03].flatMap((o) => [
    cone([at[0] + q * (r + 0.014), at[1] + o, at[2] - 0.016], [at[0], at[1] + o, at[2] - r - 0.012], 0.0105, 0.01),
    cone([at[0], at[1] + o, at[2] - r - 0.012], [at[0] - q * (r + 0.006), at[1] + o, at[2] - 0.006], 0.01, 0.009),
  ]), cone([at[0] + q * (r + 0.01), at[1] + 0.02, at[2] + 0.03], [at[0] - q * r * 0.7, at[1] + 0.035, at[2] + r + 0.012], 0.0125, 0.0095)));

function goldDress(): Sdf {
  const trunk = blend(0.08, egg([0, 1.0, 0], [0.165, 0.14, 0.125]), egg([0, 1.17, 0], [0.135, 0.2, 0.11]), egg([0, 1.31, -0.012], [0.168, 0.14, 0.122]), cone([-0.14, 1.415, 0.01], [0.14, 1.415, 0.01], 0.06, 0.06), cone([0, 1.42, 0.01], [0, 1.56, 0], 0.05, 0.043));
  // Cloth hanging in folds about her, `top` to `foot`, r0 to r1 round, `n` folds `deep`.
  const hang = (top: number, foot: number, r0: number, r1: number, n: number, deep: number, seed: number): Sdf => (x, y, z) => {
    const t = Math.max(0, Math.min(1, (top - y) / (top - foot)));
    const a = Math.atan2(z, x);
    const fold = Math.sin(a * n + Math.sin(a * 3 + seed) * 1.1 + 0.25 * Math.sin(y * 5 + a));
    // (Round on the outside of a fold, sharp within.)
    const d = Math.hypot(x, z / 0.86) - (r0 + (r1 - r0) * t ** 1.25) - deep * smooth(0, 0.35, t) * (Math.abs(fold + 0.25) ** 0.8 * Math.sign(fold + 0.25) - 0.3);
    return Math.max(d, y - top, foot + 0.012 * Math.sin(a * 5 + seed) - y) * 0.6;
  };
  const skirt = hang(1.04, 0.015, 0.142, 0.255, 13, 0.021, 0.4);
  // One knee easy, the cloth lying on it.
  const knee = near([-0.08, 0.6, -0.08], 0.42, blend(0.05, cone([-0.08, 0.93, -0.02], [-0.095, 0.54, -0.15], 0.1, 0.075), cone([-0.095, 0.54, -0.15], [-0.11, 0.16, -0.12], 0.07, 0.055)));
  const over = hang(1.13, 0.8, 0.142, 0.21, 15, 0.014, 2.1);
  const cord = ringY([0, 1.1, 0], 0.142, 0.013, 0.86);
  // The mantle: over the left shoulder, across her to the right hip, and round behind to the ground.
  const roll = near([0, 1.2, -0.02], 0.42, blend(0.05, cone([-0.17, 1.45, 0.03], [-0.1, 1.41, -0.11], 0.05, 0.05), cone([-0.1, 1.41, -0.11], [0.07, 1.17, -0.14], 0.05, 0.056), cone([0.07, 1.17, -0.14], [0.18, 1.0, -0.02], 0.056, 0.055), cone([0.18, 1.0, -0.02], [0.13, 0.96, 0.13], 0.055, 0.05)));
  const mantle: Sdf = (x, y, z) => roll(x, y, z) + 0.008 * Math.sin((x * 0.64 + y * 0.77) * 100 + Math.sin(x * 9) * 0.8);
  const cloak: Sdf = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (1.46 - y) / 1.46));
    const back = 0.09 + 0.11 * t + 0.02 * Math.sin(x * 38 + Math.sin(y * 3) * 0.9) * smooth(1.45, 1, y) - 0.5 * x * x;
    const q = [Math.abs(x + 0.05 * (1 - t)) - 0.13 - 0.09 * t, Math.abs(z - back) - 0.03 - 0.02 * t] as const;
    return Math.max(Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - 0.012, y - 1.46, 0.01 - y) * 0.7;
  };
  // Over the left arm, and hanging from it.
  const fall: Sdf = near([-0.27, 0.86, -0.06], 0.36, (x, y, z) => {
    const t = Math.max(0, Math.min(1, (1.13 - y) / 0.55));
    const q = [Math.abs(x + 0.27 + 0.016 * Math.sin(z * 55 + y * 3) * smooth(0, 0.3, t)) - 0.022, Math.abs(z + 0.06) - 0.085 + 0.015 * t] as const;
    return Math.max(Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - 0.012, y - 1.14, 0.56 + z * 0.8 - y) * 0.65;
  });
  // The right arm up, its sleeve fallen back; the left bent, a tablet in it.
  const arms = blend(0.03, cone([0.17, 1.42, 0], [0.285, 1.63, -0.03], 0.054, 0.043), cone([0.285, 1.63, -0.03], [0.262, 1.87, -0.07], 0.041, 0.027), cone([-0.17, 1.42, 0], [-0.255, 1.17, 0.02], 0.054, 0.044), cone([-0.255, 1.17, 0.02], [-0.19, 1.13, -0.19], 0.042, 0.028), egg([-0.165, 1.135, -0.215], [0.036, 0.024, 0.045]));
  const sleeve = near([0.2, 1.46, 0], 0.17, (x, y, z) => cone([0.15, 1.4, 0], [0.245, 1.55, -0.02], 0.078, 0.07)(x, y, z) + 0.006 * Math.sin((x - y) * 70));
  const toes = join(...[-0.11, 0.09].map((x) => egg([x, 0.03, x < 0 ? -0.255 : -0.215], [0.04, 0.03, 0.06])));
  const hand = grip([0.265, 1.93, -0.09], 0.036, 1);
  return (x, y, z) => {
    const gown = smin(Math.min(skirt(x, y, z), over(x, y, z)), knee(x, y, z) + 0.006 * Math.sin(x * 90 + y * 9), 0.06);
    const cloth = Math.min(gown, cord(x, y, z), smin(mantle(x, y, z), cloak(x, y, z), 0.04), fall(x, y, z), sleeve(x, y, z));
    return Math.min(cloth, smin(trunk(x, y, z) + 0.003 * Math.sin(x * 100 + Math.sin(y * 20)) * smooth(1.44, 1.38, y), arms(x, y, z), 0.03), hand(x, y, z), toes(x, y, z));
  };
}

/** The gold Liberty, her feet at 0: gown, mantle, crown of rays, a tablet and the phone she holds up. */
export function goldBody(k: Kit): void {
  k.move(0, 0, 0, () => {
    painted(k, carve(goldDress(), [-0.42, -0.02, -0.36], [0.42, 2.02, 0.36], 0.019), GOLD);
    k.move(0, 1.485, 0, () => {
      painted(k, carve(head(6), [-0.1, 0, -0.135], [0.1, 0.4, 0.125], 0.0065), GOLD);
      // Waved back from a parting to a knot behind.
      const mass = blend(0.02, egg([0, 0.285, 0.018], [0.088, 0.1, 0.108]), egg([0, 0.27, 0.125], [0.042, 0.04, 0.04]));
      const waves: Sdf = (x, y, z) => mass(x, y, z) + 0.0045 * Math.sin(Math.hypot(x, (y - 0.4) * 0.9) * 150 + z * 45) - 0.004 * smooth(0.012, 0, Math.abs(x)) * -1;
      const hair = meet(waves, (x, y, z) => 0.33 - y - smooth(-0.075, 0.03, z) * 0.15 - Math.abs(x) * 0.3 * smooth(-0.02, -0.08, z), 0.01);
      painted(k, carve(join(hair, near([0, 0.345, 0], 0.13, (x, y, z) => ringY([0, 0.345 + (z + 0.02) * -0.1, 0.01], 0.087, 0.009, 1.14)(x, y, z))), [-0.13, 0.1, -0.15], [0.13, 0.42, 0.19], 0.009), GOLD);
      for (let i = 0; i < 7; i++) {
        const a = ((i - 3) / 3) * 1.25;
        const out = new THREE.Vector3(Math.sin(a), 0.62, -Math.cos(a) * 1.05).normalize();
        const g = new THREE.CylinderGeometry(0.0015, 0.0085, 0.15, 6).translate(0, 0.07, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), out));
        k.add('bodyPaint', g.translate(Math.sin(a) * 0.088, 0.35, 0.01 - Math.cos(a) * 0.1), GOLD);
      }
    }, 0.12, 0.03);
    // The phone, its screen to the crowd and lit; the tablet on her arm.
    k.move(0.265, 1.895, -0.09, () => {
      k.box('brass', 0, 0, 0, 0.072, 0.155, 0.01, GOLD, 0.004);
      k.box('bulb', 0, 0.052, -0.0055, 0.064, 0.096, 0.001, 0xbfe6ff);
    }, 0, 0.08);
    k.move(-0.19, 1.13, -0.2, () => {
      k.box('bodyPaint', 0, 0, 0, 0.19, 0.27, 0.026, GOLD, 0.008);
      for (let i = 0; i < 5; i++) k.box('brass', 0, 0.05 + i * 0.038, -0.014, 0.13 - (i % 2) * 0.03, 0.007, 0.003, 0x7d5c1e);
    }, 0.35, 0.16);
  }, Math.PI);
}

function silverSuit(): Sdf {
  const sides = (f: (q: number) => Sdf): Sdf => join(f(-1), f(1));
  // Trousers, with the slack of the cloth behind the knee and over the shoe.
  const legs = sides((q) => near([q * 0.11, 0.35, -0.15], 0.45, (x, y, z) => blend(0.03, cone([q * 0.085, 0.53, 0.08], [q * 0.115, 0.55, -0.33], 0.092, 0.07), cone([q * 0.115, 0.55, -0.33], [q * 0.115, 0.12, -0.335], 0.066, 0.056))(x, y, z) + 0.0035 * Math.sin(y * 62 + z * 38 + Math.sin(x * 40)) * smooth(0.3, 0.05, Math.abs(y - 0.48)) + 0.004 * Math.sin(y * 85) * smooth(0.2, 0.1, y)));
  const shoes = sides((q) => blend(0.02, egg([q * 0.12, 0.052, -0.42], [0.044, 0.04, 0.11]), block([q * 0.12, 0.016, -0.4], [0.043, 0.014, 0.125], 0.012), egg([q * 0.118, 0.065, -0.335], [0.042, 0.055, 0.055])));
  const trunk = blend(0.09, egg([0, 0.58, 0.07], [0.17, 0.115, 0.135]), egg([0, 0.76, 0.055], [0.162, 0.2, 0.13]), egg([0, 0.93, 0.045], [0.192, 0.17, 0.135]), cone([-0.155, 1.035, 0.05], [0.155, 1.035, 0.05], 0.066, 0.066));
  const neck = cone([0, 1.04, 0.045], [0, 1.17, 0.04], 0.056, 0.05);
  const collar = ringY([0, 1.125, 0.035], 0.062, 0.017, 1);
  // The coat stands off him, open in a V over a waistcoat, as long as he can sit in.
  const open: Sdf = near([0, 0.93, -0.15], 0.34, (x, y, z) => Math.max(Math.abs(x) - 0.012 - 0.075 * smooth(0.83, 1.06, y) - 0.1 * smooth(0.72, 0.56, y), z + 0.02, 0.5 - y) * 0.7);
  const coat = cut((x, y, z) => trunk(x, y, z) - 0.02, open, 0.006);
  const lapels = sides((q) => near([q * 0.07, 0.95, -0.1], 0.2, (x, y, z) => {
    const mid = 0.022 + 0.078 * smooth(0.83, 1.06, y);
    return Math.max(Math.abs(q * x - mid - 0.022) - 0.024 * smooth(0.82, 0.97, y) - 0.008, Math.abs(trunk(x, y, z) - 0.026) - 0.013, y - 1.07 + Math.abs(q * x) * 0.3, 0.83 - y, z + 0.0) * 0.8;
  }));
  const buttons = join(...[0.9, 0.84, 0.78, 0.72].map((y) => ball([0, y, -0.079 - 0.012 * smooth(0.7, 0.8, y)], 0.009)));
  const bow = blend(0.008, cone([0.008, 1.085, -0.062], [0.05, 1.09, -0.058], 0.008, 0.02), cone([-0.008, 1.085, -0.062], [-0.05, 1.08, -0.058], 0.008, 0.02), ball([0, 1.085, -0.068], 0.012));
  // One hand on the cane, the other on his knee.
  const crease = (x: number, y: number, z: number): number => 0.004 * Math.sin((y * 0.8 + z * 0.6) * 95 + Math.sin(x * 30));
  const arms = blend(0.02, cone([0.185, 1.02, 0.045], [0.315, 0.8, -0.02], 0.066, 0.054), cone([0.315, 0.8, -0.02], [0.29, 0.86, -0.26], 0.052, 0.04), cone([-0.185, 1.02, 0.045], [-0.29, 0.77, 0.02], 0.066, 0.054), cone([-0.29, 0.77, 0.02], [-0.16, 0.665, -0.2], 0.052, 0.04));
  const cuffs = join(cone([0.29, 0.861, -0.262], [0.29, 0.864, -0.285], 0.036, 0.035), cone([-0.158, 0.663, -0.204], [-0.144, 0.652, -0.225], 0.036, 0.035));
  const cane: readonly [number, number, number] = [0.27, 0.86, -0.335];
  const flat = near([-0.12, 0.63, -0.3], 0.14, blend(0.012, egg([-0.128, 0.638, -0.262], [0.042, 0.021, 0.052]), ...[-0.032, -0.011, 0.011, 0.032].flatMap((o, i) => [cone([-0.122 + o, 0.638, -0.3], [-0.118 + o * 1.15, 0.63, -0.345 + (i === 0 || i === 3 ? 0.01 : 0)], 0.011, 0.01), cone([-0.118 + o * 1.15, 0.63, -0.345], [-0.117 + o * 1.2, 0.6, -0.38], 0.01, 0.0085)]), cone([-0.09, 0.632, -0.26], [-0.066, 0.612, -0.3], 0.0125, 0.0095)));
  const hold = grip(cane, 0.013, 1);
  return (x, y, z) => {
    const cloth = Math.min(smin(Math.min(coat(x, y, z), lapels(x, y, z)), arms(x, y, z) + crease(x, y, z), 0.02), trunk(x, y, z), legs(x, y, z));
    return Math.min(cloth, shoes(x, y, z), neck(x, y, z), collar(x, y, z), buttons(x, y, z), bow(x, y, z), cuffs(x, y, z), flat(x, y, z), hold(x, y, z));
  };
}

/** The silver gentleman, his shoes at 0, sitting, with no seat; a tall hat, a moustache and a cane. */
export function silverBody(k: Kit): void {
  k.box('chrome', 0, 0, 0.1, 0.8, 0.02, 1.1, SILVER, 0.008);
  k.move(0, 0.02, 0.06, () => {
    painted(k, carve(silverSuit(), [-0.42, -0.02, -0.56], [0.42, 1.2, 0.3], 0.0145), SILVER);
    k.move(0, 1.085, 0.035, () => {
      const tash = near([0, 0.193, -0.105], 0.06, blend(0.008, ...[-1, 1].flatMap((q) => [cone([q * 0.006, 0.197, -0.108], [q * 0.028, 0.19, -0.1], 0.0075, 0.0065), cone([q * 0.028, 0.19, -0.1], [q * 0.046, 0.2, -0.086], 0.006, 0.0025)])));
      const f = head(1);
      const hair = meet((x, y, z) => egg([0, 0.28, 0.018], [0.083, 0.1, 0.104])(x, y, z) + 0.002 * Math.sin(y * 160 + x * 60), (_, y, z) => 0.32 - y - smooth(-0.03, 0.02, z) * 0.13, 0.01);
      painted(k, carve(join(f, tash, hair), [-0.11, 0, -0.14], [0.11, 0.4, 0.14], 0.0068), SILVER);
      // The hat.
      k.move(0, 0.325, 0.012, () => {
        const p: [number, number][] = [[0.0, 0.004], [0.095, 0], [0.13, -0.003], [0.158, 0.006], [0.166, 0.016], [0.158, 0.018], [0.13, 0.009], [0.1, 0.013], [0.0995, 0.045], [0.0965, 0.047], [0.094, 0.09], [0.097, 0.15], [0.105, 0.19], [0.101, 0.196], [0, 0.198]];
        k.add('bodyPaint', new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), 32).scale(1, 1, 1.12), SILVER, (q) => (q.y > 0.014 && q.y < 0.046 ? 0.6 : 1));
      }, 0, 0.05);
    }, -0.15, -0.02);
    k.rod('brass', [0.27, -0.02, -0.335], [0.27, 0.93, -0.335], 0.0125, SILVER, 10);
    k.ball('brass', 0.27, 0.94, -0.335, 0.027, SILVER, 0.9, 14);
  }, Math.PI);
}

/** The stage's street acts (ACTS), where its audience gathers. */
export function buildActs(acts: Stage['acts'], mats: Map<string, THREE.Material>): Piece[] {
  return acts.map((a, i) => {
    const gold = a.kind === 'gold';
    const k = new Kit();
    if (gold) {
      k.box('paint', 0, 0, 0, 0.9, 0.72, 0.9, 0x18181c, 0.03);
      k.box('paint', 0, 0.72, 0, 0.94, 0.03, 0.94, 0x222226, 0.012);
      hat(k, 0.75, 0.55);
      card(k, mats, 'lmk:act:gold', ['PLEASE DO NOT TAKE', 'MY PHONE.', 'IT IS PART OF ME.'], -0.75, 0.6, 0.4);
    } else {
      hat(k, -0.7, 0.6);
      card(k, mats, 'lmk:act:silver', ['SITTING ON NOTHING', 'SINCE 2014.', 'PHOTOGRAPHS £1'], 0.75, 0.55, -0.4);
    }
    const group = k.build(mats);
    group.name = `act_${i}`;
    group.position.set(a.x, 0.14, a.z);
    group.rotation.y = Math.PI - a.h;
    offThread(a.kind, gold ? goldBody : silverBody, (parts) => {
      const body = Kit.meshes(parts, mats, true);
      body.position.y = gold ? 0.75 : 0;
      arrived(group, body);
    });
    return { id: `act_${i}`, x: a.x, z: a.z, group };
  });
}
