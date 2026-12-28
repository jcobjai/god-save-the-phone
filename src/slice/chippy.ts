import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { lookOf } from './dining';
import { Faces, col } from './faces';
import type { Draw } from './framed';
import { poster } from './fryHouse';
import { GRILL_POSTERS } from './grillHouse';
import type { Kit } from './kit';
import { print } from './prints';

/**
 * GFX-MAP, step 680: a fish and chip shop was a chicken shop: the same red tiles, a heap of drumsticks in the cabinet and a
 * hamburger on the wall. Now it is blue and white, with a range one can see one's face in and fish in it.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = readonly [number, number];
const [OUT, UP] = [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)];
const [BATTER, STEEL, ENAMEL, BLUE, CHIP] = [0xd8922e, 0xc4c8cc, 0xf4eedc, 0x2a6496, 0xecc05a];

// --- Its posters.
const FISH: readonly Draw[] = [
  // The thing itself, on chips.
  (s) => {
    s.over();
    s.fan([[-0.24, -0.17], [0.24, -0.17], [0.29, 0.0], [-0.29, 0.0]], 0xfaf6ea, 0xdcd4c0);
    s.over();
    for (let i = 0; i < 12; i++) s.bar([-0.22 + i * 0.038, -0.05 + ((i * 7) % 3) * 0.02], [-0.25 + ((i * 5) % 12) * 0.043, 0.07 + ((i * 3) % 4) * 0.014], 0.026, i % 2 ? CHIP : 0xf6d67e);
    s.over();
    s.fan([[0.15, 0.09], [0.3, 0.19], [0.27, 0.08], [0.31, 0.0]], 0xd8922e, 0xa8621c);
    s.oval(-0.03, 0.08, 0.23, 0.075, 0xeab050, 0xa8621c, 18, 0.05);
    s.over();
    for (const [u, v] of [[-0.14, 0.1], [-0.05, 0.12], [0.04, 0.09], [0.1, 0.12], [-0.02, 0.06], [-0.1, 0.055]] as const) s.oval(u, v, 0.02, 0.013, 0xf8d488, 0xd8922e, 7, u * 5);
  },
  // Before it was: swimming the other way.
  (s) => {
    s.over();
    s.fan([[0.16, 0], [0.3, 0.13], [0.26, 0], [0.3, -0.13]], 0x3a6a8c, 0x26506e);
    s.fan([[-0.06, 0.09], [0.0, 0.18], [0.12, 0.07]], 0x3a6a8c, 0x26506e);
    s.over();
    s.oval(-0.04, 0, 0.24, 0.115, 0x8ab4c8, 0x3a6a8c, 20);
    s.over();
    s.oval(-0.05, -0.045, 0.19, 0.05, 0xe4ecec, 0xb4ccd4, 16);
    s.oval(-0.19, 0.03, 0.022, 0.022, 0xffffff, 0xffffff, 9);
    s.over();
    s.oval(-0.187, 0.03, 0.011, 0.011, 0x14181c, 0x14181c, 8);
    s.bar([-0.12, 0.075], [-0.115, -0.07], 0.01, 0x3a6a8c);
    for (let i = 0; i < 3; i++) s.bar([-0.05 + i * 0.07, 0.045], [-0.02 + i * 0.07, 0.02], 0.012, 0x3a6a8c, 0.003);
  },
  // Half a lemon.
  (s) => {
    s.over();
    s.oval(0, 0, 0.21, 0.2, 0xf4cc2c, 0xe0a81c, 22);
    s.over();
    s.oval(0, 0, 0.185, 0.175, 0xfdf6d8, 0xfaf0c0, 22);
    s.over();
    for (let i = 0; i < 9; i++) {
      const [a, w] = [(i / 9) * Math.PI * 2, 0.3];
      s.fan([[Math.cos(a) * 0.02, Math.sin(a) * 0.02], [Math.cos(a - w) * 0.15, Math.sin(a - w) * 0.143], [Math.cos(a) * 0.165, Math.sin(a) * 0.157], [Math.cos(a + w) * 0.15, Math.sin(a + w) * 0.143]], 0xf8dc5a, 0xf0c83a);
    }
  },
];

/** What kind of house a fryer is, if it is one of its own: its walls, floor, tiles, and what hangs on the walls. */
export interface Eatery { kind: 'fish' | 'grill'; wall: number; floor: number; tile: number; items: readonly Draw[]; grounds: readonly (readonly [number, number])[] }
const EATERIES: Readonly<Record<string, Eatery>> = {
  'BATTER & BANTER': { kind: 'fish', wall: 0xd6e2dc, floor: 0x3a6e98, tile: BLUE, items: FISH, grounds: [[0x7ab4cc, 0x68a4be], [0x2a6496, 0x245884], [0xf0c848, 0xe8ba34]] },
  // Step 681.
  'MANGAL & MATE': { kind: 'grill', wall: 0xecd4a6, floor: 0x9a4e34, tile: 0x1f7f80, items: GRILL_POSTERS, grounds: [[0x2a9a98, 0x23868a], [0xe8a83a, 0xdc9828], [0x244a8c, 0x1e407c]] },
};
let byLook: Map<number, Eatery> | null = null;
export const eateryOf = (look: number): Eatery | undefined => (byLook ??= new Map(Object.entries(EATERIES).map(([n, e]) => [lookOf(`sg:${n}`), e]))).get(look);

