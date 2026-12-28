import { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 493: cut flowers by the bunch, sixteen kinds painted on one sheet with nothing round them (`paintBunches`), as they stand
 * in a pail: their stalks meet at the middle of the cell's foot. Inside a shop in `bunches`, out of doors in `bunchesOut`.
 */
export const BUNCH = { w: 1024, h: 1600, cell: [256, 320] } as const;
const ACROSS = BUNCH.w / BUNCH.cell[0];
export const BUNCHES = 16;
/** Step 496: the last row: what hangs from the middle of the cell, `RIM` px down it: two creepers, a fern, and a dried bunch tied by its stalks. */
export const HANGING = 4;
const RIM = 48;

/** Where the `i`th is on the sheet. (A little in from its edges, so that no neighbour shows from afar.) */
function place(i: number): [u0: number, u1: number, v0: number, v1: number] {
  const [cw, ch] = BUNCH.cell;
  const [px, py] = [(i % ACROSS) * cw, Math.floor(i / ACROSS) * ch];
  return [(px + 4) / BUNCH.w, (px + cw - 4) / BUNCH.w, 1 - (py + ch - 4) / BUNCH.h, 1 - (py + 4) / BUNCH.h];
}

/** One bunch with its foot at (x, y, z), `tall` m, seen from +z: three layers of it, turned a little, the front one lower. */
export function bunch(k: Kit, kind: number, x: number, y: number, z: number, tall: number, mat = 'bunches', tone = 1): void {
  const [cw, ch] = BUNCH.cell;
  const [u0, u1, v0, v1] = place(((kind % BUNCHES) + BUNCHES) % BUNCHES);
  const at = (n: number): number => hash01(Math.round(x * 50) + n * 7, Math.round(y * 50 + z * 90) + 493);
  for (const [n, [turn, size, fore, dark]] of ([[0.5, 1, -0.03, 0.66], [-0.45, 0.96, 0, 0.84], [0.05, 0.84, 0.035, 1]] as const).entries()) {
    const h = tall * size * (0.96 + 0.08 * at(n));
    const half = (h * cw) / ch / 2;
    const yaw = turn + (at(n + 5) - 0.5) * 0.3;
    const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
    const g = Math.round(Math.min(1, tone * dark) * 255);
    // The top leans out to who looks.
    const p = (a: number, up: number, out: number) => [x + a * half * c, y + up, z + fore + out - a * half * s] as const;
    const flip = at(n + 9) < 0.5;
    const [l, r] = flip ? [u1, u0] : [u0, u1];
    k.poly(mat, [p(-1, 0, 0), p(1, 0, 0), p(1, h, 0.04), p(-1, h, 0.04)], (g << 16) | (g << 8) | g, [[l, v0], [r, v0], [r, v1], [l, v1]]);
  }
}

/** Step 496: what hangs from (x, y, z), the rim of a pot or a knot, and is `tall` m with the tuft over it: three sheets through it, seen from any side. */
export function hanging(k: Kit, kind: number, x: number, y: number, z: number, tall: number, mat = 'bunches', tone = 1): void {
  const [cw, ch] = BUNCH.cell;
  const [u0, u1, v0, v1] = place(BUNCHES + (((kind % HANGING) + HANGING) % HANGING));
  const at = (n: number): number => hash01(Math.round(x * 50) + n * 7, Math.round(y * 50 + z * 90) + 496);
  const top = y + (tall * RIM) / ch;
  const half = (tall * cw) / ch / 2;
  const first = at(0) * 0.8;
  for (let i = 0; i < 3; i++) {
    const yaw = first + (i * Math.PI) / 3;
    const [c, s] = [Math.cos(yaw) * half, Math.sin(yaw) * half];
    const g = Math.round(Math.min(1, tone * [0.8, 1, 0.9][i]!) * 255);
    const [l, r] = at(i + 3) < 0.5 ? [u1, u0] : [u0, u1];
    k.poly(mat, [[x - c, top - tall, z + s], [x + c, top - tall, z - s], [x + c, top, z - s], [x - c, top, z + s]], (g << 16) | (g << 8) | g, [[l, v0], [r, v0], [r, v1], [l, v1]]);
  }
}

/** Each kind's colour, for what stands far off. */
export const BUNCH_TONE = [0xd8283c, 0xf0bd2c, 0xe888a8, 0xc2203a, 0xf3b3a8, 0xf3ead8, 0xf2b01e, 0xf6f3ea, 0xe8567a, 0x8a6cc4, 0x4f6cd0, 0x7d9be0, 0xee8fb4, 0xf7ece6, 0x8fae9c, 0xe8742c] as const;
/** Which kind the `i`th pail on a florist's stand holds. */
export const standKind = (i: number): number => (i * 5 + 3) % BUNCHES;

type G = CanvasRenderingContext2D;
/** '#rrggbb' lighter (over 1) or darker. */
const mix = (c: string, by: number): string => {
  const n = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  return `rgb(${n.map((v) => Math.round(by > 1 ? v + (255 - v) * (by - 1) : v * by)).join(',')})`;
};
/** A petal or a leaf from (x, y), `long` the way `a` points (0 = right, clockwise), widest beyond its middle, dark at the foot. */
function petal(g: G, x: number, y: number, a: number, long: number, wide: number, c: string, from = 0.55, to = 1.15, point = 0.5): void {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  const f = g.createLinearGradient(0, 0, long, 0);
  f.addColorStop(0, mix(c, from));
  f.addColorStop(0.55, c);
  f.addColorStop(1, mix(c, to));
  g.fillStyle = f;
  g.beginPath();
  g.moveTo(0, 0);
  g.bezierCurveTo(long * 0.25, -wide * 0.55, long * (0.55 + point * 0.4), -wide * 0.75, long, 0);
  g.bezierCurveTo(long * (0.55 + point * 0.4), wide * 0.75, long * 0.25, wide * 0.55, 0, 0);
  g.fill();
  g.strokeStyle = mix(c, 0.62);
  g.lineWidth = 0.7;
  g.stroke();
  g.restore();
}
function ball(g: G, x: number, y: number, r: number, c: string, lit = 1.35, dark = 0.55): void {
  const f = g.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  f.addColorStop(0, mix(c, lit));
  f.addColorStop(0.6, c);
  f.addColorStop(1, mix(c, dark));
  g.fillStyle = f;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
}

type Head = (g: G, x: number, y: number, r: number, a: number, rng: Rng) => void;
const tulip = (c: string): Head => (g, x, y, r, a) => {
  g.save();
  g.translate(x, y + r);
  g.rotate(a);
  petal(g, -r * 0.1, 0, -Math.PI / 2 - 0.28, r * 1.9, r * 1.1, mixHex(c, 0.75), 0.6, 1.05, 0.2);
  petal(g, r * 0.1, 0, -Math.PI / 2 + 0.28, r * 1.9, r * 1.1, mixHex(c, 0.82), 0.6, 1.05, 0.2);
  petal(g, 0, 0, -Math.PI / 2, r * 1.85, r * 1.45, c, 0.7, 1.3, 0.3);
  g.restore();
};
/** Petals round and round, the outer ones first: a rose, a peony, a carnation. */
const full = (c: string, rings: number, frill: number): Head => (g, x, y, r, a) => {
  ball(g, x, y, r * 0.8, mixHex(c, 0.7));
  for (let q = 0; q < rings; q++) {
    const out = r * (1 - q / rings);
    const n = Math.max(3, Math.round((rings - q) * frill));
    for (let i = 0; i < n; i++) {
      const t = a + (i / n) * Math.PI * 2 + q * 1.1;
      petal(g, x + Math.cos(t) * out * 0.12, y + Math.sin(t) * out * 0.12, t, out * 0.95, (out * 5) / n + r * 0.1, mixHex(c, 0.86 + 0.14 * ((i + q) % 3) * 0.5 + (Math.sin(t) < 0 ? 0.06 : -0.06)), 0.5, 1.28, 0.9);
    }
  }
  ball(g, x, y, r * 0.12, mixHex(c, 0.6));
};
/** One flat ring of petals, or two, about an eye. */
const star = (c: string, eye: string, n: number, eyeR: number, wide: number): Head => (g, x, y, r, a, rng) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.scale(1, 0.72 + rng.next() * 0.26);
  for (const [k, s] of [[0, 1], [0.5, 0.88]] as const) for (let i = 0; i < n; i++) petal(g, 0, 0, ((i + k) / n) * Math.PI * 2, r * s * (0.94 + rng.next() * 0.1), r * wide, k ? c : mixHex(c, 0.84), 0.6, 1.18, 0.4);
  ball(g, 0, 0, r * eyeR, eye, 1.3, 0.5);
  for (let i = 0; i < 26; i++) {
    const [t, d] = [rng.next() * 7, Math.sqrt(rng.next()) * r * eyeR * 0.9];
    g.fillStyle = mix(eye, i % 2 ? 1.35 : 0.55);
    g.fillRect(Math.cos(t) * d, Math.sin(t) * d, 1.6, 1.6);
  }
  g.restore();
};
/** Small flowers up a stalk. */
const spire = (c: string, small: number): Head => (g, x, y, r, a, rng) => {
  g.save();
  g.translate(x, y + r);
  g.rotate(a);
  const tall = r * 4.2;
  for (let up = 0; up < 1; up += small / tall * 0.75) {
    const w = r * 0.62 * (1 - up * 0.75);
    for (const s of [-1, 1, 0]) ball(g, s * w * (0.6 + rng.next() * 0.4), -up * tall + (rng.next() - 0.5) * small, small * (1.05 - up * 0.55), mixHex(c, 0.72 + rng.next() * 0.34), 1.4, 0.6);
  }
  g.restore();
};
/** A great head of little four-petalled ones. */
const cloud = (c: string, d: string): Head => (g, x, y, r, _a, rng) => {
  ball(g, x, y, r, mixHex(c, 0.6));
  for (let i = 0; i < 46; i++) {
    const [t, q] = [i * 2.4, Math.sqrt((i + 0.5) / 46) * r];
    const [px, py] = [x + Math.cos(t) * q, y + Math.sin(t) * q * 0.9];
    const tone = 1.08 - 0.42 * ((py - y) / r * 0.5 + 0.5) + rng.next() * 0.08;
    for (let k = 0; k < 4; k++) petal(g, px, py, t + k * 1.571, r * 0.2, r * 0.17, mixHex(rng.next() < 0.3 ? d : c, tone), 0.75, 1.2, 0.9);
    g.fillStyle = mix(c, 1.6);
    g.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
  }
};
/** Six long petals turned back, with anthers. */
const lily = (c: string, vein: string): Head => (g, x, y, r, a) => {
  for (let i = 0; i < 6; i++) {
    const t = a + (i / 6) * Math.PI * 2;
    petal(g, x, y, t, r * (i % 2 ? 1.12 : 1), r * 0.5, i % 2 ? c : mixHex(c, 0.88), 0.72, 1.1, 0.25);
    g.strokeStyle = vein;
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(t) * r * 0.7, y + Math.sin(t) * r * 0.7);
    g.stroke();
  }
  for (let i = 0; i < 5; i++) {
    const t = a + i * 1.26 + 0.4;
    ball(g, x + Math.cos(t) * r * 0.36, y + Math.sin(t) * r * 0.36, 2.6, '#8a3f12');
  }
};
/** Round grey leaves in pairs, no flower. */
const gum: Head = (g, x, y, r, a, rng) => {
  g.save();
  g.translate(x, y + r);
  g.rotate(a);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) petal(g, 0, -i * r * 0.5, s > 0 ? -0.35 : Math.PI + 0.35, r * (0.95 - i * 0.065), r * (0.85 - i * 0.05), mixHex('#8fae9c', 0.72 + rng.next() * 0.34), 0.7, 1.15, 0.9);
  g.restore();
};
/** As `mix`, kept as '#rrggbb' to be mixed again. */
function mixHex(c: string, by: number): string {
  return `#${[1, 3, 5].map((i) => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * by))).toString(16).padStart(2, '0')).join('')}`;
}

