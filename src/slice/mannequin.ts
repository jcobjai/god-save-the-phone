import * as THREE from 'three';
import type { Kit } from './kit';
import { pleated, tailored } from './tailoring';

/** What a dummy has on: `coat` is how far down it comes (m from the floor), 0 for a shirt and trousers; `pose` is one of three. */
export interface Dress {
  top: number;
  legs: number;
  coat: number;
  pose: number;
  skin?: number;
  /** Step 410: a frock, its hem at this height (m), in place of coat and trousers; a hat (1 broad-brimmed, 2 a beret, 3 a trilby); a bag of this colour in the right hand. */
  gown?: number;
  hat?: number;
  bag?: number;
}

/** A place along a limb: its middle, and half its width across and from front to back. */
export type Ring = readonly [x: number, y: number, z: number, across: number, deep: number];

/**
 * Step 537: how light it falls on a thing that stands in a shop window: from the lamps over it and the street before it, and some of
 * it back from the wall. The shops' paint takes no light, so this is in its colours.
 */
export const falls = (n: THREE.Vector3): number => {
  const key = Math.max(0, n.x * 0.32 + n.y * 0.56 + n.z * 0.76);
  return 0.42 + 0.68 * key + 0.1 * Math.max(0, -n.z) - 0.1 * Math.max(0, -n.y);
};

/** A limb or a body as one smooth skin through its rings, listed from the top down, closed at both ends (`ends` 'foot': only below, 'none': where something else hides them). */
export function limb(k: Kit, rings: readonly Ring[], color: number, n: number, shade: (p: THREE.Vector3, n: THREE.Vector3) => number = (_, q) => falls(q), ends: 'both' | 'foot' | 'none' = 'both'): void {
  const at = rings.map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const pos: number[] = [];
  const idx: number[] = [];
  rings.forEach(([, , , w, d], i) => {
    const way = at[Math.min(i + 1, at.length - 1)]!.clone().sub(at[Math.max(0, i - 1)]!).normalize();
    const side = new THREE.Vector3(1, 0, 0).addScaledVector(way, -way.x).normalize();
    const front = side.clone().cross(way);
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const p = at[i]!.clone().addScaledVector(side, Math.cos(a) * w).addScaledVector(front, Math.sin(a) * d);
      pos.push(p.x, p.y, p.z);
      if (i + 1 < rings.length) {
        const [q, r] = [i * n + j, i * n + ((j + 1) % n)];
        idx.push(q, q + n, r, r, q + n, r + n);
      }
    }
  });
  const last = (rings.length - 1) * n;
  pos.push(...at[0]!.toArray(), ...at.at(-1)!.toArray());
  for (let j = 0; j < n; j++) {
    const o = (j + 1) % n;
    if (ends === 'both') idx.push(rings.length * n, j, o);
    if (ends !== 'none') idx.push(rings.length * n + 1, last + o, last + j);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  k.add('shop', g, color, shade);
}

/** Elbow and hand of the left and the right arm, by pose: hanging; a hand on the hip; a hand held out. */
const ARMS: readonly (readonly (readonly [elbow: readonly [number, number, number], hand: readonly [number, number, number]])[])[] = [
  [[[-0.255, 1.12, -0.03], [-0.262, 0.87, 0.035]], [[0.258, 1.12, -0.02], [0.27, 0.88, 0.06]]],
  [[[-0.345, 1.15, -0.05], [-0.185, 0.985, 0.075]], [[0.252, 1.12, -0.03], [0.255, 0.87, 0.04]]],
  [[[-0.25, 1.12, -0.03], [-0.25, 0.87, 0.03]], [[0.262, 1.13, 0], [0.27, 1.03, 0.22]]],
];

