import * as THREE from 'three';
import { Kit } from './kit';
import { panel } from './textures';

/**
 * GFX-MAP, step 174: the Patrol's helicopter, of no maker: a round cabin with its glass, the engines' housing, a boom with a
 * shrouded tail rotor, skids, a lamp under the nose, and a word for those below. Nose towards -z, its skids at 0.
 */
const [NAVY, YELLOW, GLASS, DARK, STEEL] = [0x1f3f7a, 0xe8c531, 0x0e151c, 0x1a1c1f, 0x8d9398];

/** z, its underside, its top, half its width. */
type Ring = readonly [number, number, number, number];
const HULL: readonly Ring[] = [
  [-2.6, 1.0, 1.04, 0.03], [-2.52, 0.86, 1.18, 0.24], [-2.3, 0.7, 1.42, 0.47], [-1.9, 0.57, 1.76, 0.68], [-1.3, 0.49, 2.06, 0.82], [-0.5, 0.46, 2.19, 0.88], [0.5, 0.48, 2.2, 0.88],
  [1.1, 0.6, 2.18, 0.78], [1.7, 0.92, 2.08, 0.52], [2.3, 1.22, 1.95, 0.31], [3.4, 1.38, 1.9, 0.23], [4.8, 1.48, 1.86, 0.17], [5.0, 1.52, 1.84, 0.1],
];
const HOUSING: readonly Ring[] = [[-0.75, 2.02, 2.06, 0.1], [-0.55, 1.95, 2.3, 0.36], [0, 1.95, 2.48, 0.46], [0.9, 1.9, 2.46, 0.45], [1.6, 1.85, 2.3, 0.34], [2.05, 1.85, 2.02, 0.12]];

/** A ring at z, smoothly between those given. */
function ringAt(rings: readonly Ring[], z: number): [number, number, number] {
  let i = 0;
  while (i < rings.length - 2 && z > rings[i + 1]![0]) i++;
  const [a, b] = [rings[i]!, rings[i + 1]!];
  const [p, q] = [rings[i - 1] ?? a, rings[i + 2] ?? b];
  const l = b[0] - a[0];
  const t = Math.min(1, Math.max(0, (z - a[0]) / l));
  return [1, 2, 3].map((c) => {
    const m0 = p === a ? (b[c]! - a[c]!) / l : (b[c]! - p[c]!) / (b[0] - p[0]);
    const m1 = q === b ? (b[c]! - a[c]!) / l : (q[c]! - a[c]!) / (q[0] - a[0]);
    const [t2, t3] = [t * t, t * t * t];
    return (2 * t3 - 3 * t2 + 1) * a[c]! + (t3 - 2 * t2 + t) * l * m0 + (-2 * t3 + 3 * t2) * b[c]! + (t3 - t2) * l * m1;
  }) as [number, number, number];
}