/** Each kind: its heads, how many, how big (px), the colour of its leaves, how long and wide those are. */
const KINDS: readonly (readonly [Head, number, number, string, number, number])[] = [
  [tulip('#d8283c'), 13, 15, '#5f8f4a', 150, 26],
  [tulip('#f0bd2c'), 13, 15, '#64934c', 150, 26],
  [tulip('#e888a8'), 13, 15, '#5f8f4a', 150, 26],
  [full('#c2203a', 4, 2), 13, 23, '#35602f', 64, 34],
  [full('#f3b3a8', 4, 2), 13, 23, '#3d6b32', 64, 34],
  [full('#f3ead8', 4, 2), 13, 23, '#3d6b32', 64, 34],
  [star('#f2b01e', '#4a2a12', 17, 0.42, 0.32), 7, 40, '#4a7a30', 80, 50],
  [star('#f6f3ea', '#e8b21e', 14, 0.26, 0.24), 17, 21, '#55803c', 60, 14],
  [star('#e8567a', '#5a1a2a', 18, 0.24, 0.22), 10, 29, '#4a7436', 70, 24],
  [spire('#8a6cc4', 5), 21, 15, '#7f9a78', 120, 7],
  [spire('#4f6cd0', 9), 10, 24, '#4a7a3c', 90, 26],
  [cloud('#7d9be0', '#b39ae0'), 5, 46, '#3f7034', 90, 56],
  [full('#ee8fb4', 6, 2.4), 8, 34, '#3a6530', 80, 34],
  [lily('#f7ece6', 'rgba(222,96,130,0.7)'), 8, 38, '#46753a', 96, 22],
  [gum, 9, 21, '#7f9c8a', 40, 20],
  [full('#e8742c', 5, 3), 12, 25, '#4a7038', 70, 28],
];