/** The n-th fish in batter, lying along x on (x, y, z): thick at the shoulder, thin at the tail, which curls. */
export function fish(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const [turn, dark] = [(hash01(n, 680) - 0.5) * 0.35 + (n % 2 ? Math.PI : 0), 0.9 + 0.25 * hash01(n, 681)];
  k.fine(() => k.move(x, y, z, () => {
    const o = new Faces();
    const [M, long] = [7, 0.23];
    const R = [0.008, 0.028, 0.037, 0.036, 0.03, 0.021, 0.014, 0.03, 0.026];
    const ring = (i: number, j: number): [number[], THREE.Color] => {
      const a = ((j % M) / M) * Math.PI * 2;
      const rough = hash01(n * 97 + i * 9 + (j % M), 682);
      const tail = i > 6;
      const r = R[i]! * (0.86 + 0.28 * rough);
      const h = 0.018 + Math.max(-0.018, Math.sin(a) * r * (tail ? 0.22 : 0.62)) + (tail ? (i - 6) * 0.008 : 0);
      return [[(i / 8 - 0.5) * long, h, Math.cos(a) * r], col(BATTER, by * dark * (0.55 + 0.32 * (Math.sin(a) * 0.5 + 0.5) + 0.42 * rough) * (tail ? 0.86 : 1))];
    };
    for (let i = 1; i < R.length; i++) for (let j = 0; j < M; j++) {
      const [[a, ca], [b, cb], [d, cd], [e, ce]] = [ring(i - 1, j), ring(i, j), ring(i, j + 1), ring(i - 1, j + 1)];
      o.tri(a, b, d, ca, cb, cd);
      o.tri(a, d, e, ca, cd, ce);
    }
    o.put(k);
  }, turn));
  k.afar(() => k.box('shop', x, y, z, 0.2, 0.045, 0.06, BATTER, 0, shade));
}

/** A pie in its tin, its lid crimped. */
function pie(o: Faces, x: number, y: number, z: number, by: number): void {
  const c = (h: number, t: number): THREE.Color => col(h, t * by);
  o.turned(x, z, [[0.038, y, c(0xb8bcc0, 0.6)], [0.05, y + 0.03, c(0xd8dce0, 1.1)], [0.055, y + 0.032, c(0xb8702a, 0.9)], [0.052, y + 0.04, c(0xe8b05a, 1.1)], [0.036, y + 0.038, c(0xb8702a, 0.95)], [0, y + 0.046, c(0xe0a04a, 1.1)]], 12);
}