/** A skin over rings, its bits sorted by what `of` says they are: at `s` along (raked: the top leans back) and `a` round from the right. */
function hull(k: Kit, rings: readonly Ring[], marks: readonly number[], rake: number, of: (s: number, a: number) => readonly [mat: string, color: number]): void {
  const n = 56;
  const [z0, z1] = [rings[0]![0], rings[rings.length - 1]![0]];
  const at = (s: number, a: number, off = 0): THREE.Vector3 => {
    const ease = Math.min(1, Math.max(0, (s - z0) / 0.5)) * Math.min(1, Math.max(0, (z1 - s) / 0.5)) * Math.min(1, Math.max(0, (1.4 - s) / 0.6));
    const z = s + rake * Math.sin(a) * ease;
    const [lo, hi, w] = ringAt(rings, z);
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const p = 2 / 2.5;
    return new THREE.Vector3(Math.sign(c) * Math.abs(c) ** p * (w + off), (lo + hi) / 2 + Math.sign(q) * Math.abs(q) ** p * ((hi - lo) / 2 + off), z);
  };
  const normal = (s: number, a: number): THREE.Vector3 => {
    const e = 1e-3;
    const [ds, da] = [at(Math.min(z1, s + e), a).sub(at(Math.max(z0, s - e), a)), at(s, a + e).sub(at(s, a - e))];
    const v = da.cross(ds);
    if (v.lengthSq() < 1e-16) return new THREE.Vector3(0, 0, s < (z0 + z1) / 2 ? -1 : 1);
    v.normalize();
    // Out of the middle, whichever way the two run.
    return v.x * Math.cos(a) + v.y * Math.sin(a) + v.z * (s < (z0 + z1) / 2 ? -0.2 : 0.2) < 0 ? v.negate() : v;
  };
  const cuts = [...new Set([...marks, ...rings.map((r) => r[0])])].sort((a, b) => a - b);
  const along: number[] = [];
  cuts.forEach((c, i) => {
    const next = cuts[i + 1];
    if (next === undefined) return void along.push(c);
    const steps = Math.max(1, Math.ceil((next - c) / 0.2));
    for (let q = 0; q < steps; q++) along.push(c + ((next - c) * q) / steps);
  });
  const bits = new Map<string, { mat: string; color: number; pos: number[]; nor: number[] }>();
  for (let i = 0; i + 1 < along.length; i++)
    for (let j = 0; j < n; j++) {
      const [s0, s1, a0, a1] = [along[i]!, along[i + 1]!, (j / n) * Math.PI * 2, ((j + 1) / n) * Math.PI * 2];
      const [mat, color] = of((s0 + s1) / 2, (a0 + a1) / 2);
      const key = `${mat}${color}`;
      let b = bits.get(key);
      if (!b) bits.set(key, (b = { mat, color, pos: [], nor: [] }));
      const corners = [[s0, a0], [s0, a1], [s1, a1], [s1, a0]] as const;
      const [p, q] = [corners.map((c) => at(...c)), corners.map((c) => normal(...c))];
      const face = p[2]!.clone().sub(p[0]!).cross(p[3]!.clone().sub(p[1]!));
      const order = face.dot(q[0]!.clone().add(q[2]!)) > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
      for (const o of order) {
        b.pos.push(p[o]!.x, p[o]!.y, p[o]!.z);
        b.nor.push(q[o]!.x, q[o]!.y, q[o]!.z);
      }
    }
  for (const b of bits.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
    k.add(b.mat, g, b.color);
  }
}

/** A flat plate with a round edge, by its outline in (z, y), standing at x. */
function plate(k: Kit, x: number, thick: number, line: readonly (readonly [number, number])[], color: number): void {
  const shape = new THREE.Shape(line.map(([z, y]) => new THREE.Vector2(-z, y)));
  k.add('gloss', new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2).translate(x, 0, 0), color);
}