/** Step 601: the head, row by row from the crown: height, half its width, how far it comes forward and goes back, and the middle of the face beyond that. */
const FACE = [[1.772, 0.046, 0.044, 0.068, 0], [1.73, 0.071, 0.078, 0.098, 0], [1.682, 0.0745, 0.085, 0.102, 0.003], [1.657, 0.07, 0.076, 0.096, 0.004], [1.625, 0.065, 0.08, 0.082, 0.022], [1.602, 0.058, 0.08, 0.06, 0.004], [1.575, 0.042, 0.074, 0.03, 0.006], [1.56, 0.022, 0.056, 0.008, 0]] as const;
function head(k: Kit, skin: number): void {
  const n = k.lean ? 12 : 20;
  const pos: number[] = [0, 1.791, -0.012];
  const idx: number[] = [];
  FACE.forEach(([y, w, fore, aft, nose], i) => {
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      // The hollows of the eyes, either side of the bridge.
      const eye = i === 4 && Math.abs(c) > 0.3 && Math.abs(c) < 0.7 && d > 0 ? 0.009 : 0;
      pos.push(c * w, y, (d > 0 ? d * fore : d * aft) - 0.006 - eye + (d > 0.99 ? nose : 0));
      const [q, r] = [1 + i * n + j, 1 + i * n + ((j + 1) % n)];
      if (!i) idx.push(0, r, q);
      if (i + 1 < FACE.length) idx.push(q, r, q + n, r, r + n, q + n);
    }
  });
  const under = 1 + FACE.length * n;
  pos.push(0, 1.558, 0.02);
  for (let j = 0; j < n; j++) idx.push(under, under - n + j, under - n + ((j + 1) % n));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Darker in the hollows of the eyes, beside the nose and below the lip, so that it reads as a face from the pavement.
  k.add('shop', g, skin, (p, q) => falls(q) * (p.z < 0.03 ? 1 : p.y > 1.65 && p.y < 1.66 && Math.abs(p.x) > 0.012 ? 0.7 : p.y < 1.61 && p.y > 1.59 ? 0.84 : p.y > 1.62 && p.y < 1.63 && Math.abs(p.x) < 0.012 ? 1.12 : 1));
  limb(k, [[0, 1.6, -0.03, 0.043, 0.046], [0, 1.535, -0.022, 0.043, 0.045], [0, 1.48, -0.012, 0.05, 0.05]], skin, k.lean ? 7 : 16, (p, q) => falls(q) * (p.y > 1.52 ? 0.7 : 0.9), 'none');
}

