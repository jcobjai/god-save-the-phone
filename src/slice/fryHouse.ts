import * as THREE from 'three';
import { steps, wash } from './afterDark';
import { Faces, col } from './faces';
import { type Draw, framed } from './framed';
import type { Eatery } from './chippy';
import { tray } from './grillHouse';
import type { Kit } from './kit';
import { picturesAt } from './shell';

/** GFX-MAP, step 670: a chicken shop's walls and what is on them, and its fryers. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
type P = readonly [number, number];
const [RED, CREAM, GOLD, STEEL] = [0xc8382c, 0xf6efdc, 0xe9b94e, 0xc4c8cc];

// --- Posters: what there is to eat, before a sunburst.
const GROUNDS = [[0xf0b83a, 0xe89a28], [0xc8382c, 0xb02a22], [0x2f8a8a, 0x26767a], [0xf2dcae, 0xeac888]] as const;
const rays = (s: Parameters<Draw>[0], n: number, grounds: Eatery['grounds'] = GROUNDS): void => {
  const [a, b] = grounds[n % grounds.length]!;
  s.box(-s.a / 2, -0.5, s.a / 2, 0.5, a);
  s.over();
  // (Each ray ends on the edge it points at.)
  const N = 9;
  const edge = (t: number): P => {
    const [c, d] = [Math.cos(t), Math.sin(t)];
    const r = Math.min(Math.abs(c) > 1e-6 ? s.a / 2 / Math.abs(c) : 9, Math.abs(d) > 1e-6 ? 0.5 / Math.abs(d) : 9);
    return [c * r, d * r];
  };
  for (let i = 0; i < N; i++) s.fan([[0, 0], edge(((i + 0.02) / N) * Math.PI * 2), edge(((i + 0.5) / N) * Math.PI * 2)], b);
  s.over();
  s.oval(0, -0.02, s.a * 0.36, 0.31, 0xfff6dc, 0xf8e0a8, 18);
};
const ITEMS: readonly Draw[] = [
  // A leg.
  (s) => {
    s.over();
    s.bar([-0.02, -0.1], [-0.17, -0.25], 0.05, 0xf4ead4);
    for (const [u, v] of [[-0.19, -0.235], [-0.155, -0.275]] as const) s.oval(u, v, 0.032, 0.032, 0xfaf4e4, 0xd8ccb0, 9);
    s.over();
    s.oval(0.06, 0.05, 0.2, 0.135, 0xd88a34, 0x8a4414, 16, 0.85);
    s.over();
    for (const [u, v, r] of [[0.02, 0.1, 0.02], [0.1, 0.12, 0.024], [0.12, 0.02, 0.018], [0.0, 0.01, 0.02], [0.07, 0.05, 0.016]] as const) s.oval(u, v, r, r * 0.8, 0xf4c878, 0xc87a2c, 7);
  },
  // A box of chips.
  (s) => {
    s.over();
    for (let i = 0; i < 9; i++) s.bar([-0.1 + i * 0.025, -0.04], [-0.15 + i * 0.0375, 0.17 + ((i * 5) % 4) * 0.025], 0.03, i % 2 ? GOLD : 0xf6d478);
    s.over();
    s.fan([[-0.1, -0.26], [0.1, -0.26], [0.145, 0.06], [0, 0.02], [-0.145, 0.06]], RED, 0xa82418);
    s.over();
    for (const u of [-0.075, 0, 0.075]) s.bar([u * 0.75, -0.255], [u * 1.1, 0.01 + Math.abs(u) * 0.25], 0.026, CREAM);
  },
  // A bun with everything in it.
  (s) => {
    s.over();
    s.fan([[-0.2, -0.17], [0.2, -0.17], [0.2, -0.13], [0.21, -0.1], [-0.21, -0.1], [-0.2, -0.13]], 0xd89a4a, 0xa8682a);
    s.fan([[-0.22, -0.1], [0.22, -0.1], [0.23, -0.06], [0.21, -0.03], [-0.21, -0.03], [-0.23, -0.06]], 0x6a3418, 0x4a2010);
    s.fan([[-0.21, 0], [-0.21, -0.03], [-0.12, -0.03], [-0.07, -0.075], [-0.02, -0.03], [0.21, -0.03], [0.21, 0]], 0xf6c02c, 0xe0a020);
    s.over();
    for (let i = 0; i < 7; i++) s.oval(-0.19 + i * 0.063, 0.012, 0.042, 0.022, 0x8ac04a, 0x4a8a2c, 7);
    s.over();
    s.fan(Array.from({ length: 12 }, (_, i): P => [Math.cos((i / 11) * Math.PI) * 0.215, 0.025 + Math.sin((i / 11) * Math.PI) * 0.17]), 0xe8a852, 0xb06a24);
    s.over();
    for (const [u, v] of [[-0.1, 0.11], [-0.03, 0.15], [0.05, 0.14], [0.11, 0.1], [0.01, 0.1], [-0.05, 0.08]] as const) s.oval(u, v, 0.013, 0.008, 0xfdf4d8, 0xf4e0b0, 6, u * 4);
  },
  // Something cold, with a straw.
  (s) => {
    s.over();
    s.bar([0.02, 0.12], [0.075, 0.32], 0.022, 0x2f7ab8);
    s.over();
    s.fan([[-0.085, -0.27], [0.085, -0.27], [0.13, 0.13], [-0.13, 0.13]], CREAM, 0xe0d4bc);
    s.over();
    for (const u of [-0.075, -0.0, 0.075]) s.bar([u * 0.85, -0.27], [u * 1.25, 0.13], 0.03, RED, 0.044);
    s.fan([[-0.145, 0.125], [0.145, 0.125], [0.135, 0.16], [-0.135, 0.16]], 0xffffff, 0xd4d8dc);
    s.over();
    s.oval(0, -0.06, 0.06, 0.06, GOLD, 0xd89a2c, 12);
  },
];
export const POSTERS = ITEMS.length;
export function poster(k: Kit, n: number, w: number, h: number, own?: Eatery): void {
  const items = own?.items ?? ITEMS;
  framed(k, (s, of) => {
    rays(s, n + Math.floor(n / items.length), own?.grounds);
    items[n % items.length]!(s, of);
  }, n * 31 + 3, w, h, own?.tile ?? 0x8a1c16, 1.02);
}

/** The walls over the tiles: the light of the panels on them, and a chequer of two rows along each. */
export function fryHouse(k: Kit, shade: Shade, q: { x0: number; x1: number; depth: number; open: readonly [boolean, boolean]; look?: number }, paint: number, own?: Eatery): void {
  const FROM = 1.16;
  const side = (long: number, tone: number, hung: readonly number[]): void => {
    const o = new Faces();
    const by = (u: number, y: number): number => tone * (0.8 + 0.34 * hung.reduce((m, at) => Math.max(m, Math.exp(-(((u - at) / 0.8) ** 2) - ((3.1 - y) / 1.3) ** 2)), 0)) * (1 - 0.2 * (Math.exp(-u / 0.2) + Math.exp(-(long - u) / 0.2))) * (1 - 0.14 * Math.exp(-(3.09 - y) / 0.1));
    wash(o, steps(0, long, Math.max(4, Math.round(long / 0.4))), [FROM, 1.7, 2.3, 2.8, 3, 3.09], 0.006, (u, y) => col(paint, by(u, y)));
    const S = 0.09;
    const n = Math.round(long / S);
    for (let i = 0; i < n; i++) for (const j of [0, 1]) o.quad((i * long) / n, FROM + j * S, ((i + 1) * long) / n, FROM + (j + 1) * S, 0.0105, col((i + j) % 2 ? (own?.tile ?? RED) : CREAM, tone * 0.96));
    o.put(k);
  };
  const lamps = [0.9, 2.5].filter((z) => z < q.depth);
  k.fine(() => {
    if (!q.open[0]) k.move(q.x0, 0, -0.1, () => side(q.depth - 0.1, 0.86, lamps.map((z) => z - 0.1)), Math.PI / 2);
    if (!q.open[1]) k.move(q.x1, 0, -q.depth, () => side(q.depth - 0.1, 0.92, lamps.map((z) => q.depth - z)), -Math.PI / 2);
    for (const s of [0, 1] as const) if (!q.open[s]) for (const [i, z] of picturesAt(q.depth).entries())
      k.move(s ? q.x1 - 0.012 : q.x0 + 0.012, 1.79, z, () => own?.kind === 'grill' && i % 2 ? tray(k, 0.3) : poster(k, ((q.look ?? 0) >>> 5) + s * 2 + i, 0.64, 0.85, own), s ? -Math.PI / 2 : Math.PI / 2);
    // Behind the boards, over the tiles.
    k.move(0, 0, -q.depth, () => {
      const o = new Faces();
      const by = shade(new THREE.Vector3(q.x0, 2, -q.depth), new THREE.Vector3(0, 0, 1));
      wash(o, steps(q.x0, q.x1, 6), [2.1, 2.6, 2.95, 3.09], 0.006, (u, y) => col(paint, by * (1 + 0.22 * Math.sin(((u - q.x0) / (q.x1 - q.x0)) * Math.PI) - 0.16 * Math.exp(-(3.09 - y) / 0.1))));
      o.put(k);
    });
  });
}