export function heliBody(k: Kit): void {
  const TAU = Math.PI * 2;
  hull(k, HULL, [-2.32, -1.2, -1.1, -0.3, -0.2, 0.62, 1.5, 1.6], 0.22, (s, a) => {
    // How far up a side, 0 at the widest, whichever side.
    const up = Math.asin(Math.sin(a));
    const side = Math.abs(Math.cos(a));
    if (s > -2.32 && s < -1.2 && up > 0.12 && up < 1.5 && !(side < 0.06)) return ['gloss', GLASS];
    if (((s > -1.1 && s < -0.3) || (s > -0.2 && s < 0.62)) && up > 0.12 && up < 0.9) return ['gloss', GLASS];
    // The chin's glass, to look down through.
    if (s > -2.32 && s < -1.75 && up < -0.35 && up > -0.95) return ['gloss', GLASS];
    if (up < -0.05 && up > -0.4 && s > -2.3) return ['gloss', YELLOW];
    return ['gloss', NAVY];
  });
  hull(k, HOUSING, [], 0, () => ['gloss', NAVY]);
  for (const s of [-1, 1]) {
    // Air in, exhaust out.
    k.box('trim', s * 0.4, 2.14, -0.36, 0.12, 0.2, 0.2, DARK, 0.03);
    k.move(s * 0.25, 2.2, 1.78, () => k.tube('iron', 0, 0, 0, 0.1, 0.12, 0.34, 0x4a4744, 16, true), 0, Math.PI / 2 - 0.3);
    // The skid: turned up in front, on two bowed legs.
    const x = s * 1.02;
    k.add('trim', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[x, 0.42, -2.1], [x, 0.17, -1.92], [x, 0.055, -1.6], [x, 0.05, 0], [x, 0.05, 1.5]].map((p) => new THREE.Vector3(...p))), 36, 0.05, 10), DARK);
    for (const z of [-1.0, 0.85]) k.add('trim', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.56, z], [s * 0.6, 0.5, z], [s * 0.92, 0.3, z], [x, 0.05, z]].map((p) => new THREE.Vector3(...p))), 16, 0.04, 8), DARK);
    k.box('trim', s * 0.96, 0.3, -0.5, 0.2, 0.03, 1.0, DARK);
    // Door handles, hinges.
    for (const z of [-0.42, 0.5]) k.box('chrome', s * 0.885, 1.14, z, 0.02, 0.03, 0.14, STEEL);
    // The tailplane, and the plates at its ends.
    k.box('gloss', s * 0.62, 1.68, 4.25, 1.1, 0.05, 0.42, NAVY, 0.02);
    plate(k, s * 1.18, 0.03, [[3.98, 1.45], [4.1, 1.98], [4.5, 2.02], [4.56, 1.45]], YELLOW);
    k.ball('gloss', s * 1.18, 2.06, 4.25, 0.045, s < 0 ? 0xd02a20 : 0x20a850, 1, 10);
  }
  // The ring round the tail rotor, its struts, the fin over it.
  k.add('gloss', new THREE.TorusGeometry(0.66, 0.13, 12, 40).scale(1, 1, 1.1).rotateY(Math.PI / 2).translate(0, 1.62, 5.5), NAVY);
  for (let i = 0; i < 6; i++) k.rod('trim', [0.06, 1.62, 5.5], [0.06, 1.62 + Math.sin((i / 6) * TAU) * 0.6, 5.5 + Math.cos((i / 6) * TAU) * 0.6], 0.018, DARK, 6);
  plate(k, 0, 0.09, [[5.1, 2.2], [5.62, 3.05], [6.02, 3.05], [5.92, 2.15]], YELLOW);
  plate(k, 0, 0.07, [[5.3, 1.05], [5.6, 0.72], [5.78, 0.74], [5.8, 1.05]], NAVY);
  // Under the nose: the lamp in its yoke, and the ball that watches.
  k.move(0.3, 0.42, -1.7, () => {
    k.tube('trim', 0, 0, 0, 0.05, 0.05, 0.16, DARK, 12);
    k.move(0, -0.06, 0, () => {
      k.tube('gloss', 0, -0.16, 0, 0.17, 0.12, 0.3, DARK, 20);
      k.tube('heliLamp', 0, -0.17, 0, 0.15, 0.15, 0.015, 0xffffff, 20);
    }, 0, 0.5);
  });
  k.tube('trim', -0.3, 0.42, -1.7, 0.06, 0.06, 0.14, DARK, 12);
  k.ball('gloss', -0.3, 0.34, -1.7, 0.16, DARK, 1, 18);
  k.ball('gloss', -0.3, 0.3, -1.83, 0.055, 0x3a5a78, 1, 10);
  // The mast, aerials, a wiper.
  k.tube('chrome', 0, 2.42, 0.1, 0.09, 0.07, 0.24, STEEL, 14);
  k.rod('trim', [0, 1.92, 2.6], [0, 2.32, 2.85], 0.012, DARK, 6);
  k.rod('trim', [0.2, 0.5, 0.7], [0.2, 0.18, 0.8], 0.012, DARK, 6);
  k.rod('trim', [0.08, 1.3, -2.42], [0.3, 1.72, -1.99], 0.012, DARK, 6);
  // On the boom, and on the belly for whoever looks up.
  for (const s of [-1, 1]) k.move(s * 0.288, 1.66, 3.3, () => k.sheet('heliName', 0, -0.1, 0, 1.2, 0.2), (s * Math.PI) / 2);
  k.move(0, 0.447, -0.05, () => k.sheet('heliBelly', 0, -0.5, 0, 1.0, 1.0), Math.PI, Math.PI / 2);
}

