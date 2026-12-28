import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 547: what a restaurant's guests sit at and on. The paint takes no light, so the folds of a cloth and the hollow of a
 * chair's back are in the colours. A chair stands at the origin and its sitter looks to +z.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = [number, number, number];
const quads = (l: readonly (readonly [P, P, P, P])[]): THREE.BufferGeometry =>
  new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap(([a, b, c, d]) => [a, b, c, a, c, d]).flat(), 3));

/** A cloth over a square table: along one side of it, 0..1, how far it stands out and how far down it comes. */
const HANG = [[0, 0.035, 0.36], [0.1, 0.004, 0.27], [0.24, 0.024, 0.225], [0.42, 0.006, 0.215], [0.6, 0.026, 0.215], [0.78, 0.005, 0.23], [0.9, 0.024, 0.275], [1, 0.035, 0.36]] as const;
export function tablecloth(k: Kit, shade: Shade, x: number, z: number, half: number, top: number, color: number): void {
  k.poly('shop', [[x - half, top, z + half], [x + half, top, z + half], [x + half, top, z - half], [x - half, top, z - half]], color);
  for (let side = 0; side < 4; side++) {
    const at = (t: number, out: number, y: number): P => [(t - 0.5) * 2 * (half + (t === 0 || t === 1 ? out : 0)), y, half + out];
    const faces: [P, P, P, P][] = [];
    for (let i = 1; i < HANG.length; i++) {
      const [[a, p, d], [b, q, e]] = [HANG[i - 1]!, HANG[i]!];
      faces.push([at(a, p, top - d), at(b, q, top - e), at(b, 0, top), at(a, 0, top)]);
    }
    k.move(x, 0, z, () => k.add('shop', quads(faces), color, (p, n) => {
      const along = p.x / (2 * half) + 0.5;
      const out = HANG.reduce((s, h) => (Math.abs(h[0] - along) < Math.abs(s[0] - along) ? h : s))[1];
      return shade(p, n) * (p.y > top - 0.01 ? 0.92 : 0.62 + out * 9);
    }), (side * Math.PI) / 2);
  }
}

/** A board bent to a back: from y0 to y1, `half` wide, its middle `bend` behind its ends. */
function bent(k: Kit, shade: Shade, y0: number, y1: number, half: number, z: number, bend: number, color: number, thick = 0.022): void {
  const faces: [P, P, P, P][] = [];
  const at = (i: number, y: number, back: number): P => [((i - 2) / 2) * half, y, z - bend * (1 - ((i - 2) / 2) ** 2) - back];
  for (let i = 0; i < 4; i++) {
    faces.push([at(i, y0, 0), at(i + 1, y0, 0), at(i + 1, y1, 0), at(i, y1, 0)]);
    faces.push([at(i + 1, y0, thick), at(i, y0, thick), at(i, y1, thick), at(i + 1, y1, thick)]);
    faces.push([at(i, y1, 0), at(i + 1, y1, 0), at(i + 1, y1, thick), at(i, y1, thick)]);
  }
  k.add('shop', quads(faces), color, (p, n) => shade(p, n) * (n.y > 0.5 ? 1.25 : 0.8 + 0.22 * ((p.y - y0) / (y1 - y0))) * (1 - 0.2 * (1 - Math.abs(p.x) / half)));
}

/** Kinds: 0 a padded back with buttons, 1 a ladder back, 2 bent wood in a hoop, 3 a deep curved back on short arms. */
export function chair(k: Kit, shade: Shade, kind: number, seat: number, wood: number): void {
  const lit: Shade = (p, n) => shade(p, n) * (n.y > 0.5 ? 1.15 : 0.72);
  const high = kind === 3 ? 0.7 : 0.9;
  for (const a of [-1, 1]) {
    k.rod('shop', [a * 0.185, 0, 0.175], [a * 0.165, 0.42, 0.155], 0.015, wood, 4, true);
    k.rod('shop', [a * 0.185, 0, -0.215], [a * 0.165, 0.42, -0.175], 0.015, wood, 4, true);
    if (kind !== 2) k.rod('shop', [a * 0.165, 0.42, -0.175], [a * 0.18, high, -0.215], 0.015, wood, 4, true);
    k.fine(() => k.rod('shop', [a * 0.175, 0.2, 0.165], [a * 0.175, 0.2, -0.195], 0.009, wood, 4, true));
  }
  k.box('shop', 0, 0.4, 0, 0.38, 0.03, 0.39, wood, 0, lit);
  k.box('shop', 0, 0.43, 0.005, 0.36, 0.04, 0.36, seat, 0, lit);
  if (kind === 0) {
    bent(k, shade, 0.56, 0.9, 0.18, -0.195, 0.035, seat, 0.04);
    k.fine(() => { for (const [x, y] of [[-0.08, 0.79], [0.08, 0.79], [0, 0.68]] as const) k.box('shop', x, y, -0.218 + Math.abs(x) * 0.09, 0.014, 0.014, 0.006, wood); });
  } else if (kind === 1) {
    for (const y of [0.56, 0.69, 0.82]) bent(k, shade, y, y + 0.065, 0.178, -0.19 - (y - 0.42) * 0.08, 0.025, wood, 0.012);
  } else if (kind === 2) {
    const hoop = (w: number, y: number): void => {
      let last: P = [-w, 0.44, -0.18];
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI - (i * Math.PI) / 6;
        const next: P = [Math.cos(a) * w, y + Math.sin(a) * w, -0.2 - Math.sin(a) * 0.015];
        k.rod('shop', last, next, 0.012, wood, 4, true);
        last = next;
      }
      k.rod('shop', last, [w, 0.44, -0.18], 0.012, wood, 4, true);
    };
    hoop(0.175, 0.72);
    k.fine(() => hoop(0.09, 0.68));
  } else {
    bent(k, shade, 0.56, 0.82, 0.2, -0.17, 0.06, seat, 0.03);
    for (const a of [-1, 1]) {
      k.rod('shop', [a * 0.2, 0.66, -0.18], [a * 0.2, 0.64, 0.06], 0.014, wood, 4, true);
      k.rod('shop', [a * 0.2, 0.64, 0.06], [a * 0.17, 0.42, 0.09], 0.012, wood, 4, true);
    }
  }
}

/** Step 548: a café's round table with two of them, along x. */
export function roundTable(k: Kit, shade: Shade, x: number, z: number, top: number, seat: number, kind: number): void {
  k.tube('shop', x, 0, z, 0.2, 0.2, 0.025, 0x22262a, 14);
  k.tube('shop', x, 0.02, z, 0.025, 0.025, 0.7, 0x22262a, 8);
  k.tube('shop', x, 0.72, z, 0.3, 0.3, 0.03, top, 22);
  for (const a of [-1, 1]) k.move(x + a * 0.56, 0, z, () => chair(k, shade, kind, seat, 0x3a2a20), (-a * Math.PI) / 2);
}
