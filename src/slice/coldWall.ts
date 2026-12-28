import { Faces, col } from './faces';
import type { Kit } from './kit';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 709: the cabinet of a lunch shop, which was white on white: an edge in the shop's green to every shelf, with
 * a ticket under each thing on it, light under the shelves, dark behind them, slots it breathes through; and before the till
 * a rack of crisps. The tickets' figures are strokes, nothing to read.
 */
const [GREEN, TICKET, INK, RED, COOL] = [0x2f5a48, 0xfbf6e6, 0x3a3a36, 0xb8322a, 0x9fb4b2];
/** The shelves: how high each is, and how far apart things stand on it. */
export const SHELVES = [0, 1, 2, 3, 4].map((q) => ({ y: 0.36 + q * 0.38, z: 0.5 - q * 0.05, step: q === 4 ? 0.13 : 0.225 }));

export function coldWall(k: Kit, q: Room): void {
  const [a, b, back] = [q.x0 + 0.2, q.x1 - 0.2, -q.depth];
  const o = new Faces();
  // Behind: bright at the top, where the lamp is, and under each shelf's own; dark at the foot of each.
  let low = 0.3;
  for (const { y } of [...SHELVES.slice(1), { y: 2.27 }]) {
    const [t0, t1] = [col(COOL, 0.5), col(COOL, 1.12)];
    o.tri([a, low, back + 0.074], [b, low, back + 0.074], [b, y, back + 0.074], t0, t0, t1);
    o.tri([a, low, back + 0.074], [b, y, back + 0.074], [a, y, back + 0.074], t0, t1, t1);
    low = y;
  }
  k.twice(true, () => o.put(k));
  k.fine(() => {
    const f = new Faces();
    SHELVES.forEach(({ y, z, step }, row) => {
      const at = back + z + 0.263;
      f.quad(a, y - 0.024, b, y + 0.03, at, col(GREEN));
      f.quad(a, y + 0.03, b, y + 0.036, at, col(GREEN, 2.4));
      // One for every other bottle.
      const every = step < 0.2 ? step * 2 : step;
      for (let x = q.x0 + 0.35, i = 0; x < q.x1 - 0.3; x += every, i++) {
        f.quad(x - 0.036, y - 0.017, x + 0.036, y + 0.023, at + 0.002, col(TICKET));
        f.quad(x - 0.028, y + 0.009, x + 0.008 + ((i * 5 + row) % 3) * 0.008, y + 0.015, at + 0.003, col(INK));
        f.quad(x + 0.004, y - 0.011, x + 0.028, y + 0.002, at + 0.003, col((i * 7 + row * 3) % 9 ? INK : RED));
      }
    });
    // What it breathes through.
    for (let i = 0; i < 4; i++) f.quad(a + 0.1, 0.075 + i * 0.045, b - 0.1, 0.092 + i * 0.045, back + 0.822, col(0x3a4442));
    f.put(k);
  });
  // (The upper shelves light the lower.)
  for (const { y, z } of SHELVES.slice(1)) k.fine(() => k.box('bulb', (a + b) / 2, y - 0.031, back + z + 0.235, b - a - 0.1, 0.01, 0.014, 0xf4fbff));
}

