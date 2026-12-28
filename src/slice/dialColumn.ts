import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 714: the column at Seven Dials, turned as a mason would: round steps worn at the edge, a pedestal with a base
 * and a cornice and a gilt sun in a sunk panel on every side, a Doric shaft that swells, and six blue dials with gilt hours,
 * each with the fan of lines that its own wall would have (the column is the seventh). It was a box, three octagons and a pipe.
 */
const [STONE, GRANITE, GILT] = [0xe4dac4, 0xb9b4aa, 0xe0b048];
/** The three steps: radius, foot, height. (One rides round them: they are as wide as ever.) */
export const STEPS = [[2.3, 0, 0.3], [1.95, 0.3, 0.3], [1.6, 0.6, 0.3]] as const;
export const TOP = 13.42;
type Ring = readonly [r: number, y: number];

/** Years of London: dark under every ledge, pale where the rain washes it, runs down from what stands out. */
const years = (seed: number) => (p: THREE.Vector3, n: THREE.Vector3): number => {
  const round = Math.round((Math.atan2(p.z, p.x) / 6.2832) * 36);
  const run = hash01(round + 40, seed);
  return Math.min(1.08, 0.86 + 0.2 * Math.max(0, n.y) - 0.34 * Math.max(0, -n.y) - (run > 0.62 ? 0.16 * (run - 0.62) / 0.38 : 0) + 0.05 * hash01(round + 40, seed + 1));
};