/** The four blades and their hub, turning about (0, 0, 0). */
export function mainRotor(k: Kit): void {
  k.tube('trim', 0, -0.06, 0, 0.16, 0.12, 0.16, DARK, 18);
  for (let i = 0; i < 4; i++) k.move(0, 0, 0, () => {
    k.box('chrome', 0.32, -0.03, 0, 0.46, 0.06, 0.1, STEEL, 0.02);
    k.move(0.5, 0, 0, () => {
      k.box('trim', 2.05, -0.012, 0, 4.1, 0.024, 0.28, DARK, 0.01);
      k.box('gloss', 4.12, -0.013, 0, 0.2, 0.026, 0.282, YELLOW);
    }, 0, 0.07, -0.02);
  }, (i / 4) * Math.PI * 2);
}

/** The tail's, turning about x. */
export function tailRotor(k: Kit): void {
  k.move(0, 0, 0, () => k.tube('trim', 0, -0.06, 0, 0.11, 0.11, 0.12, DARK, 14), 0, 0, Math.PI / 2);
  for (let i = 0; i < 8; i++) k.move(0, 0, 0, () => k.move(0, 0.1, 0, () => k.box('trim', 0, 0, 0, 0.012, 0.44, 0.09, DARK), 0.5), 0, (i / 8) * Math.PI * 2);
}

export interface HeliModel {
  body: THREE.Group;
  rotor: THREE.Group;
  tail: THREE.Group;
}
export const ROTOR_AT = [0, 2.68, 0.1] as const;
export const TAIL_AT = [0, 1.62, 5.5] as const;

/** In the street's materials, with its lettering and its lamp. */
export function heliModel(materials: ReadonlyMap<string, THREE.Material>): HeliModel {
  const words = (w: number, h: number, lines: readonly string[], ink: string): THREE.MeshStandardMaterial => {
    const map = panel(w, h, (g) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = ink;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const size = Math.min(h / (lines.length * 1.12), w / (Math.max(...lines.map((l) => l.length)) * 0.68));
      g.font = `bold ${Math.floor(size)}px 'Gill Sans', 'Gill Sans MT', Futura, sans-serif`;
      lines.forEach((l, i) => g.fillText(l, w / 2, h * ((i + 0.5) / lines.length)));
    });
    return new THREE.MeshStandardMaterial({ map, vertexColors: true, transparent: true, alphaTest: 0.3, roughness: 0.5 });
  };
  const own = new Map<string, THREE.Material>([
    ...materials,
    ['heliName', words(768, 128, ['CITY PATROL'], '#e8c531')],
    ['heliBelly', words(512, 512, ['PLEASE', 'DO NOT', 'WAVE'], '#ffffff')],
    ['heliLamp', new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6d8, emissiveIntensity: 6 })],
  ]);
  const make = (f: (k: Kit) => void): THREE.Group => {
    const k = new Kit();
    f(k);
    return k.build(own);
  };
  const rotor = make(mainRotor);
  // What the eye makes of the blades.
  const disc = new THREE.Mesh(new THREE.RingGeometry(0.5, 4.7, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x20242a, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide }));
  rotor.add(disc);
  return { body: make(heliBody), rotor, tail: make(tailRotor) };
}
