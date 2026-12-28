import type * as THREE from 'three';
import { type P2, type P3, TileSoup } from './tileSoup';

/**
 * Low-poly body parts, each lofted from a few elliptical rings around its own joint (metres, facing -z).
 * Clothing tiles wrap once round a part: the front is u = 0.5, the back seam u = 0 / 1.
 */
interface Ring {
  y: number;
  rx: number;
  rz: number;
  /** Forward (-) / back (+) offset of the ring. */
  cz?: number;
}

export const BODY = {
  hip: 0.84,
  hipHalf: 0.092,
  thigh: 0.42,
  shin: 0.42,
  /** Above the hip joint. */
  shoulder: 0.5,
  shoulderHalf: 0.208,
  head: 0.585,
  upperArm: 0.27,
  /** Elbow to palm. */
  foreArm: 0.29,
  /** Palm to the fingers closed round something. */
  grip: 0.03,
} as const;

/** Points of one ring, anticlockwise seen from above, starting at the back seam. */
function ring(r: Ring, n: number): P3[] {
  return Array.from({ length: n }, (_, i): P3 => {
    const a = Math.PI - (i / n) * Math.PI * 2;
    return [Math.sin(a) * r.rx, r.y, -Math.cos(a) * r.rz + (r.cz ?? 0)];
  });
}

/** `rings` from top to bottom. Texture v runs vTop -> vBottom with height. */
function loft(s: TileSoup, rings: readonly Ring[], n: number, tile: string, vTop: number, vBottom: number, cap: 'none' | 'top' | 'bottom' | 'both' = 'none', color = 0xffffff): void {
  const y0 = rings[0]!.y;
  const y1 = rings[rings.length - 1]!.y;
  const v = (r: number): number => vTop + ((y0 - rings[r]!.y) / (y0 - y1)) * (vBottom - vTop);
  const pts = rings.map((r) => ring(r, n));
  // Listed bottom-up so the outside faces out.
  const up = [...pts].reverse();
  const last = rings.length - 1;
  s.skin(up, tile, color, (r, i): P2 => [i / n, v(last - r)]);
  const fan = (k: number, top: boolean): void => {
    const p = pts[k]!;
    const c: P3 = [0, rings[k]!.y, rings[k]!.cz ?? 0];
    for (let i = 0; i < n; i++) {
      const a = p[i]!;
      const b = p[(i + 1) % n]!;
      const uv: P2 = [0.5, v(k)];
      if (top) s.tri(a, b, c, uv, uv, uv, tile, color);
      else s.tri(b, a, c, uv, uv, uv, tile, color);
    }
  };
  if (cap === 'top' || cap === 'both') fan(0, true);
  if (cap === 'bottom' || cap === 'both') fan(last, false);
}

const make = (f: (s: TileSoup) => void): THREE.BufferGeometry => {
  const s = new TileSoup();
  s.frame(0, 0, 0);
  f(s);
  return s.geometry();
};

const NECK: readonly Ring[] = [
  { y: 0.64, rx: 0.055, rz: 0.058 },
  { y: 0.565, rx: 0.062, rz: 0.065 },
];
const SHOULDERS: readonly Ring[] = [
  { y: 0.55, rx: 0.1, rz: 0.085 },
  { y: 0.525, rx: 0.165, rz: 0.105 },
  { y: 0.475, rx: 0.212, rz: 0.125 },
  { y: 0.41, rx: 0.214, rz: 0.135, cz: -0.006 },
];

