import * as THREE from 'three';
import { STATUE } from '../config';
import type { NavData } from '../map/types';
import { FACES, headSdf } from '../people/parts';
import { type Sdf, ball, below, blend, block, cone, cut, egg, join, meet, polygonise, ringY, smin, smooth, wob } from '../people/sdf';
import { Kit, type Packed, planned } from './kit';
import type { Piece } from './signature';
import type { MergePlan } from './merge';

/**
 * GFX-MAP, step 171: the king in the middle of Golden Square, an invented one: got up as a Roman, as they were, in stone two
 * and a half centuries old, looking at the hand his phone was in. A pigeon sits on him. Built facing -z.
 */
const STONE = 0xb7af9c;
const GRIME = 0.52;
/** The plate he is named on: board, letters, serifs. */
const PLATE = [0x3a3128, 0xc9a865, true] as const;

/** `f`, worked out only near it: past `r` + 0.12 from `c`, how far that ball is does as well. */
export const near = (c: readonly [number, number, number], r: number, f: Sdf): Sdf => (x, y, z) => {
  const d = Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
  return d > 0.12 ? d : f(x, y, z);
};

/** His body and dress, life size, feet at 0. */
function body(): Sdf {
  // One knee easy.
  const legs = near([0, 0.48, 0], 0.62, blend(0.03, cone([0.1, 0.92, 0], [0.11, 0.5, -0.01], 0.09, 0.062), cone([0.11, 0.5, -0.01], [0.12, 0.09, 0.02], 0.06, 0.042), cone([0.12, 0.05, 0.03], [0.14, 0.035, -0.14], 0.045, 0.034),
    cone([-0.1, 0.92, 0], [-0.13, 0.5, -0.1], 0.09, 0.062), cone([-0.13, 0.5, -0.1], [-0.15, 0.1, 0.03], 0.06, 0.042), cone([-0.15, 0.05, 0.05], [-0.2, 0.035, -0.11], 0.045, 0.034)));
  const boots = join(ringY([0.115, 0.3, 0.005], 0.055, 0.012), ringY([-0.14, 0.3, -0.035], 0.055, 0.012));
  const trunk = blend(0.09, egg([0, 1.0, 0], [0.165, 0.14, 0.125]), egg([0, 1.18, 0], [0.16, 0.2, 0.12]), egg([0, 1.32, -0.005], [0.195, 0.16, 0.13]), cone([-0.15, 1.42, 0.01], [0.15, 1.42, 0.01], 0.07, 0.07), cone([0, 1.42, 0.01], [0, 1.53, 0], 0.062, 0.058));
  // The breastplate stands off him, with its muscles; straps hang from it in two rows.
  const chest = near([0, 1.24, -0.1], 0.22, blend(0.04, egg([0.075, 1.35, -0.1], [0.085, 0.07, 0.045]), egg([-0.075, 1.35, -0.1], [0.085, 0.07, 0.045]), egg([0.04, 1.21, -0.108], [0.04, 0.035, 0.022]), egg([-0.04, 1.21, -0.108], [0.04, 0.035, 0.022]), egg([0.038, 1.13, -0.106], [0.04, 0.035, 0.022]), egg([-0.038, 1.13, -0.106], [0.04, 0.035, 0.022])));
  const plate: Sdf = (x, y, z) => smin(trunk(x, y, z) - 0.014, chest(x, y, z), 0.03);
  const straps = (top: number, foot: number, r0: number, r1: number, n: number, turn: number): Sdf => (x, y, z) => {
    const t = Math.max(0, Math.min(1, (top - y) / (top - foot)));
    const R = r0 + (r1 - r0) * t;
    const a = Math.atan2(z, x);
    const tab = Math.abs(((((a / (Math.PI * 2)) * n + turn) % 1) + 1) % 1 - 0.5);
    const d = Math.hypot(x, z / 0.82) - R + smooth(0.3, 0.5, tab) * 0.022;
    return Math.max(d, y - top, foot + smooth(0.2, 0.5, tab) * 0.02 - y) * 0.8;
  };
  const skirt = near([0, 0.79, 0], 0.32, join(straps(0.98, 0.72, 0.155, 0.225, 16, 0), straps(0.86, 0.6, 0.17, 0.215, 16, 0.5)));
  const belt = ringY([0, 1.02, 0], 0.158, 0.02, 0.8);
  // The right hand held out before him, open, palm up; the left on his hip.
  const arms = blend(0.03, cone([0.19, 1.42, 0], [0.27, 1.17, -0.04], 0.062, 0.05), cone([0.27, 1.17, -0.04], [0.2, 1.25, -0.29], 0.048, 0.032),
    cone([-0.19, 1.42, 0], [-0.36, 1.19, 0.05], 0.062, 0.05), cone([-0.36, 1.19, 0.05], [-0.19, 1.04, -0.05], 0.046, 0.034), egg([-0.165, 1.02, -0.07], [0.04, 0.035, 0.05]));
  const palm = near([0.18, 1.27, -0.37], 0.14, blend(0.012, egg([0.19, 1.262, -0.345], [0.043, 0.018, 0.055]), ...[-0.032, -0.011, 0.011, 0.032].flatMap((o, i) => [cone([0.19 + o, 1.264, -0.39], [0.188 + o * 1.15, 1.276, -0.43 - (i === 1 || i === 2 ? 0.008 : 0)], 0.0105, 0.01), cone([0.188 + o * 1.15, 1.276, -0.43], [0.187 + o * 1.2, 1.3, -0.452], 0.01, 0.0085)]), cone([0.152, 1.262, -0.33], [0.128, 1.284, -0.375], 0.0125, 0.0095)));
  const sleeves = blend(0.02, cone([0.19, 1.43, 0], [0.235, 1.3, -0.015], 0.078, 0.075), cone([-0.19, 1.43, 0], [-0.265, 1.32, 0.02], 0.078, 0.075));
  // The cloak: round the shoulders, down behind him to the ground, where it is what holds him up.
  const folds = (x: number, y: number): number => 0.022 * Math.sin(x * 34 + y * 2 + Math.sin(y * 3) * 0.8) * smooth(1.45, 0.9, y);
  const cloak: Sdf = (x, y, z) => {
    const t = Math.max(0, Math.min(1, (1.44 - y) / 1.44));
    const wide = 0.24 + 0.1 * t;
    const back = 0.115 + 0.09 * t + folds(x, y) - 0.35 * x * x;
    const thick = 0.026 + 0.05 * t;
    const q = [Math.abs(x) - wide, Math.abs(z - back) - thick] as const;
    return Math.max(Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0)) + Math.min(Math.max(q[0], q[1]), 0) - 0.012, y - 1.45, 0.01 - y) * 0.75;
  };
  const collar = near([0, 1.45, -0.02], 0.27, blend(0.05, cone([0.19, 1.46, 0.03], [0.05, 1.42, -0.12], 0.05, 0.036), cone([-0.19, 1.46, 0.03], [0.05, 1.42, -0.12], 0.05, 0.036), cone([0.19, 1.46, 0.04], [-0.19, 1.46, 0.04], 0.055, 0.055)));
  const brooch = ball([0.07, 1.42, -0.155], 0.028);
  const cloth: Sdf = (x, y, z) => smin(cloak(x, y, z), collar(x, y, z) + 0.006 * Math.sin((x + y) * 90), 0.05);
  const slab = block([0, 0.0, 0.03], [0.34, 0.045, 0.3], 0.01);
  const flesh = blend(0.02, legs, arms, palm, trunk);
  const cut1 = cut(sleeves, below(1.29), 0.01);
  return (x, y, z) => Math.min(flesh(x, y, z), boots(x, y, z), plate(x, y, z), skirt(x, y, z), belt(x, y, z), cut1(x, y, z), cloth(x, y, z), brooch(x, y, z), slab(x, y, z)) + 0.0015 * wob(x * 40, y * 40, z * 40);
}