/** Stems that go up out of the pot, over and down, a leaf to either side by turns. */
function creeperPicture(g: G, rng: Rng, leaf: string, pale: string, size: number, stems: number): void {
  for (let s = 0; s < stems; s++) {
    const side = s % 2 ? 1 : -1;
    const [out, long] = [side * (14 + rng.next() * 78), 70 + rng.next() * 180];
    const sway = (rng.next() - 0.5) * 26;
    const at = (t: number): [number, number] => {
      const over = Math.min(1, t / 0.18);
      return [out * Math.sin((over * Math.PI) / 2) + sway * Math.sin(t * 5), -26 * Math.sin(over * Math.PI) * (0.4 + Math.abs(out) / 100) + Math.max(0, t - 0.12) * long * 1.1];
    };
    g.strokeStyle = mix(leaf, 0.6);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 0);
    for (let t = 0.04; t <= 1; t += 0.04) g.lineTo(...at(t));
    g.stroke();
    const n = Math.round(4 + long / (size * 0.62));
    for (let i = 1; i <= n; i++) {
      const [x, y] = at(i / n);
      const l = size * (1.12 - (i / n) * 0.5) * (0.85 + rng.next() * 0.3);
      const c = mixHex(leaf, 0.66 + rng.next() * 0.45);
      petal(g, x, y, Math.PI / 2 + (i % 2 ? 1 : -1) * (0.45 + rng.next() * 0.6), l, l * 1.05, c, 0.75, 1.12, 0.05);
      if (rng.next() < 0.4) petal(g, x, y, Math.PI / 2 + (i % 2 ? 1 : -1) * 0.7, l * 0.6, l * 0.3, pale, 0.9, 1.1, 0.3);
    }
  }
  // The tuft over the pot.
  for (let i = 0; i < 26; i++) {
    const a = -Math.PI / 2 + (rng.next() - 0.5) * 2.9;
    petal(g, (rng.next() - 0.5) * 34, 2 + rng.next() * 8, a, size * (0.9 + rng.next() * 0.6), size * 0.85, mixHex(leaf, 0.62 + rng.next() * 0.5), 0.65, 1.15, 0.2);
  }
}
function fernPicture(g: G, rng: Rng): void {
  for (let f = 0; f < 21; f++) {
    const side = f % 2 ? 1 : -1;
    const [out, drop, up] = [side * (22 + rng.next() * 92), 40 + rng.next() * 165, 24 + rng.next() * 40];
    const at = (t: number): [number, number] => [out * Math.sin((t * Math.PI) / 2), Math.max(-29, -up * Math.sin(Math.min(1, t * 1.6) * Math.PI)) + drop * t ** 2.2];
    const c = mixHex('#5b9440', 0.6 + (f / 21) * 0.5);
    for (let t = 0.05; t <= 1; t += 0.034) {
      const [x, y] = at(t);
      const [x1, y1] = at(Math.min(1, t + 0.02));
      const way = Math.atan2(y1 - y, x1 - x || 0.001);
      const l = 17 * Math.sin(Math.min(1, t * 1.15 + 0.08) * Math.PI * 0.94) + 3;
      for (const s of [-1, 1]) petal(g, x, y, way + s * 1.15, l, 6.5, c, 0.8, 1.15, 0.1);
    }
  }
}
function driedPicture(g: G, rng: Rng): void {
  for (let i = 0; i < 46; i++) {
    const a = Math.PI / 2 + (rng.next() - 0.5) * 0.62;
    const l = 150 + rng.next() * 95;
    const [x, y] = [Math.cos(a) * l, Math.sin(a) * l];
    g.strokeStyle = mix('#a08a58', 0.6 + rng.next() * 0.5);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo((rng.next() - 0.5) * 10, -38);
    g.lineTo(0, 0);
    g.lineTo(x, y);
    g.stroke();
    for (let q = 0; q < 3; q++) petal(g, x * (0.35 + q * 0.18), y * (0.35 + q * 0.18), a + (rng.next() - 0.5) * 1.3, 32, 9, mixHex('#9c9464', 0.62 + rng.next() * 0.4), 0.7, 1.1, 0.3);
    if (i % 3) for (let q = 0; q < 9; q++) petal(g, x * (1 - q * 0.035), y * (1 - q * 0.035), a + (q % 2 ? 0.45 : -0.45), 13, 6, mixHex('#d8bc84', 0.75 + rng.next() * 0.3), 0.75, 1.15, 0.4);
    else full('#b86a72', 3, 2)(g, x, y, 13, a, rng);
  }
  g.strokeStyle = '#7a5a34';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(-9, 0);
  g.lineTo(9, 0);
  g.stroke();
}