export const TORSOS = {
  jacket: (n: number, tile: string) =>
    make((s) => loft(s, [...NECK, ...SHOULDERS, { y: 0.32, rx: 0.202, rz: 0.136, cz: -0.006 }, { y: 0.22, rx: 0.186, rz: 0.126 }, { y: 0.12, rx: 0.177, rz: 0.12 }, { y: 0.02, rx: 0.184, rz: 0.126 }, { y: -0.06, rx: 0.19, rz: 0.132 }, { y: -0.1, rx: 0.16, rz: 0.11 }], n, tile, 1, 0, 'bottom')),
  puffer: (n: number, tile: string) =>
    make((s) => loft(s, [...NECK, { y: 0.55, rx: 0.15, rz: 0.12 }, { y: 0.46, rx: 0.25, rz: 0.17 }, { y: 0.3, rx: 0.255, rz: 0.185 }, { y: 0.1, rx: 0.235, rz: 0.17 }, { y: -0.04, rx: 0.2, rz: 0.15 }, { y: -0.08, rx: 0.16, rz: 0.11 }], n, tile, 1, 0, 'bottom')),
  coat: (n: number, tile: string) =>
    make((s) => loft(s, [...NECK, ...SHOULDERS, { y: 0.33, rx: 0.205, rz: 0.14 }, { y: 0.12, rx: 0.172, rz: 0.122 }, { y: -0.08, rx: 0.2, rz: 0.155 }, { y: -0.42, rx: 0.235, rz: 0.2 }], n, tile, 1, 0)),
  /** Ankle-length: thobes and long dresses. */
  robe: (n: number, tile: string) =>
    make((s) => loft(s, [...NECK, ...SHOULDERS, { y: 0.3, rx: 0.2, rz: 0.14 }, { y: 0.1, rx: 0.2, rz: 0.15 }, { y: -0.02, rx: 0.225, rz: 0.185 }, { y: -0.25, rx: 0.23, rz: 0.2 }, { y: -0.68, rx: 0.24, rz: 0.22 }], n, tile, 1, 0)),
  dress: (n: number, tile: string) =>
    make((s) => loft(s, [...NECK, { y: 0.53, rx: 0.115, rz: 0.09 }, { y: 0.475, rx: 0.19, rz: 0.11 }, { y: 0.34, rx: 0.175, rz: 0.13 }, { y: 0.16, rx: 0.13, rz: 0.1 }, { y: -0.02, rx: 0.212, rz: 0.178 }, { y: -0.34, rx: 0.285, rz: 0.25 }], n, tile, 1, 0)),
} as const;
export type TorsoKind = keyof typeof TORSOS;

/** Origin at the base of the skull. */
export const headGeometry = (n: number, tile: string): THREE.BufferGeometry =>
  make((s) => {
    loft(
      s,
      [
        { y: 0.245, rx: 0.05, rz: 0.06, cz: 0.005 },
        { y: 0.215, rx: 0.085, rz: 0.098, cz: 0.005 },
        { y: 0.18, rx: 0.096, rz: 0.11, cz: 0.003 },
        { y: 0.14, rx: 0.098, rz: 0.112 },
        { y: 0.105, rx: 0.096, rz: 0.11 },
        { y: 0.07, rx: 0.092, rz: 0.108, cz: -0.004 },
        { y: 0.02, rx: 0.068, rz: 0.088, cz: -0.012 },
        { y: -0.005, rx: 0.04, rz: 0.05, cz: -0.012 },
      ],
      n,
      tile,
      1,
      0,
      'both',
    );
    // Nose.
    const uv: P2 = [0.5, 0.5];
    s.tri([-0.018, 0.075, -0.105], [0.018, 0.075, -0.105], [0, 0.085, -0.138], uv, uv, uv, tile, 0xffffff);
    s.tri([0.018, 0.075, -0.105], [0, 0.135, -0.108], [0, 0.085, -0.138], uv, uv, uv, tile, 0xffffff);
    s.tri([0, 0.135, -0.108], [-0.018, 0.075, -0.105], [0, 0.085, -0.138], uv, uv, uv, tile, 0xffffff);
  });

/** Skull-cap shared by the short styles: covers the top, sits high in front and low at the back. */
function skull(s: TileSoup, n: number, tile: string, low: number, puff = 0): void {
  const at = (y: number, r: number, drop: number): P3[] =>
    Array.from({ length: n }, (_, i): P3 => {
      const a = Math.PI - (i / n) * Math.PI * 2;
      const back = (1 - Math.cos(a)) / 2;
      return [Math.sin(a) * (r + puff), y - drop * back, -Math.cos(a) * (r + puff) * 1.14 + 0.008];
    });
  const rings = [at(low, 0.106, 0.12), at(0.2, 0.1, 0.02), at(0.255, 0.066, 0), at(0.272, 0.01, 0)];
  s.skin(rings, tile, 0xffffff, (r, i): P2 => [i / n, 0.1 + r * 0.28]);
}