/** The front of the range from x0 to x1: cream enamel with a blue sun coming up in each bay, and bands of bright steel. */
export function rangeFront(k: Kit, shade: Shade, x0: number, x1: number, y0: number, y1: number, z: number): void {
  k.fine(() => {
    const o = new Faces();
    const by = shade(new THREE.Vector3((x0 + x1) / 2, (y0 + y1) / 2, z), OUT);
    const c = (h: number, t = 1): THREE.Color => col(h, t * by);
    const [lo, hi] = [y0 + 0.12, y1 - 0.16];
    const n = Math.max(1, Math.round((x1 - x0) / 1.15));
    const each = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = [x0 + i * each + 0.012, x0 + (i + 1) * each - 0.012];
      o.tri([a, lo, z], [b, lo, z], [b, hi, z], c(ENAMEL, 0.86), c(ENAMEL, 0.86), c(ENAMEL, 1.02));
      o.tri([a, lo, z], [b, hi, z], [a, hi, z], c(ENAMEL, 0.86), c(ENAMEL, 1.02), c(ENAMEL, 1.02));
      const m = (a + b) / 2;
      const edge = (t: number): P => {
        const [p, q] = [Math.cos(t), Math.sin(t)];
        const r = Math.min(Math.abs(p) > 1e-6 ? ((b - a) / 2 - 0.03) / Math.abs(p) : 9, q > 1e-6 ? (hi - lo - 0.03) / q : 9);
        return [m + p * r, lo + q * r];
      };
      const N = 9;
      for (let j = 0; j < N; j++) {
        const [t0, t1] = [((j + 0.25) / N) * Math.PI, ((j + 0.75) / N) * Math.PI];
        o.tri([m, lo, z + 0.003], [...edge(t0), z + 0.003], [...edge(t1), z + 0.003], c(BLUE, 0.8), c(BLUE, 1.15), c(BLUE, 1.15));
      }
      // The sun: half a disc of steel, a line round it.
      for (const [r, h, t, d] of [[0.15, ENAMEL, 0.95, 0.005], [0.13, STEEL, 1.2, 0.007]] as const) for (let j = 0; j < 9; j++) {
        const at = (q: number): number[] => [m + Math.cos((q / 9) * Math.PI) * r, lo + Math.sin((q / 9) * Math.PI) * r, z + d];
        o.tri([m, lo, z + d], at(j), at(j + 1), c(h, t * 0.7), c(h, t), c(h, t));
      }
    }
    // Foot, and three bright bands under the top.
    o.quad(x0, y0, x1, lo, z + 0.008, c(0x3a4046, 0.8));
    for (let i = 0; i < 3; i++) {
      const y = hi + 0.01 + i * 0.048;
      o.tri([x0, y, z + 0.01], [x1, y, z + 0.01], [x1, y + 0.034, z + 0.01], c(STEEL, 0.65), c(STEEL, 0.65), c(STEEL, 1.35));
      o.tri([x0, y, z + 0.01], [x1, y + 0.034, z + 0.01], [x0, y + 0.034, z + 0.01], c(STEEL, 0.65), c(STEEL, 1.35), c(STEEL, 1.35));
    }
    o.put(k);
  });
}

/** What is in the hot cabinet, `w` wide about x: fish above, and below pies, sausages in batter and fishcakes. `y0`, `y1`: its shelves; `z0`, `z1`: their middles. */
export function hotFish(k: Kit, shade: Shade, x: number, w: number, y0: number, z0: number, y1: number, z1: number, seed: number): void {
  const n = Math.max(2, Math.floor((w - 0.1) / 0.24));
  for (let i = 0; i < n; i++) for (const d of [-0.06, 0.05]) fish(k, shade, x + (i - (n - 1) / 2) * 0.24 + d * 0.3, y1, z1 + d, seed + i * 2 + (d > 0 ? 1 : 0));
  k.fine(() => {
    const o = new Faces();
    const by = shade(new THREE.Vector3(x, y0, z0), UP);
    const m = Math.floor((w - 0.12) / 0.125);
    for (let i = 0; i < m; i++) {
      const u = x + (i - (m - 1) / 2) * 0.125;
      const what = Math.floor((i / m) * 3);
      for (const [j, d] of [-0.06, 0.055].entries()) {
        const t = 0.9 + 0.25 * hash01(seed + i * 5 + j, 683);
        if (what === 0) pie(o, u, y0, z0 + d, by * t);
        else if (what === 1) {
          // Sausages, two to a place, end on.
          for (const e of [-0.028, 0.028]) for (let q = 0; q < 6; q++) {
            const ring = (h: number, a: number): number[] => {
              const r = [0.004, 0.019, 0.021, 0.02, 0.018, 0.004][h]!;
              return [u + e + Math.cos(a) * r, y0 + 0.02 + Math.sin(a) * r, z0 + d + 0.048 - h * 0.0192];
            };
            for (let h = 1; h < 6; h++) {
              const [a, b] = [(q / 6) * Math.PI * 2, ((q + 1) / 6) * Math.PI * 2];
              if (Math.sin((a + b) / 2) < -0.6) continue;
              const c = col(BATTER, by * t * (0.62 + 0.45 * (Math.sin((a + b) / 2) * 0.5 + 0.5)));
              o.tri(ring(h - 1, a), ring(h - 1, b), ring(h, b), c);
              o.tri(ring(h - 1, a), ring(h, b), ring(h, a), c);
            }
          }
        } else o.turned(u, z0 + d, [[0.044, y0, col(0xb8641c, by * t * 0.7)], [0.05, y0 + 0.012, col(0xd88a30, by * t)], [0.044, y0 + 0.028, col(0xe8a848, by * t)], [0, y0 + 0.031, col(0xc87a28, by * t)]], 9);
      }
    }
    o.put(k);
  });
  k.afar(() => k.box('shop', x, y0, z0, w - 0.14, 0.04, 0.16, 0xb8702a, 0, shade));
}