/** A pigeon, its feet at 0, facing -z. */
const pigeon = blend(0.03, egg([0, 0.075, 0], [0.05, 0.052, 0.1]), cone([0, 0.1, -0.06], [0, 0.17, -0.085], 0.036, 0.024), egg([0, 0.185, -0.095], [0.022, 0.023, 0.028]), cone([0, 0.18, -0.115], [0, 0.174, -0.14], 0.008, 0.003), block([0, 0.075, 0.13], [0.024, 0.008, 0.06], 0.006), cone([0.018, 0.04, 0], [0.018, 0, -0.01], 0.006, 0.006), cone([-0.018, 0.04, 0], [-0.018, 0, -0.01], 0.006, 0.006));

export function carve(f: Sdf, min: readonly [number, number, number], max: readonly [number, number, number], step: number): THREE.BufferGeometry {
  const s = polygonise(f, min, max, step, 0.09);
  const g = new THREE.BufferGeometry();
  const n = s.index.length;
  const [pos, nor, ao] = [new Float32Array(n * 3), new Float32Array(n * 3), new Float32Array(n * 2)];
  s.index.forEach((v, i) => {
    for (let q = 0; q < 3; q++) [pos[i * 3 + q], nor[i * 3 + q]] = [s.position[v * 3 + q]!, s.normal[v * 3 + q]!];
    ao[i * 2] = s.ao[v]!;
  });
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(ao, 2));
  return g;
}