export const HAIRS = {
  short: (n: number, tile: string) => make((s) => skull(s, n, tile, 0.165)),
  bob: (n: number, tile: string) =>
    make((s) => {
      skull(s, n, tile, 0.17, 0.012);
      // Curtain from temple to temple round the back.
      const arc = (y: number, r: number): P3[] =>
        Array.from({ length: 7 }, (_, i): P3 => {
          const a = Math.PI * 0.42 + (i / 6) * Math.PI * 1.16;
          return [Math.sin(a) * r, y, -Math.cos(a) * r * 1.12 + 0.01];
        }).reverse();
      s.skin([arc(-0.02, 0.126), arc(0.14, 0.12)], tile, 0xffffff, (r, i): P2 => [i / 6, r * 0.5], false);
    }),
  long: (n: number, tile: string) =>
    make((s) => {
      skull(s, n, tile, 0.17, 0.01);
      const arc = (y: number, r: number, push: number): P3[] =>
        Array.from({ length: 6 }, (_, i): P3 => {
          const a = Math.PI * 0.5 + (i / 5) * Math.PI;
          return [Math.sin(a) * r, y, -Math.cos(a) * r * 0.9 + 0.03 + push];
        }).reverse();
      s.skin([arc(-0.2, 0.1, 0.035), arc(-0.05, 0.125, 0.02), arc(0.15, 0.118, 0)], tile, 0xffffff, (r, i): P2 => [i / 5, r * 0.4], false);
    }),
  bun: (n: number, tile: string) =>
    make((s) => {
      skull(s, n, tile, 0.16);
      s.frame(0, 0.235, 0.1);
      loft(s, [{ y: 0.06, rx: 0.02, rz: 0.02 }, { y: 0.03, rx: 0.052, rz: 0.052 }, { y: -0.03, rx: 0.05, rz: 0.05 }, { y: -0.06, rx: 0.02, rz: 0.02 }], 6, tile, 1, 0, 'both');
      s.frame(0, 0, 0);
    }),
  beanie: (n: number, tile: string) =>
    make((s) => loft(s, [{ y: 0.31, rx: 0.02, rz: 0.02, cz: 0.02 }, { y: 0.285, rx: 0.07, rz: 0.08, cz: 0.015 }, { y: 0.2, rx: 0.11, rz: 0.124, cz: 0.006 }, { y: 0.135, rx: 0.114, rz: 0.13, cz: 0.004 }], n, tile, 1, 0, 'top')),
  cap: (n: number, tile: string) =>
    make((s) => {
      loft(s, [{ y: 0.275, rx: 0.02, rz: 0.02 }, { y: 0.25, rx: 0.075, rz: 0.085 }, { y: 0.17, rx: 0.108, rz: 0.122 }], n, tile, 1, 0.3, 'top');
      s.quad([-0.085, 0.172, -0.105], [0.085, 0.172, -0.105], [0.06, 0.155, -0.215], [-0.06, 0.155, -0.215], tile, 0xb0b0b0, [0.1, 0.02, 0.2, 0.1]);
      s.quad([-0.06, 0.155, -0.215], [0.06, 0.155, -0.215], [0.085, 0.172, -0.105], [-0.085, 0.172, -0.105], tile, 0xffffff, [0.1, 0.02, 0.2, 0.1]);
    }),
  sunhat: (n: number, tile: string) =>
    make((s) => loft(s, [{ y: 0.29, rx: 0.05, rz: 0.06 }, { y: 0.28, rx: 0.095, rz: 0.11 }, { y: 0.185, rx: 0.11, rz: 0.125 }, { y: 0.165, rx: 0.225, rz: 0.24 }, { y: 0.155, rx: 0.22, rz: 0.235 }, { y: 0.17, rx: 0.1, rz: 0.11 }], n, tile, 1, 0.1, 'top')),
  /** A scarf over the head and round the neck and shoulders, open at the face. */
  hijab: (n: number, tile: string) =>
    make((s) => {
      const m = n + 3;
      const arc = (y: number, r: number, zr: number, cz: number, open: number): P3[] =>
        Array.from({ length: m }, (_, i): P3 => {
          const a = open + (i / (m - 1)) * (Math.PI * 2 - open * 2);
          return [Math.sin(a) * r, y, -Math.cos(a) * zr + cz];
        }).reverse();
      const rings = [arc(-0.13, 0.2, 0.15, 0.0, 0), arc(-0.06, 0.15, 0.135, -0.004, 0), arc(-0.005, 0.104, 0.122, 0, 0.12), arc(0.06, 0.11, 0.126, 0.004, 0.72), arc(0.14, 0.112, 0.128, 0.006, 0.78), arc(0.205, 0.106, 0.122, 0.006, 0.5), arc(0.26, 0.068, 0.085, 0.01, 0), arc(0.278, 0.01, 0.012, 0.015, 0)];
      s.skin(rings, tile, 0xffffff, (r, i): P2 => [i / (m - 1), r / 7], false);
    }),
  flatcap: (n: number, tile: string) =>
    make((s) => {
      loft(s, [{ y: 0.268, rx: 0.03, rz: 0.04, cz: -0.02 }, { y: 0.25, rx: 0.105, rz: 0.13, cz: -0.022 }, { y: 0.205, rx: 0.12, rz: 0.15, cz: -0.02 }, { y: 0.18, rx: 0.106, rz: 0.12 }], n, tile, 1, 0.2, 'top');
      s.quad([-0.08, 0.19, -0.13], [0.08, 0.19, -0.13], [0.06, 0.172, -0.2], [-0.06, 0.172, -0.2], tile, 0x9a9a9a, [0.1, 0.02, 0.3, 0.1]);
      s.quad([-0.06, 0.172, -0.2], [0.06, 0.172, -0.2], [0.08, 0.19, -0.13], [-0.08, 0.19, -0.13], tile, 0xffffff, [0.1, 0.02, 0.3, 0.1]);
    }),
  kufi: (n: number, tile: string) => make((s) => loft(s, [{ y: 0.272, rx: 0.03, rz: 0.035 }, { y: 0.262, rx: 0.092, rz: 0.106 }, { y: 0.178, rx: 0.107, rz: 0.122 }], n, tile, 1, 0.3, 'top')),
  afro: (n: number, tile: string) =>
    make((s) => loft(s, [{ y: 0.36, rx: 0.04, rz: 0.04, cz: 0.02 }, { y: 0.335, rx: 0.12, rz: 0.12, cz: 0.02 }, { y: 0.26, rx: 0.17, rz: 0.165, cz: 0.026 }, { y: 0.19, rx: 0.165, rz: 0.15, cz: 0.034 }, { y: 0.1, rx: 0.125, rz: 0.1, cz: 0.05 }, { y: 0.06, rx: 0.07, rz: 0.06, cz: 0.06 }], n, tile, 1, 0, 'both')),
  hardhat: (n: number, tile: string) =>
    make((s) => loft(s, [{ y: 0.31, rx: 0.03, rz: 0.04 }, { y: 0.295, rx: 0.085, rz: 0.1 }, { y: 0.22, rx: 0.122, rz: 0.138 }, { y: 0.17, rx: 0.126, rz: 0.142 }, { y: 0.165, rx: 0.145, rz: 0.185, cz: -0.02 }], n, tile, 1, 0, 'top')),
  cyclehelmet: (n: number, tile: string) =>
    make((s) => loft(s, [{ y: 0.315, rx: 0.02, rz: 0.06, cz: 0.02 }, { y: 0.295, rx: 0.08, rz: 0.12, cz: 0.02 }, { y: 0.23, rx: 0.122, rz: 0.165, cz: 0.02 }, { y: 0.18, rx: 0.118, rz: 0.16, cz: 0.015 }], n, tile, 1, 0.4, 'both')),
  helmet: (n: number, tile: string) =>
    make((s) => loft(s, [{ y: 0.3, rx: 0.04, rz: 0.05, cz: 0.01 }, { y: 0.27, rx: 0.1, rz: 0.115, cz: 0.008 }, { y: 0.16, rx: 0.135, rz: 0.15, cz: 0.004 }, { y: 0.05, rx: 0.13, rz: 0.145 }, { y: -0.01, rx: 0.1, rz: 0.12 }], n, tile, 1, 0, 'both')),
} as const;
export type HairKind = keyof typeof HAIRS;