/** The sheet, on a clear ground. */
export function paintBunches(g: G): void {
  g.clearRect(0, 0, BUNCH.w, BUNCH.h);
  const [cw, ch] = BUNCH.cell;
  KINDS.forEach(([head, n, r, leaf, long, wide], i) => {
    const rng = new Rng(4930 + i);
    g.save();
    g.beginPath();
    g.rect((i % ACROSS) * cw, Math.floor(i / ACROSS) * ch, cw, ch);
    g.clip();
    g.translate((i % ACROSS) * cw + cw / 2, Math.floor(i / ACROSS) * ch + ch);
    const reach = cw / 2 - r * (i === 10 ? 1.9 : 1) - 8;
    const top = -ch + r * (head === gum || i === 9 || i === 10 ? 3.6 : 1.2) + 10;
    // Where the heads are: a dome of them, those at the back first.
    const heads = Array.from({ length: n }, (_, q) => {
      const t = q * 2.4 + 0.6;
      const d = Math.sqrt((q + 0.35) / n);
      return { x: Math.cos(t) * d * reach, y: top + (0.42 + Math.sin(t) * d * 0.42 + Math.abs(Math.cos(t) * d) * 0.12) * ch * 0.42 };
    }).sort((a, b) => a.y - b.y);
    g.lineCap = 'round';
    for (const h of heads) {
      g.strokeStyle = mix(leaf, 0.62 + rng.next() * 0.3);
      g.lineWidth = r > 20 ? 5 : 3.5;
      g.beginPath();
      g.moveTo(h.x * 0.16, 0);
      g.quadraticCurveTo(h.x * 0.45, h.y * 0.5, h.x, h.y);
      g.stroke();
    }
    // Leaves: the lowest are the darkest, down in the pail.
    for (let q = 0; q < 34; q++) {
      const up = rng.next();
      const h = heads[rng.int(n)]!;
      const side = rng.next() < 0.5 ? -1 : 1;
      const [x, y] = [h.x * (0.16 + up * 0.7), h.y * up * 0.85];
      const fits = Math.min(long, ch - 12 + y, side > 0 ? cw / 2 - 6 - x : cw / 2 - 6 + x);
      petal(g, x, y, -Math.PI / 2 + side * (0.25 + rng.next() * 0.75), fits * (0.7 + rng.next() * 0.3), wide * (0.7 + rng.next() * 0.4), mixHex(leaf, 0.5 + up * 0.45 + rng.next() * 0.12), 0.7, 1.1, 0.3);
    }
    for (const h of heads) head(g, h.x, h.y, r * (0.88 + rng.next() * 0.24), (h.x / reach) * 0.45 + (rng.next() - 0.5) * 0.3, rng);
    g.restore();
  });
  for (let i = 0; i < HANGING; i++) {
    const rng = new Rng(4960 + i);
    g.save();
    g.beginPath();
    g.rect(i * cw, 4 * ch, cw, ch);
    g.clip();
    g.translate(i * cw + cw / 2, 4 * ch + RIM);
    if (i === 0) creeperPicture(g, rng, '#5c9a3e', '#c9d67c', 27, 13);
    else if (i === 1) creeperPicture(g, rng, '#3f7a45', '#9fbf9a', 18, 17);
    else if (i === 2) fernPicture(g, rng);
    else driedPicture(g, rng);
    g.restore();
  }
}