/** Old stone: soot where the rain does not reach, streaks where it runs. */
function stone(k: Kit, g: THREE.BufferGeometry, color = STONE): void {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute | undefined;
  let i = 0;
  k.add('rubbed', g, color, (p, n) => {
    const open = uv && !g.index ? uv.getX(i++) : 1;
    const under = smooth(0.35, -0.6, n.y);
    const streak = 0.5 + 0.5 * wob(p.x * 22, p.y * 2.5, p.z * 22);
    return (0.35 + 0.65 * open) * (1 - GRIME * under * (0.45 + 0.55 * streak)) * (0.93 + 0.07 * wob(p.x * 9, p.y * 9, p.z * 9));
  });
}

export function statue(k: Kit, sign: (text: string, board: number, ink: number, serif: boolean) => string): void {
  // The pedestal: two steps, a base, a die with a panel on each side, a cornice.
  const course = (y: number, w: number, h: number, tone = 1): void => k.box('rubbed', 0, y, 0, w, h, w, new THREE.Color(STONE).multiplyScalar(tone).getHex());
  course(0, STATUE.solid, 0.2, 0.72);
  course(0.2, 1.35, 0.16, 0.8);
  course(0.36, 1.12, 0.12, 0.86);
  course(0.48, 1.04, 0.06, 0.8);
  course(0.54, 0.92, 1.06, 0.92);
  course(1.6, 1.02, 0.07, 0.86);
  course(1.67, 1.14, 0.1, 0.95);
  course(1.77, 0.98, 0.06, 0.84);
  for (let s = 0; s < 4; s++) k.move(0, 0, 0, () => {
    for (const x of [-0.34, 0.34]) k.box('rubbed', x, 0.68, 0.465, 0.035, 0.78, 0.03, STONE);
    for (const y of [0.68, 1.425]) k.box('rubbed', 0, y, 0.465, 0.71, 0.035, 0.03, STONE);
  }, (s * Math.PI) / 2);
  k.move(0, 0, 0, () => STATUE.words.forEach((w, i) => k.sheet(sign(w, ...PLATE), 0, 1.13 - i * 0.075, 0.468, 0.62, 0.062)), Math.PI);
  k.move(0, 1.83, 0, () => k.at(new THREE.Matrix4().makeScale(STATUE.scale, STATUE.scale, STATUE.scale), () => {
    stone(k, carve(body(), [-0.5, -0.06, -0.52], [0.5, 1.62, 0.42], 0.027));
    // His head, bent over the hand; curls and a wreath.
    k.move(0.015, 1.485, -0.005, () => {
      const face = headSdf(FACES[4]!);
      stone(k, carve((x, y, z) => face(x, y - 0.13, z), [-0.1, 0, -0.135], [0.1, 0.385, 0.125], 0.0065));
      const curls: Sdf = (x, y, z) => egg([0, 0.262, 0.012], [0.09, 0.105, 0.108])(x, y, z) + 0.011 * Math.sin(x * 95 + Math.sin(y * 60)) * Math.sin(y * 90 + z * 40) * 0.8;
      const hair = meet(curls, (x, y, z) => 0.285 - y - smooth(-0.06, 0.05, z) * 0.17 + Math.abs(x) * 0.02, 0.012);
      const leaves: Sdf = join(...Array.from({ length: 16 }, (_, i) => {
        const s = i % 2 ? 1 : -1;
        const a = -Math.PI / 2 + s * (0.16 + (i >> 1) * 0.34);
        const p = [Math.cos(a) * 0.092, 0.292 + 0.012 * (i % 4 < 2 ? 1 : -1), 0.012 + Math.sin(a) * 0.112] as const;
        const a1 = a - s * 0.28;
        return near(p, 0.045, cone(p, [Math.cos(a1) * 0.108, p[1] + 0.022, 0.012 + Math.sin(a1) * 0.128], 0.013, 0.004));
      }));
      stone(k, carve(join(hair, leaves), [-0.14, 0.05, -0.16], [0.14, 0.42, 0.18], 0.0105));
    }, -0.2, -0.3);
  }));
  // The pigeon, on his shoulder.
  k.move(-0.17 * STATUE.scale, 1.83 + 1.515 * STATUE.scale, 0.03, () => {
    const g = carve(pigeon, [-0.08, -0.02, -0.17], [0.08, 0.24, 0.22], 0.015);
    k.add('paint', g, 0x7e8790, (p, n) => (p.y > 0.12 && p.y < 0.165 ? 0.55 : p.z > 0.12 ? 0.6 : 1) * (0.75 + 0.25 * n.y));
  }, 0.7);
}