/** Hood up: an open-fronted shell with a rim, plus the cowl on the shoulders. */
export const hoodGeometry = (tile: string): THREE.BufferGeometry =>
  make((s) => {
    const m = 11;
    const arc = (y: number, r: number, zr: number, cz: number, open: number): P3[] =>
      Array.from({ length: m }, (_, i): P3 => {
        const a = open + (i / (m - 1)) * (Math.PI * 2 - open * 2);
        return [Math.sin(a) * r, y, -Math.cos(a) * zr + cz];
      }).reverse();
    const rings = [
      arc(-0.1, 0.17, 0.15, 0.015, 0.35),
      arc(-0.02, 0.128, 0.135, 0.015, 0.55),
      arc(0.1, 0.132, 0.15, 0.012, 0.75),
      arc(0.2, 0.122, 0.145, 0.014, 0.7),
      arc(0.275, 0.085, 0.11, 0.02, 0.5),
      arc(0.31, 0.02, 0.03, 0.05, 0.2),
    ];
    s.skin(rings, tile, 0xffffff, (r, i): P2 => [i / (m - 1), r / 5], false);
    // Inside of the hood, dark, so the face sits in shadow.
    s.skin([...rings.slice(1, 5)].map((r) => [...r].reverse().map((p): P3 => [p[0] * 0.96, p[1], p[2] * 0.96])), tile, 0x2a2230, (r, i): P2 => [i / (m - 1), r / 5], false);
    // Peak over the brow.
    const brow = rings[4]!;
    s.tri(brow[0]!, rings[5]![5]!, brow[m - 1]!, [0.4, 0.9], [0.5, 1], [0.6, 0.9], tile, 0xffffff);
    s.tri(brow[m - 1]!, rings[5]![5]!, brow[0]!, [0.4, 0.9], [0.5, 1], [0.6, 0.9], tile, 0x8a8a8a);
  });