/** `n` of them side by side about x, their backs to the wall at `wall`: vats of oil, baskets hung up to drain, and one hood over all. */
export function fryers(k: Kit, shade: Shade, x: number, wall: number, n: number): void {
  const by = shade(new THREE.Vector3(x, 1, wall + 0.4), new THREE.Vector3(0, 0, 1));
  const c = (hex: number, t = 1): THREE.Color => col(hex, by * t);
  const W = 0.72;
  const half = (n * W) / 2;
  k.fine(() => {
    const o = new Faces();
    const quad = (a: readonly number[], b: readonly number[], d: readonly number[], e: readonly number[], lo: THREE.Color, hi: THREE.Color): void => {
      o.tri(a, b, d, lo, lo, hi);
      o.tri(a, d, e, lo, hi, hi);
    };
    for (let i = 0; i < n; i++) {
      const m = x + (i - (n - 1) / 2) * W;
      const f = wall + 0.66;
      // Its front, a door in it, two dials that glow; the lip, and the oil between.
      o.quad(m - W / 2 + 0.01, 0.02, m + W / 2 - 0.01, 0.96, f, c(STEEL, 0.75));
      o.quad(m - W / 2 + 0.05, 0.12, m + W / 2 - 0.05, 0.7, f + 0.004, c(STEEL, 0.95));
      o.quad(m - 0.12, 0.64, m + 0.12, 0.66, f + 0.02, c(0x2a2e32));
      for (const s of [-0.17, 0.17]) o.quad(m + s - 0.025, 0.8, m + s + 0.025, 0.85, f + 0.006, c(0x1c1e22));
      o.quad(m - 0.03, 0.81, m + 0.03, 0.84, f + 0.006, col(0xff6a2a));
      const [zb, zf] = [wall + 0.1, f];
      quad([m - W / 2 + 0.01, 0.96, zf], [m + W / 2 - 0.01, 0.96, zf], [m + W / 2 - 0.01, 0.97, zf - 0.07], [m - W / 2 + 0.01, 0.97, zf - 0.07], c(STEEL, 1.1), c(STEEL, 1.3));
      for (const s of [-1, 1]) {
        const [a, b] = [m + s * 0.17 - 0.14, m + s * 0.17 + 0.14];
        quad([a, 0.945, zf - 0.08], [b, 0.945, zf - 0.08], [b, 0.945, zb + 0.12], [a, 0.945, zb + 0.12], col(0xc87a1c, 1.05), col(0x6a3808, 1));
        for (let j = 0; j < 5; j++) o.turned(a + 0.04 + ((j * 0.37) % 1) * 0.2, zf - 0.14 - ((j * 0.61) % 1) * 0.26, [[0.016, 0.947, col(0xf0b048)], [0, 0.955, col(0xffe0a0)]], 5);
      }
      // The back, with the rail one hangs the baskets on.
      quad([m - W / 2, 0.95, zb + 0.02], [m + W / 2, 0.95, zb + 0.02], [m + W / 2, 1.5, zb], [m - W / 2, 1.5, zb], c(STEEL, 0.7), c(STEEL, 1.25));
      o.quad(m - W / 2 + 0.03, 1.44, m + W / 2 - 0.03, 1.46, zb + 0.05, c(STEEL, 1.5));
      for (const s of [-1, 1]) {
        // A basket: wires over what is in it, open at the top, its handle out to us.
        const [bx, y0, y1, z0, z1] = [m + s * 0.17, 1.17, 1.32, zb + 0.06, zb + 0.32];
        const w = 0.125;
        const wire = c(0x9aa0a6, 1.25);
        o.quad(bx - w + 0.012, y0 + 0.01, bx + w - 0.012, y1 - 0.035, z1 - 0.008, c([GOLD, 0xb8702a][(i + (s + 1) / 2) % 2]!, 0.8));
        for (let j = 0; j <= 8; j++) o.quad(bx - w + (j * w) / 4 - 0.0025, y0, bx - w + (j * w) / 4 + 0.0025, y1, z1, wire);
        for (const y of [y0, y0 + 0.05, y0 + 0.1, y1 - 0.004]) o.quad(bx - w, y, bx + w, y + 0.005, z1 + 0.001, wire);
        for (const e of [-1, 1]) {
          const X = bx + e * w;
          o.tri([X, y0, z0], [X, y0, z1], [X, y1, z1], c(0x9aa0a6, 0.7));
          o.tri([X, y0, z0], [X, y1, z1], [X, y1, z0], c(0x9aa0a6, 0.7));
        }
        // Chips to the brim.
        for (let j = 0; j < 8; j++) {
          const [u, v] = [bx - w + 0.03 + (j % 4) * 0.062, z1 - 0.05 - Math.floor(j / 4) * 0.09];
          o.stick([u - 0.02, y1 - 0.03, v + 0.02], [u + 0.028 * ((j * 3) % 3 - 1), y1 + 0.012 + (j % 3) * 0.012, v - 0.02], 0.014, c([GOLD, 0xb8702a][(i + (s + 1) / 2) % 2]!, 0.9 + (j % 3) * 0.15));
        }
        o.stick([bx, y1 - 0.01, z1], [bx, y1 + 0.05, z1 + 0.15], 0.012, c(0xb8bcc0, 1.2));
        o.stick([bx, y1 + 0.05, z1 + 0.15], [bx, y1 + 0.075, z1 + 0.24], 0.022, c(0x1c1e22, 1.6));
      }
    }
    // The hood: a sloping front, a lip, filters under it and a lamp among them.
    const [y0, y1, z0, z1] = [1.76, 2.06, wall + 0.62, wall + 0.42];
    quad([x - half - 0.03, y0 + 0.05, z0], [x + half + 0.03, y0 + 0.05, z0], [x + half - 0.05, y1, z1], [x - half + 0.05, y1, z1], c(STEEL, 0.82), c(STEEL, 1.2));
    o.quad(x - half - 0.03, y0, x + half + 0.03, y0 + 0.05, z0 + 0.002, c(STEEL, 1.4));
    for (const s of [-1, 1]) {
      const [a, b] = [x + s * (half + 0.03), x + s * (half - 0.05)];
      o.tri([a, y0, z0], [a, y0, wall + 0.02], [b, y1, wall + 0.02], c(STEEL, 0.6));
      o.tri([a, y0, z0], [b, y1, wall + 0.02], [b, y1, z1], c(STEEL, 0.6));
    }
    const slats = Math.round((half * 2) / 0.09);
    for (let i = 0; i < slats; i++) {
      const [a, b] = [x - half + (i * half * 2) / slats, x - half + ((i + 1) * half * 2) / slats];
      quad([a, y0 + 0.01, z0], [b, y0 + 0.035, z0], [b, y0 + 0.035, wall + 0.05], [a, y0 + 0.01, wall + 0.05], c(STEEL, 0.42), c(STEEL, 0.75));
    }
    o.put(k);
    k.box('bulb', x, y0 - 0.004, wall + 0.34, half * 1.5, 0.012, 0.05, 0xfff0d0);
  });
  k.afar(() => {
    k.box('shop', x, 0, wall + 0.36, half * 2, 0.95, 0.6, STEEL, 0, shade);
    k.box('shop', x, 1.78, wall + 0.32, half * 2, 0.28, 0.6, STEEL, 0, shade);
  });
}