/** GFX-MAP, step 394: a shop's dummy, its front to +z, standing on the floor: a smooth faceless figure, dressed. */
export function mannequin(k: Kit, { top, legs: worn, coat: long, pose, skin = 0xcabfae, gown = 0, hat = 0, bag }: Dress): void {
  const [legs, coat] = gown ? [skin, 0] : [worn, long];
  const n = k.lean ? 7 : 14;
  const wide = k.lean ? 10 : 20;
  const dark = new THREE.Color(top).multiplyScalar(0.72).getHex();
  // Darker between the legs, under the arms and under a hem, and towards the floor.
  const onCloth = (p: THREE.Vector3, q: THREE.Vector3): number => {
    const between = p.y < 0.92 && q.x * p.x < 0 ? 0.72 : 1;
    const under = coat && p.y < coat + 0.12 ? 0.6 : gown && p.y < gown + 0.08 && p.y < 0.5 ? 0.7 : 1;
    const arm = p.y > 0.95 && p.y < 1.33 && Math.abs(p.x) > 0.13 && Math.abs(p.x) < 0.2 ? 0.8 : 1;
    return falls(q) * between * under * arm * (0.8 + 0.2 * Math.min(1, Math.max(0, p.y) / 1.1));
  };
  k.tube('shop', 0, -0.06, 0, 0.19, 0.19, 0.03, 0x9a9ea0, 16);
  // The weight on one leg, the other a little out and forward.
  for (const a of [-1, 1]) {
    const free = a === (pose === 1 ? 1 : -1) ? 1 : 0;
    const [x, z] = [a * (0.088 + free * 0.03), free * 0.05];
    const leg: Ring[] = [coat || gown ? [a * 0.082, 0.93, 0, 0.092, 0.1] : [a * 0.078, 0.93, 0, 0.076, 0.086], [a * 0.09, 0.74, 0.012, 0.082, 0.09], [(a * 0.085 + x) / 2, 0.5, 0.02 + z * 0.6, 0.063, 0.068], [x, 0.3, z * 0.8 - 0.005, 0.062, 0.068], [x, 0.03, z - 0.01, 0.055, 0.062]];
    // (Only what shows under a hem.)
    const hem = gown || coat || 1;
    limb(k, leg.slice(Math.max(0, leg.findIndex((q) => q[1] < hem) - 1)), legs, n, onCloth, 'none');
    limb(k, [[x, 0.05, z - 0.03, 0.034, 0.04], [x, 0.012, z - 0.03, 0.04, 0.055], [x, 0, z + 0.05, 0.042, 0.035], [x, -0.012, z + 0.14, 0.036, 0.02], [x, -0.016, z + 0.17, 0.018, 0.012]], 0x1c1a1a, k.lean ? 5 : 10);
  }
  // Body and clothes: from the neck over the shoulders to the waist, and on down to the hem.
  const body: Ring[] = [[0, 1.5, -0.012, 0.055, 0.052], [0, 1.468, -0.012, 0.105, 0.066], [0, 1.425, -0.01, 0.168, 0.082], [0, 1.36, 0, 0.187, 0.104], [0, 1.27, 0.012, 0.18, 0.118], [0, 1.12, 0.004, 0.148, 0.1]];
  if (gown) {
    body.splice(2, 4, [0, 1.425, -0.01, 0.16, 0.08], [0, 1.36, 0, 0.176, 0.1], [0, 1.27, 0.012, 0.164, 0.115], [0, 1.12, 0.004, 0.124, 0.09]);
    pleated(k, 1.1, gown, gown < 0.3 ? 1.04 : 1, top, (top >> 4) + pose);
  } else if (coat) body.push([0, 0.96, 0, 0.182, 0.122], [0, coat, 0.006, 0.225, 0.158], [0, coat + 0.015, 0.006, 0.2, 0.135]);
  else body.push([0, 0.98, 0, 0.172, 0.116], [0, 0.86, 0, 0.183, 0.126], [0, 0.872, 0, 0.165, 0.11]);
  limb(k, body, top, wide, onCloth, 'none');
  // Step 537: a shirt has its row of buttons, and trousers a crease down each leg.
  if (!coat && !gown)
    k.fine(() => {
      const front = body.slice(2, 8).map(([, y, z, , d]) => [y, z + d + 0.003] as const);
      for (let i = 0; i + 1 < front.length; i++) {
        const [[y0, z0], [y1, z1]] = [front[i]!, front[i + 1]!];
        if (y1 >= y0) break;
        k.poly('shop', [[-0.016, y1, z1], [0.016, y1, z1], [0.016, y0, z0], [-0.016, y0, z0]], new THREE.Color(top).multiplyScalar(0.86).getHex());
        const [by, bz] = [(y0 + y1) / 2, (z0 + z1) / 2 + 0.004];
        k.poly('shop', [[-0.007, by - 0.007, bz], [0.007, by - 0.007, bz], [0.007, by + 0.007, bz], [-0.007, by + 0.007, bz]], 0xe8e2d4);
      }
      for (const a of [-1, 1]) k.poly('shop', [[a * 0.088 - 0.003, 0.5, 0.093], [a * 0.088 + 0.003, 0.5, 0.093], [a * 0.088 + 0.003, 0.85, 0.104], [a * 0.088 - 0.003, 0.85, 0.104]], new THREE.Color(legs).multiplyScalar(1.25).getHex());
    });
  // The band of the collar, and the neck and the egg of a head on it.
  if (!gown) limb(k, [[0, 1.522, -0.012, 0.058, 0.056], coat ? [0, 1.466, -0.006, 0.09, 0.078] : [0, 1.488, -0.01, 0.078, 0.066]], coat ? 0xe4dfd4 : dark, n, undefined, 'none');
  head(k, skin);
  ARMS[pose % ARMS.length]!.forEach(([e, h], i) => {
    const a = i ? 1 : -1;
    const mid = (t: number): [number, number, number] => [e[0] + (h[0] - e[0]) * t, e[1] + (h[1] - e[1]) * t, e[2] + (h[2] - e[2]) * t];
    // The sleeve starts inside the shoulder, so that no seam shows.
    if (gown) {
      limb(k, [[a * 0.13, 1.425, -0.006, 0.04, 0.05], [a * 0.178, 1.395, -0.006, 0.058, 0.064], [a * 0.21, 1.31, -0.012, 0.062, 0.066]], top, n);
      limb(k, [[a * 0.2, 1.34, -0.01, 0.036, 0.04], [...e, 0.031, 0.035], [...mid(0.55), 0.029, 0.031], [...mid(0.9), 0.021, 0.024]], skin, n, undefined, 'none');
    } else limb(k, [[a * 0.13, 1.41, -0.006, 0.036, 0.05], [a * 0.18, 1.385, -0.006, 0.052, 0.06], [a * 0.212, 1.31, -0.012, 0.052, 0.06], [...e, 0.043, 0.047], [...mid(0.55), 0.04, 0.042], [...mid(0.9), 0.034, 0.036]], top, n, undefined, 'foot');
    limb(k, [[...mid(0.86), 0.019, 0.023], [...mid(1), 0.017, 0.031], [...mid(1.2), 0.016, 0.037], [...mid(1.4), 0.012, 0.031], [...mid(1.56), 0.008, 0.018]], skin, k.lean ? 6 : 10, undefined, 'foot');
    // The thumb, forward of the rest.
    const [t0, t1] = [mid(1.02), mid(1.3)];
    limb(k, [[t0[0], t0[1], t0[2] + 0.018, 0.01, 0.012], [t1[0] - a * 0.012, t1[1], t1[2] + 0.052, 0.007, 0.009]], skin, k.lean ? 4 : 7, undefined, 'foot');
  });
  const round = k.lean ? 8 : 20;
  const felt = new THREE.Color(top).lerp(new THREE.Color(0x3a2a20), 0.55).getHex();
  if (hat)
    k.move(0, 1.735, -0.012, () => {
      if (hat === 2) {
        limb(k, [[0.03, 0.082, -0.01, 0.02, 0.02], [0.03, 0.072, -0.01, 0.1, 0.1], [0.018, 0.045, -0.008, 0.135, 0.135], [0.006, 0.02, 0, 0.11, 0.12], [0, -0.012, 0, 0.082, 0.1]], felt, round);
        return;
      }
      const brim = hat === 1 ? 0.2 : 0.128;
      limb(k, [[0, 0.1, 0, hat === 1 ? 0.06 : 0.035, 0.07], [0, hat === 1 ? 0.092 : 0.098, 0, 0.074, 0.09], [0, 0.02, 0, 0.084, 0.104], [0, -0.012, 0, 0.086, 0.106]], felt, round);
      limb(k, [[0, 0.03, 0, 0.087, 0.107], [0, 0.004, 0, 0.0885, 0.1085]], 0x1c1a1a, round, undefined, 'none');
      limb(k, [[0, 0, 0, 0.08, 0.1], [0, 0.002, 0, brim, brim * 1.08], [0, -0.008, 0, brim, brim * 1.08], [0, -0.01, 0, 0.08, 0.1]], felt, round, undefined, 'none');
    }, 0.1, 0.06);
  if (bag !== undefined) {
    const [hx, hy, hz] = ARMS[pose % ARMS.length]![1]![1];
    k.move(hx + 0.012, hy - 0.06, hz + 0.01, () => {
      k.box('shop', 0, -0.36, 0, 0.1, 0.2, 0.27, bag, 0.02);
      k.box('shop', 0.004, -0.27, 0, 0.102, 0.012, 0.274, new THREE.Color(bag).multiplyScalar(0.6).getHex());
      k.box('shop', 0.052, -0.285, 0, 0.012, 0.035, 0.03, 0xc8a04a);
      for (const s of [-0.025, 0.025]) k.add('shop', new THREE.TorusGeometry(0.085, 0.007, k.lean ? 3 : 5, k.lean ? 6 : 14, Math.PI).rotateY(Math.PI / 2).scale(1, 1.95, 1).translate(s, -0.165, 0), new THREE.Color(bag).multiplyScalar(0.7).getHex());
    });
  }
  if (!coat && !gown) k.fine(() => tailored(k, body, { top, pose, hem: 0.86, kind: 'shirt' }));
  if (gown) tailored(k, body, { top, pose, hem: gown, kind: 'frock', skin });
  if (!coat) return;
  tailored(k, body, { top, pose, hem: coat, kind: 'coat' });
}