/** Origin at the hip joint, hanging down. */
export const thighGeometry = (n: number, tile: string): THREE.BufferGeometry =>
  make((s) => loft(s, [{ y: 0.05, rx: 0.086, rz: 0.098 }, { y: -0.06, rx: 0.09, rz: 0.1, cz: 0.004 }, { y: -0.18, rx: 0.082, rz: 0.09, cz: -0.004 }, { y: -0.32, rx: 0.068, rz: 0.075, cz: -0.004 }, { y: -0.42, rx: 0.06, rz: 0.066 }], n, tile, 1, 0.5, 'top'));
/** Origin at the knee; includes the shoe. */
export const shinGeometry = (n: number, tile: string): THREE.BufferGeometry =>
  make((s) => {
    loft(s, [{ y: 0.03, rx: 0.06, rz: 0.066 }, { y: -0.06, rx: 0.061, rz: 0.068, cz: 0.006 }, { y: -0.14, rx: 0.062, rz: 0.071, cz: 0.014 }, { y: -0.25, rx: 0.052, rz: 0.058, cz: 0.006 }, { y: -0.36, rx: 0.046, rz: 0.052 }], n, tile, 0.5, 0.14, 'top');
    const shoe = (y: number, w: number, toe: number, heel: number): P3[] => [
      [-w * 0.8, y, heel], [-w, y, -0.02], [-w * 0.7, y, toe], [w * 0.7, y, toe], [w, y, -0.02], [w * 0.8, y, heel],
    ];
    // Listed clockwise from above, so reverse each ring.
    const rings = [shoe(-0.42, 0.052, -0.17, 0.07), shoe(-0.385, 0.052, -0.165, 0.07), shoe(-0.335, 0.045, -0.075, 0.055)].map((r) => r.reverse());
    s.skin(rings, tile, 0xffffff, (r, i): P2 => [0.3 + i * 0.07, [0.005, 0.03, 0.11][r]!]);
    const top = rings[2]!;
    s.tri(top[0]!, top[1]!, top[2]!, [0.5, 0.1], [0.5, 0.1], [0.5, 0.1], tile, 0xffffff);
    s.tri(top[0]!, top[2]!, top[3]!, [0.5, 0.1], [0.5, 0.1], [0.5, 0.1], tile, 0xffffff);
    s.tri(top[0]!, top[3]!, top[5]!, [0.5, 0.1], [0.5, 0.1], [0.5, 0.1], tile, 0xffffff);
    s.tri(top[3]!, top[4]!, top[5]!, [0.5, 0.1], [0.5, 0.1], [0.5, 0.1], tile, 0xffffff);
  });