export type Figure = 'king' | 'gold' | 'silver';

/** Has a figure carved on a thread of its own (here, where there are none) and hands over its parts. */
export function offThread(which: Figure, make: (k: Kit) => void, put: (parts: Packed[]) => void): void {
  const here = (): void => {
    const k = new Kit();
    make(k);
    put(k.pack(false));
  };
  if (typeof Worker === 'undefined') return here();
  const w = new Worker(new URL('./statueWorker.ts', import.meta.url), { type: 'module' });
  w.onmessage = (e: MessageEvent<Packed[]>) => {
    w.terminate();
    put(e.data);
  };
  w.onerror = () => {
    w.terminate();
    here();
  };
  w.postMessage(which);
}

/** MOBILE: what is done with a figure that comes after the rest of the street has been put away (`Game`). */
export const late: { put: ((figure: THREE.Object3D) => void) | null } = { put: null };

/** A figure is done: up on its plinth. */
export function arrived(group: THREE.Object3D, figure: THREE.Object3D): void {
  group.add(figure);
  late.put?.(figure);
}

export function statues(nav: NavData, mats: Map<string, THREE.Material>, sign: (text: string, board: number, ink: number, serif: boolean) => string, plan?: MergePlan): Piece[] {
  const [x, z] = STATUE.at;
  if (x < nav.bounds.minX || x > nav.bounds.maxX || z < nav.bounds.minZ || z > nav.bounds.maxZ) return [];
  const group = new THREE.Group();
  group.name = 'statue';
  group.position.set(x, nav.kerbHeight, z);
  group.rotation.y = -STATUE.h;
  for (const w of STATUE.words) sign(w, ...PLATE);
  const put = (parts: Packed[]): void => arrived(group, Kit.meshes(planned(parts, plan), mats, true));
  offThread('king', (k) => statue(k, sign), put);
  return [{ id: 'statue', x, z, group }];
}