/** On the top about x: eggs in vinegar, gherkins, and a pile of paper to wrap things in. */
export function jars(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), OUT);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  k.fine(() => {
    const o = new Faces();
    for (const [u, what] of [[-0.1, 0], [0.09, 1]] as const) {
      const [R, H] = [0.075, 0.2];
      const cx = x + u;
      // What they swim in, seen between them.
      o.turned(cx, z, [[R - 0.012, y + 0.005, c(what ? 0x5a7030 : 0xb09a54, 0.7)], [R - 0.012, y + H * 0.86, c(what ? 0x8aa048 : 0xdcc888, 1.05)], [0, y + H * 0.87, c(what ? 0x9ab058 : 0xe8d8a0)]], 12);
      for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
        const a = ((i + (j % 2) / 2) / 6) * Math.PI * 2;
        if (Math.sin(a) < -0.3) continue;
        const [px, py, pz] = [cx + Math.cos(a) * (R - 0.018), y + 0.026 + j * 0.041, z + Math.sin(a) * (R - 0.018)];
        const [rx, ry] = what ? [0.011, 0.024] : [0.02, 0.017];
        const tone = 0.86 + 0.2 * hash01(i * 7 + j, 684 + what);
        o.turned(px, pz, [[rx * 0.55, py - ry * 0.8, c(what ? 0x4a6a28 : 0xe8dcc0, tone * 0.75)], [rx, py, c(what ? 0x6a8a38 : 0xfaf4e4, tone)], [rx * 0.55, py + ry * 0.8, c(what ? 0x86a64c : 0xfffaf0, tone)], [0, py + ry, c(what ? 0x86a64c : 0xfffaf0, tone)]], 6);
      }
      o.turned(cx, z, [[R + 0.004, y + H * 0.95, c(0xd8dce0, 0.7)], [R + 0.006, y + H * 0.97, c(0xf4f4f0)], [R + 0.004, y + H * 1.1, c(0xf4f4f0, 1.05)], [0, y + H * 1.115, c(0xffffff, 1.05)]], 14);
    }
    o.put(k);
    for (const u of [-0.1, 0.09]) k.add('glassware', new THREE.CylinderGeometry(0.078, 0.078, 0.195, 14, 1, true).translate(x + u, y + 0.0975, z), 0xffffff);
  });
  k.afar(() => { for (const [u, h] of [[-0.1, 0xe8dcc0], [0.09, 0x6a8a38]] as const) k.box('shop', x + u, y, z, 0.14, 0.2, 0.14, h, 0, shade); });
}