/** Turned about the upright: smooth round it for many sides, in flat faces for few; every edge of the profile stays an edge. `turn`: by how much of one side. */
function turned(k: Kit, mat: string, rings: readonly Ring[], n: number, color: number, seed: number, turn = 0): void {
  const [pos, nor, uv]: [number[], number[], number[]] = [[], [], []];
  const flat = n < 9;
  // (`rings` of few sides give the distance of the face, not of the corner.)
  const out = flat ? 1 / Math.cos(Math.PI / n) : 1;
  let run = 0;
  for (let j = 1; j < rings.length; j++) {
    const [[r0, y0], [r1, y1]] = [rings[j - 1]!, rings[j]!];
    const long = Math.hypot(r1 - r0, y1 - y0);
    const [no, ny] = [(y1 - y0) / long, (r0 - r1) / long];
    for (let i = 0; i < n; i++) {
      const [a, b] = [((i + turn) / n) * Math.PI * 2, ((i + 1 + turn) / n) * Math.PI * 2];
      const wide = (2 * Math.PI * Math.max(r0, r1)) / n;
      const put = (t: number, r: number, y: number, u: number, v: number): void => {
        pos.push(Math.cos(t) * r * out, y, Math.sin(t) * r * out);
        const f = flat ? (a + b) / 2 : t;
        nor.push(Math.cos(f) * no, ny, Math.sin(f) * no);
        uv.push(u, v);
      };
      const [u0, u1] = [i * wide, (i + 1) * wide];
      // Upright faces take the stone's courses by their height; the others by how far across they are.
      const [v0, v1] = Math.abs(no) > 0.7 ? [y0, y1] : [run, run + long];
      if (r0 > 0) { put(a, r0, y0, u0, v0); put(b, r1, y1, u1, v1); put(b, r0, y0, u1, v0); }
      if (r1 > 0) { put(a, r0, y0, u0, v0); put(a, r1, y1, u0, v1); put(b, r1, y1, u1, v1); }
    }
    run += long;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  k.add(mat, g, color, years(seed));
}
/** A quarter round from one ring to another, in three. */
const swell = (r0: number, y0: number, r1: number, y1: number, hollow = false): Ring[] =>
  [1, 2, 3].map((i) => {
    const t = (i / 3) * (Math.PI / 2);
    return hollow ? [r0 + (r1 - r0) * (1 - Math.cos(t)), y0 + (y1 - y0) * Math.sin(t)] : [r0 + (r1 - r0) * Math.sin(t), y0 + (y1 - y0) * (1 - Math.cos(t))];
  });

/** The ends of the hours on the i-th dial: from its middle near the top, in a fan that leans as its wall is turned from the south. */
export function hourLines(i: number): readonly (readonly [number, number])[] {
  const lean = ((i * 2 + 1) % 12) * 0.09 - 0.5;
  return Array.from({ length: 11 }, (_, h) => {
    const t = ((h - 5) / 5) * 1.36;
    // (The hours crowd to the one side of a dial that does not face the noon.)
    const a = t + lean * Math.cos(t) * 0.9;
    const [dx, dy] = [Math.sin(a), -Math.cos(a)];
    const reach = Math.min(0.295 / Math.max(0.001, Math.abs(dx)), 0.66 / Math.max(0.001, Math.abs(dy)), dy > -0.05 ? 0.295 : 9);
    return [dx * reach, 0.84 + dy * reach] as const;
  });
}

function dial(k: Kit, paint: string, i: number): void {
  k.sheet(paint, 0, 0.02, 0.012, 0.7, 1.06);
  // A gilt frame about it, with a bevel.
  for (const s of [-1, 1]) {
    k.box('brass', s * 0.345, 0.02, 0.014, 0.028, 1.06, 0.03, GILT);
    k.box('brass', 0, s > 0 ? 1.052 : 0.02, 0.014, 0.7, 0.028, 0.03, GILT);
  }
  const at: readonly [number, number] = [0, 0.84];
  for (const [h, [x, y]] of hourLines(i).entries()) {
    const l = Math.hypot(x - at[0], y - at[1]);
    const w = h % 5 === 0 ? 0.0095 : 0.006;
    const [px, py] = [(-(y - at[1]) / l) * w, ((x - at[0]) / l) * w];
    const [fx, fy] = [at[0] + ((x - at[0]) / l) * 0.13, at[1] + ((y - at[1]) / l) * 0.13];
    k.poly('brass', [[fx - px, fy - py, 0.017], [fx + px, fy + py, 0.017], [x + px, y + py, 0.017], [x - px, y - py, 0.017]].map((p) => p as [number, number, number]), GILT);
  }
  k.move(0, 0.84, 0.014, () => k.tube('brass', 0, 0, 0, 0.09, 0.075, 0.018, GILT, 20), 0, Math.PI / 2);
  // What throws the shadow: a plate on edge, leaning the way of its fan, with a scroll cut out below.
  const lean = (((i * 2 + 1) % 12) * 0.09 - 0.5) * 0.35;
  const foot = (y: number): number => lean * (0.84 - y);
  for (const s of [-1, 1]) {
    const e = s * 0.008;
    const l: [number, number, number][] = [[e, 0.86, 0.02], [foot(0.36) + e, 0.36, 0.4], [foot(0.36) + e, 0.33, 0.36], [foot(0.5) + e, 0.52, 0.02]];
    k.poly('brass', s > 0 ? l : [...l].reverse(), GILT);
  }
  k.poly('brass', [[-0.008, 0.86, 0.02], [0.008, 0.86, 0.02], [foot(0.36) + 0.008, 0.36, 0.4], [foot(0.36) - 0.008, 0.36, 0.4]], GILT);
}

/** The blue behind the hours: deeper to the edge, a rule round it, a sun at the head. */
export function paintDial(g: CanvasRenderingContext2D, W: number, H: number): void {
  const deep = g.createRadialGradient(W / 2, H * 0.3, W * 0.1, W / 2, H * 0.45, H * 0.8);
  deep.addColorStop(0, '#2f62a0');
  deep.addColorStop(1, '#143058');
  g.fillStyle = deep;
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#d8b35a';
  g.lineWidth = W * 0.012;
  g.strokeRect(W * 0.085, H * 0.06, W * 0.83, H * 0.88);
  g.beginPath();
  for (let i = 0; i < 24; i++) {
    const [a, r] = [(i / 24) * Math.PI * 2, W * (i % 2 ? 0.14 : 0.21)];
    g[i ? 'lineTo' : 'moveTo'](W / 2 + Math.cos(a) * r, H * 0.225 + Math.sin(a) * r);
  }
  g.closePath();
  g.fillStyle = '#d8b35a';
  g.fill();
  g.font = `bold ${Math.round(H * 0.075)}px Georgia, serif`;
  g.textAlign = 'center';
  g.fillText('XII', W / 2, H * 0.92);
}

/** A sun in relief, 0.34 across the rays. */
function sun(k: Kit): void {
  for (let i = 0; i < 16; i++) {
    const [a, long] = [(i / 16) * Math.PI * 2, i % 2 ? 0.25 : 0.34];
    const p = (t: number, r: number, z: number): [number, number, number] => [Math.cos(t) * r, Math.sin(t) * r, z];
    k.poly('brass', [p(a - 0.17, 0.14, 0.004), p(a, long, 0.004), p(a, 0.14, 0.034)], GILT);
    k.poly('brass', [p(a, 0.14, 0.034), p(a, long, 0.004), p(a + 0.17, 0.14, 0.004)], GILT);
  }
  k.add('brass', new THREE.SphereGeometry(0.155, 18, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.36), GILT);
}

export function dialColumn(k: Kit, paint: string): void {
  // Steps, their edges rounded by three hundred years of sitting.
  for (const [i, [r, y, h]] of STEPS.entries()) {
    const in_ = i < 2 ? STEPS[i + 1]![0] : 0.8;
    turned(k, 'granite', [[r - 0.03, y], [r - 0.035, y + h - 0.09], [r - 0.005, y + h - 0.075], [r, y + h - 0.045], [r - 0.012, y + h - 0.014], [r - 0.05, y + h], [in_ - 0.05, y + h]], 48, GRANITE, 7140 + i);
  }
  // The pedestal: plinth, base, die, cornice.
  const base: Ring[] = [[0.75, 0.9], [0.75, 1.12], [0.735, 1.135], ...swell(0.735, 1.135, 0.665, 1.2, true), [0.665, 1.225], [0.625, 1.24]];
  turned(k, 'portland', [...base, [0.625, 3.1], [0.65, 3.115], [0.65, 3.15], ...swell(0.65, 3.15, 0.74, 3.25), [0.79, 3.25], [0.79, 3.37], [0.805, 3.385], [0.805, 3.42], [0.77, 3.46], [0.5, 3.5]], 4, STONE, 7144, 0.5);
  for (let i = 0; i < 4; i++) k.move(0, 0, 0, () => {
    // A panel sunk in a moulded frame, and the sun in it.
    const [w, y0, y1, z] = [0.46, 1.4, 2.94, 0.626];
    k.box('portland', 0, y0, z - 0.012, w * 2 - 0.02, y1 - y0, 0.016, 0xb4aa94);
    for (const s of [-1, 1]) {
      k.box('portland', s * w, y0 - 0.03, z, 0.06, y1 - y0 + 0.06, 0.044, STONE);
      k.box('portland', 0, s > 0 ? y1 - 0.03 : y0 - 0.03, z, w * 2, 0.06, 0.044, STONE);
    }
    k.move(0, 2.3, z - 0.002, () => sun(k));
  }, (i * Math.PI) / 2);
  // The shaft: a base of two rolls and a hollow, a swell a third of the way up, a ring at the neck, the capital.
  const shaft = Array.from({ length: 11 }, (_, i): Ring => {
    const t = i / 10;
    return [0.44 - 0.075 * t ** 1.7, 3.93 + t * 6.17];
  });
  turned(k, 'portland', [
    [0.56, 3.5], [0.6, 3.52], [0.615, 3.565], [0.6, 3.61], [0.56, 3.63], [0.53, 3.635], [0.505, 3.67], [0.51, 3.7], [0.54, 3.715], [0.555, 3.75], [0.54, 3.785], [0.5, 3.8], [0.48, 3.81], [0.455, 3.86],
    ...shaft, [0.395, 10.115], [0.41, 10.14], [0.395, 10.165], [0.37, 10.18], [0.37, 10.38], [0.4, 10.385], [0.4, 10.415], ...swell(0.4, 10.415, 0.56, 10.6), [0.58, 10.62],
  ], 32, STONE, 7150);
  turned(k, 'portland', [[0.5, 10.62], [0.62, 10.62], [0.62, 10.76], [0.63, 10.775], ...swell(0.63, 10.775, 0.68, 10.84), [0.68, 10.87], [0.3, 10.9]], 4, STONE, 7151, 0.5);
  // The block with the dials, between a moulded foot and a cornice; over that a cap, and a gilt ball on it.
  turned(k, 'portland', [[0.62, 10.88], [0.74, 10.9], [0.74, 10.96], [0.71, 11.0], [0.69, 11.02], [0.69, 12.14], [0.71, 12.16], ...swell(0.71, 12.16, 0.8, 12.24), [0.84, 12.24], [0.84, 12.31], [0.86, 12.34], [0.8, 12.4], [0.62, 12.46], ...swell(0.62, 12.46, 0.2, 12.86, true).map(([r, y]): Ring => [r, y]), [0.13, 12.9], [0.13, 12.94], [0.0, 12.96]], 6, STONE, 7152, 0.5);
  for (let i = 0; i < 6; i++) {
    // (The block has a face at every sixty degrees from x: these look out of z.)
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    k.move(Math.sin(a) * 0.69, 11.04, Math.cos(a) * 0.69, () => dial(k, paint, i), a);
  }
  k.tube('brass', 0, 12.94, 0, 0.05, 0.035, 0.12, GILT, 12);
  k.ball('brass', 0, 13.2, 0, 0.165, GILT, 1, 20);
  k.tube('brass', 0, 13.35, 0, 0.022, 0.004, 0.07, GILT, 8);
}