/** Origin at the shoulder, hanging down. */
export const upperArmGeometry = (n: number, tile: string): THREE.BufferGeometry =>
  make((s) => loft(s, [{ y: 0.03, rx: 0.028, rz: 0.04 }, { y: 0.0, rx: 0.058, rz: 0.064 }, { y: -0.12, rx: 0.053, rz: 0.057 }, { y: -0.27, rx: 0.045, rz: 0.048 }], n, tile, 1, 0.5, 'top'));
/** Origin at the elbow; includes the hand. */
export const foreArmGeometry = (n: number, tile: string): THREE.BufferGeometry =>
  make((s) => {
    loft(s, [{ y: 0.025, rx: 0.045, rz: 0.048 }, { y: -0.1, rx: 0.044, rz: 0.046 }, { y: -0.23, rx: 0.034, rz: 0.036 }], n, tile, 0.5, 0.17, 'top');
    loft(s, [{ y: -0.23, rx: 0.026, rz: 0.03 }, { y: -0.28, rx: 0.025, rz: 0.042 }, { y: -0.34, rx: 0.018, rz: 0.03 }], Math.max(5, n - 1), tile, 0.13, 0.01, 'bottom');
  });
/** Backpack, in torso space. */
export const packGeometry = (tile: string): THREE.BufferGeometry =>
  make((s) => {
    s.frame(0, 0, 0.2);
    loft(s, [{ y: 0.5, rx: 0.1, rz: 0.05 }, { y: 0.46, rx: 0.14, rz: 0.085 }, { y: 0.12, rx: 0.155, rz: 0.1 }, { y: 0.06, rx: 0.13, rz: 0.08 }], 6, tile, 1, 0, 'both');
  });
/** Cross-body bag on the rider's hip, with its strap, in torso space. */
export const bagGeometry = (tile: string): THREE.BufferGeometry =>
  make((s) => {
    s.frame(0.17, 0.02, 0.13, 0.5);
    loft(s, [{ y: 0.16, rx: 0.13, rz: 0.04 }, { y: 0.14, rx: 0.15, rz: 0.06 }, { y: -0.1, rx: 0.155, rz: 0.07 }, { y: -0.14, rx: 0.13, rz: 0.05 }], 8, tile, 1, 0, 'both', 0x3a3f36);
    s.frame(0, 0, 0);
    const strap = (z: number): P3[] => [[-0.17, 0.5, z * 0.75], [-0.05, 0.36, z * 1.06], [0.07, 0.22, z * 1.04], [0.19, 0.08, z * 0.9]];
    for (const z of [0.135, -0.14]) {
      const p = strap(z);
      for (let i = 0; i + 1 < p.length; i++) {
        const a = p[i]!;
        const b = p[i + 1]!;
        s.quad([a[0] - 0.02, a[1] - 0.02, a[2]], [b[0] - 0.02, b[1] - 0.02, b[2]], [b[0] + 0.02, b[1] + 0.02, b[2]], [a[0] + 0.02, a[1] + 0.02, a[2]], tile, 0x23261f, [0, 0, 0.1, 0.1]);
      }
    }
  });