/** Salt, and vinegar, in the bottle it always comes in. */
export function cruets(k: Kit, shade: Shade, x: number, y: number, z: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  k.fine(() => {
    const o = new Faces();
    o.turned(x - 0.045, z, [[0.027, y, c(0xe8ecec, 0.7)], [0.031, y + 0.02, c(0xf8fafa)], [0.024, y + 0.1, c(0xffffff, 1.05)], [0.026, y + 0.101, c(STEEL, 0.7)], [0.026, y + 0.118, c(STEEL, 1.3)], [0.016, y + 0.136, c(STEEL, 1.1)], [0, y + 0.14, c(STEEL, 1.4)]], 9);
    o.turned(x + 0.04, z, [[0.029, y, c(0x3a1c0c, 0.8)], [0.031, y + 0.02, c(0x6a3414, 1)], [0.03, y + 0.09, c(0x7a4018, 1.1)], [0.012, y + 0.13, c(0x6a3414, 1.2)], [0.011, y + 0.155, c(0x5a2c10)], [0.014, y + 0.156, c(0xb02a22, 0.8)], [0.012, y + 0.18, c(0xd8382c, 1.1)], [0, y + 0.184, c(0xe04a3c)]], 9);
    // Its label, on the side towards us.
    o.quad(x + 0.02, y + 0.03, x + 0.06, y + 0.075, z + 0.0315, c(0xf4eedc));
    o.quad(x + 0.024, y + 0.05, x + 0.056, y + 0.056, z + 0.032, c(0xb02a22));
    o.put(k);
  });
  k.afar(() => { for (const [u, h] of [[-0.045, 0xf4f6f6], [0.04, 0x6a3414]] as const) k.box('shop', x + u, y, z, 0.05, 0.15, 0.05, h, 0, shade); });
}

/** One of each on paper in a tray, and a little wooden fork. */
export function supper(k: Kit, shade: Shade, x: number, y: number, z: number, n: number): void {
  const by = shade(new THREE.Vector3(x, y, z), UP);
  const c = (h: number, t = 1): THREE.Color => col(h, t * by);
  k.fine(() => {
    const o = new Faces();
    const [w, d, h] = [0.13, 0.075, 0.032];
    const at = ([e, f]: P, up: number): number[] => [x + e * (w + up * 0.5), y + up, z + f * (d + up * 0.5)];
    const cs = [[-1, 1], [1, 1], [1, -1], [-1, -1]] as const;
    for (let i = 0; i < 4; i++) {
      const [p, q] = [cs[i]!, cs[(i + 1) % 4]!];
      for (const [a, b, e, g] of [[at(p, 0), at(q, 0), at(q, h), at(p, h)], [at(q, 0.002), at(p, 0.002), at(p, h), at(q, h)]] as const) {
        o.tri(a, b, e, c(0xf6f2e6, 0.72), c(0xf6f2e6, 0.72), c(0xffffff, 1.05));
        o.tri(a, e, g, c(0xf6f2e6, 0.72), c(0xffffff, 1.05), c(0xffffff, 1.05));
      }
    }
    o.tri(at([-1, 1], 0.008), at([1, 1], 0.008), at([1, -1], 0.008), c(CHIP, 0.6));
    o.tri(at([-1, 1], 0.008), at([1, -1], 0.008), at([-1, -1], 0.008), c(CHIP, 0.6));
    for (let i = 0; i < 16; i++) {
      const [a, b] = [hash01(n * 31 + i, 685), hash01(n * 31 + i, 686)];
      const [px, pz, t] = [x - 0.1 + (i % 6) * 0.04, z - 0.045 + Math.floor(i / 6) * 0.042, a * Math.PI];
      const [dx, dz] = [Math.cos(t) * 0.032, Math.sin(t) * 0.032];
      o.stick([px - dx, y + 0.012 + b * 0.012, pz - dz], [px + dx, y + 0.018 + a * 0.016, pz + dz], 0.012, c(CHIP, 0.85 + 0.35 * b));
    }
    o.stick([x + 0.1, y + 0.03, z + 0.06], [x + 0.15, y + 0.07, z + 0.02], 0.009, c(0xd8b078, 1.1));
    o.put(k);
  });
  fish(k, shade, x - 0.005, y + 0.03, z - 0.005, n);
  k.afar(() => k.box('shop', x, y, z, 0.26, 0.04, 0.15, 0xf0e4c0, 0, shade));
}

/** The lit boards over the range: of those a fryer has only the one that sells chips, and between them what goes with them. */
export function boards(k: Kit, own: Eatery, x: number, y: number, z: number, n: number, bw: number): void {
  for (let i = 0; i < n; i++) {
    const u = x + (i - (n - 1) / 2) * bw;
    if (i % 2) {
      k.box('shop', u, y, z, bw - 0.03, 0.56, 0.05, 0x1c1c1e);
      print(k, 'dishes', 2, u, y + 0.28, z + 0.029, bw - 0.08, 0.52);
    } else k.move(u, y + 0.28, z - 0.02, () => poster(k, i / 2, bw - 0.03, 0.56, own));
  }
}