const BAGS = [[0xc8322a, 0xf6d04a], [0x2f6a9a, 0xf4f0e6], [0x3a8a4a, 0xf6e08a], [0xd8902a, 0x7a2418], [0x6a3a7a, 0xf0c8d8]] as const;
/** A rack of bags of crisps on the floor, `w` wide, its back at z: three rows, each bag puffed out and pinched at both ends. */
export function crisps(k: Kit, x: number, z: number, w: number, n: number): void {
  const n0 = Math.max(1, Math.floor(w / 0.17));
  k.fine(() => {
    const o = new Faces();
    for (let row = 0; row < 3; row++) {
      const [y, f] = [0.16 + row * 0.27, z + 0.17 - row * 0.05];
      // A wire tray with a lip.
      o.quad(x - w / 2, y - 0.012, x + w / 2, y + 0.045, f + 0.045, col(0x2a2e30));
      o.tri([x - w / 2, y, f + 0.045], [x + w / 2, y, f + 0.045], [x + w / 2, y, z], col(0x3a3e40));
      o.tri([x - w / 2, y, f + 0.045], [x + w / 2, y, z], [x - w / 2, y, z], col(0x3a3e40));
      for (let i = 0; i < n0; i++) {
        const [bag, mark] = BAGS[(row * 2 + Math.floor(i / 2) + n) % BAGS.length]!;
        const cx = x + (i - (n0 - 1) / 2) * (w / n0);
        const [hw, h, lean] = [0.07, 0.22, 0.05];
        const at = (u: number, v: number, out: number): [number, number, number] => [cx + u * hw, y + 0.004 + v * h, f + out - v * lean];
        // Pinched, puffed, pinched: light where it bulges.
        const rows = [[0, 0.004, 0.75], [0.1, 0.008, 0.95], [0.38, 0.036, 1.12], [0.68, 0.034, 1.25], [0.9, 0.008, 0.85], [1, 0.004, 1.05]] as const;
        for (let j = 1; j < rows.length; j++) {
          const [[v0, d0, t0], [v1, d1, t1]] = [rows[j - 1]!, rows[j]!];
          for (const s of [-1, 1]) {
            const [e, m] = [s < 0 ? 0.72 : 0.9, 1];
            o.tri(at(s, v0, 0.002), at(0, v0, d0), at(0, v1, d1), col(bag, t0 * e), col(bag, t0 * m), col(bag, t1 * m));
            o.tri(at(s, v0, 0.002), at(0, v1, d1), at(s, v1, 0.002), col(bag, t0 * e), col(bag, t1 * m), col(bag, t1 * e));
          }
        }
        // A round on its front, with a crisp or two in it.
        const N = 6;
        for (let j = 0; j < N; j++) {
          const p = (t: number, r: number, up: number): [number, number, number] => at(Math.cos((t / N) * 6.2832) * r, 0.53 + Math.sin((t / N) * 6.2832) * r * 0.32, 0.041 + up);
          o.tri(p(j, 0.55, 0), p(j + 1, 0.55, 0), p(0, 0, 0.001), col(mark));
        }
        o.tri(at(-0.3, 0.47, 0.044), at(0.26, 0.5, 0.044), at(-0.02, 0.62, 0.044), col(0xe0a83c), col(0xf0c860), col(0xf6d880));
      }
    }
    for (const e of [-1, 1]) {
      o.tri([x + (e * w) / 2, 0, z], [x + (e * w) / 2, 0, z + 0.21], [x + (e * w) / 2, 0.95, z], col(0x2a2e30), col(0x2a2e30), col(0x4a5054));
      o.tri([x + (e * w) / 2, 0, z + 0.21], [x + (e * w) / 2, 0.72, z + 0.12], [x + (e * w) / 2, 0.95, z], col(0x2a2e30), col(0x3a4044), col(0x4a5054));
    }
    o.put(k);
  });
  k.afar(() => { for (let row = 0; row < 3; row++) k.box('shop', x, 0.16 + row * 0.27, z + 0.08, w, 0.22, 0.12, BAGS[(row * 2 + n) % BAGS.length]![0]); });
}

/** Napkins, wooden forks and sachets in a caddy, on a counter at y. */
export function caddy(k: Kit, x: number, y: number, z: number): void {
  k.fine(() => {
    const o = new Faces();
    for (const [i, u] of [-0.06, 0.06].entries()) {
      o.turned(x + u, z, [[0.038, y, col(0x8a9094, 0.7)], [0.044, y + 0.1, col(0xc4cacd)], [0.04, y + 0.1, col(0x6a7074)], [0.03, y + 0.06, col(0x2a2e30)]], 8);
      for (let j = 0; j < 6; j++) {
        const t = j * 1.05 + i;
        const [px, pz] = [x + u + Math.cos(t) * 0.02, z + Math.sin(t) * 0.02];
        o.tri([px - 0.006, y + 0.06, pz], [px + 0.006, y + 0.06, pz], [px + Math.cos(t) * 0.022, y + 0.185 + (j % 3) * 0.008, pz + Math.sin(t) * 0.014], col(i ? 0xb98a50 : TICKET), col(i ? 0xb98a50 : TICKET), col(i ? 0xf0cf94 : RED));
      }
    }
    o.put(k);
  });
}
