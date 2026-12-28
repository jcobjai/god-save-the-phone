import * as THREE from 'three';
import { GFX } from '../config';
import { archWindow } from './gothic';
import type { Kit } from './kit';
import { balustrade } from './market';

const STONE = 0xe8dfca;
const SHADE = 0xd2c7ae;
const IRON = 0x22282a;
const GILT = 0xd8b35a;
const TAU = Math.PI * 2;

/** One leaf of a capital: it leans out as it goes up and hangs over at its tip. Its foot at (0, 0, 0), out along +z. */
function leaf(k: Kit, w: number, h: number, out: number): void {
  const at = [[0, 0.02], [0.45, 0.1], [0.8, 0.45], [1, 0.95], [0.88, 1.15]] as const;
  const wide = [0.8, 1, 0.92, 0.6, 0.2];
  for (let i = 0; i + 1 < at.length; i++) {
    const [[y0, z0], [y1, z1]] = [at[i]!, at[i + 1]!];
    const [a, b] = [(wide[i]! * w) / 2, (wide[i + 1]! * w) / 2];
    k.poly('portland', [[-a, y0 * h, z0 * out], [a, y0 * h, z0 * out], [b, y1 * h, z1 * out], [-b, y1 * h, z1 * out]], i % 2 ? SHADE : STONE);
  }
}

/** A Corinthian column in the round, its foot at (x, y, z), `h` m tall and `r` at its foot: two rings, a fluted shaft that narrows, two rows of leaves and a scroll at each corner of its top. */
export function corinthian(k: Kit, x: number, y: number, z: number, h: number, r: number): void {
  const cap = r * 2.3;
  const foot = r;
  k.box('portland', x, y, z, r * 2.7, r * 0.34, r * 2.7, STONE, 0.02);
  k.twice(true, (lite) => {
    // The rings, plain; the shaft with a flute at every other corner.
    const ring: THREE.Vector2[] = [];
    const bead = (at: number, mid: number, big: number): void => { for (let i = 0; i <= (lite ? 2 : 6); i++) { const t = (i / (lite ? 2 : 6) - 0.5) * Math.PI; ring.push(new THREE.Vector2(at + Math.cos(t) * big, mid + Math.sin(t) * big)); } };
    ring.push(new THREE.Vector2(r * 1.05, r * 0.34));
    bead(r * 1.12, r * 0.5, r * 0.15);
    ring.push(new THREE.Vector2(r * 1.06, r * 0.7));
    bead(r * 1.04, r * 0.82, r * 0.1);
    ring.push(new THREE.Vector2(r, foot));
    k.add('portland', new THREE.LatheGeometry(ring, lite ? 12 : 28).translate(x, y, z), STONE);
    const [y0, y1] = [foot, h - cap];
    const up = lite ? 2 : 6;
    const profile = Array.from({ length: up + 1 }, (_, i) => new THREE.Vector2(r * (1 - 0.15 * (i / up) ** 1.7), y0 + ((y1 - y0) * i) / up));
    const sides = lite ? 12 : 48;
    const g = new THREE.LatheGeometry(profile, sides);
    if (!lite) {
      const p = g.getAttribute('position') as THREE.BufferAttribute;
      for (let s = 0; s <= sides; s++) if (s % 2) for (let i = 0; i <= up; i++) { const q = s * (up + 1) + i; const f = i === 0 || i === up ? 1 : 0.925; p.setXYZ(q, p.getX(q) * f, p.getY(q), p.getZ(q) * f); }
    }
    const [uv, pos] = [g.getAttribute('uv') as THREE.BufferAttribute, g.getAttribute('position') as THREE.BufferAttribute];
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TAU * r, pos.getY(i));
    // (Kept apart at its corners, the flutes take the light one by one.)
    const flat = lite ? g : g.toNonIndexed();
    if (!lite) flat.computeVertexNormals();
    k.add('portland', flat.translate(x, y, z), STONE);
  });
  const top = r * 0.85;
  const c0 = y + h - cap;
  k.tube('portland', x, c0 - 0.03, z, top * 1.1, top * 1.1, 0.1, STONE, 20);
  k.tube('portland', x, c0, z, top * 0.92, top * 1.12, cap * 0.86, SHADE, 16);
  k.fine(() => {
    for (const [n, up, tall, turn] of [[8, 0.08, 0.42, 0], [8, 0.1, 0.72, TAU / 16]] as const)
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + turn; k.move(x + Math.sin(a) * top * 0.9, c0 + up, z + Math.cos(a) * top * 0.9, () => leaf(k, top * 0.7, cap * tall, r * 0.42), a); }
  });
  for (let i = 0; i < 4; i++) {
    const a = TAU / 8 + (i * TAU) / 4;
    k.move(x + Math.sin(a) * r * 1.32, c0 + cap * 0.76, z + Math.cos(a) * r * 1.32, () => k.add('portland', new THREE.CylinderGeometry(r * 0.21, r * 0.21, r * 0.2, 12).rotateZ(Math.PI / 2), STONE), a);
  }
  k.box('portland', x, y + h - cap * 0.13, z, r * 2.55, cap * 0.13, r * 2.55, STONE, 0.02);
}

/** Little square blocks under a cornice, from `a` to `b`. */
function dentils(k: Kit, a: number, b: number, y: number, z: number): void {
  const n = Math.round((b - a) / 0.42);
  k.fine(() => { for (let i = 0; i < n; i++) k.box('portland', a + ((i + 0.5) * (b - a)) / n, y, z, 0.22, 0.24, 0.2, STONE); });
}

/** The crown in the gable, in a wreath, all of stone but its band. */
function arms(k: Kit): void {
  k.add('portland', new THREE.TorusGeometry(1.05, 0.13, 8, 40), STONE);
  k.fine(() => { for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; k.move(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.05, () => leaf(k, 0.2, 0.36, 0.16), 0, 0, a + 0.5); } });
  const s = new THREE.Shape([[-0.55, -0.3], [0.55, -0.3], [0.72, 0.42], [0.34, 0.06], [0, 0.6], [-0.34, 0.06], [-0.72, 0.42]].map(([a, b]) => new THREE.Vector2(a, b)));
  k.add('portland', new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: false }), STONE);
  k.box('brass', 0, -0.42, 0.13, 1.16, 0.16, 0.26, GILT, 0.02);
  for (const [a, b] of [[0.72, 0.5], [0, 0.68], [-0.72, 0.5]] as const) k.ball('brass', a, b, 0.12, 0.11, GILT, 1, 10);
}

/**
 * GFX-MAP, step 499: the opera house's portico, which stands on the one-storey front of the shops on Bow Street: six
 * Corinthian columns on a terrace, a beam and a gable on them, and behind them the tall lit windows of the room where
 * people go to be seen between the acts. `L` along the street (x), `W` deep (z, the street in front); heights from the pavement.
 */
export function opera(k: Kit, L: number, W: number, glass: { dim: string; lit: string }): void {
  const O = GFX.opera;
  const { foot, beam, eave, ridge, r } = O;
  const step = (L - 3) / 5;
  const zc = W / 2 - O.back;
  const wall = -W / 2;
  // The terrace: paving, a plinth under each column, a balustrade between.
  k.box('portland', 0, foot - 0.2, 0, L, 0.32, W, SHADE);
  // Its foot, on the roof of the shops: a wall of stone with a sunk panel under each bay, and a course over it.
  k.box('portland', 0, O.on, -0.05, L - 0.1, foot - 0.2 - O.on, W - 0.1, STONE);
  k.moulding('portland', -L / 2, L / 2, foot - 0.2, W / 2, [[0, -0.22], [0.08, -0.2], [0.1, -0.08], [0.24, 0], [0.24, 0.12], [0, 0.32]], STONE);
  // (Over the brick edge the shops' own roof has.)
  k.box('portland', 0, O.on - 0.36, W / 2 - 0.02, L + 0.1, 0.62, 0.2, STONE);
  for (let i = 0; i < 5; i++) for (const [w, h, out, c] of [[2.7, 0.86, 0, STONE], [2.45, 0.62, 0.03, SHADE]] as const) k.box('portland', (i - 2) * step, O.on + 0.72 - h / 2, W / 2 - 0.1, w, h, 0.05 + 0.04 + out, c);
  const base = foot + O.plinth;
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * step;
    k.box('portland', x, foot + 0.1, zc, r * 2.9, O.plinth - 0.1, r * 2.9, STONE, 0.02);
    k.box('portland', x, base - 0.14, zc, r * 3.15, 0.14, r * 3.15, STONE, 0.02);
    k.box('portland', x, foot + 0.1, zc, r * 3.15, 0.2, r * 3.15, SHADE, 0.02);
    corinthian(k, x, base, zc, beam - base, r);
    // What answers it on the wall.
    k.box('portland', x, foot + 0.1, wall + 0.42, r * 2, beam - foot - 0.1, 0.24, STONE);
    k.box('portland', x, beam - 1.1, wall + 0.48, r * 2.3, 0.9, 0.3, SHADE, 0.03);
    k.box('portland', x, foot + 0.1, wall + 0.46, r * 2.4, 1.1, 0.32, STONE);
    if (i < 5) k.move(0, 0, zc + 0.18, () => balustrade(k, x + r * 1.45, x + step - r * 1.45, foot + 0.1, 1));
  }
  // The wall behind: tall round-headed windows with a panel over each, and most of them lit.
  k.box('portland', 0, foot - 0.1, wall + 0.15, L, eave - foot, 0.3, STONE);
  k.box('portland', 0, foot + 6.7, wall + 0.34, L - 1, 0.22, 0.14, SHADE);
  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * step;
    k.move(0, 0, wall + 0.31, () => {
      archWindow(k, { x, y: foot + 1.2, w: 2.1, h: 3.9, head: 'round', glass: i === 3 ? glass.dim : glass.lit, stone: STONE, uprights: 2 });
      k.box('portland', x, foot + 7.4, 0.05, 2.3, 1.5, 0.1, SHADE);
      k.box('portland', x, foot + 7.55, 0.1, 2, 1.2, 0.1, STONE);
      // A swag across it.
      k.fine(() => { for (let q = -4; q <= 4; q++) k.ball('portland', x + q * 0.2, foot + 8.05 + (q * q) * 0.022, 0.17, 0.13 - Math.abs(q) * 0.008, SHADE, 1, 8); });
    });
    // A lantern in the bay.
    const z = (zc + wall) / 2;
    k.rod('iron', [x, beam, z], [x, beam - 3, z], 0.018, IRON, 5);
    for (const y of [-3, -3.9]) k.box('iron', x, beam + y, z, 0.56, 0.06, 0.56, IRON);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.box('iron', x + a * 0.24, beam - 3.9, z + b * 0.24, 0.035, 0.9, 0.035, IRON);
    k.ball('lamp', x, beam - 3.45, z, 0.17, 0xffe2a8, 1.2, 10);
  }
  // What the columns carry: the beam in three faces, a plain band, the cornice on its teeth; and the ceiling behind.
  const [f0, f1] = [zc - r * 0.95, zc + r * 0.95];
  const mid = (f0 + f1) / 2;
  const deep = f1 - f0;
  const half = L / 2;
  const high = eave - beam;
  const ring = (y: number, h: number, out: number, c: number): void => {
    k.box('portland', 0, y, mid, L + out * 2, h, deep + out * 2, c);
    for (const q of [-1, 1]) k.box('portland', q * (half - 0.6), y, (f0 + wall) / 2, 1.2 + out * 2, h, f0 - wall, c);
  };
  ring(beam, high * 0.13, -0.08, STONE);
  ring(beam + high * 0.13, high * 0.13, -0.04, STONE);
  ring(beam + high * 0.26, high * 0.12, 0, STONE);
  ring(beam + high * 0.38, high * 0.05, 0.07, SHADE);
  ring(beam + high * 0.43, high * 0.35, -0.05, STONE);
  const cornice = (x0: number, x1: number, y: number, z: number): void =>
    k.moulding('portland', x0, x1, y, z, [[0, 0], [0.12, 0.02], [0.14, 0.14], [0.42, 0.16], [0.44, 0.34], [0.55, 0.46], [0.55, 0.52], [0, 0.54]], STONE);
  const yc = eave - 0.54;
  cornice(-half - 0.55, half + 0.55, yc, f1);
  dentils(k, -half, half, yc - 0.12, f1 + 0.1);
  for (const q of [-1, 1]) k.move(q * half, 0, 0, () => cornice(q > 0 ? -f1 : wall, q > 0 ? -wall : f1, yc, 0), (q * Math.PI) / 2);
  k.box('portland', 0, beam + 0.62, (f0 + wall) / 2, L - 2.4, 0.1, f0 - wall, SHADE);
  for (let i = 0; i < 6; i++) k.box('portland', (i - 2.5) * step, beam + 0.05, (f0 + wall) / 2, 1, 0.6, f0 - wall, STONE);
  // The gable, back under its own eaves, and the roof behind it.
  const rise = ridge - eave;
  const run = half + 0.55;
  const slope = Math.atan2(rise, run);
  const long = Math.hypot(run, rise);
  k.poly('portland', [[-run, eave, f1 - 0.1], [run, eave, f1 - 0.1], [0, ridge, f1 - 0.1]], SHADE);
  k.move(0, eave + rise * 0.4, f1 - 0.1, () => k.move(0, 0, 0, () => arms(k)));
  for (const q of [-1, 1]) {
    k.move((q * run) / 2, eave + rise / 2, 0, () => {
      k.box('portland', 0, -0.32, f1 + 0.02, long, 0.3, 0.3, STONE);
      k.box('portland', 0, -0.06, f1 + 0.17, long + 0.2, 0.22, 0.72, STONE);
      k.fine(() => { const n = Math.round(long / 0.42); for (let i = 1; i < n - 1; i++) k.box('portland', ((i + 0.5) / n - 0.5) * long, -0.26, f1 + 0.22, 0.22, 0.2, 0.2, STONE); });
    }, 0, 0, -q * slope);
    const [a, b]: [[number, number, number], [number, number, number]] = [[q * run, eave + 0.05, 0], [0, ridge + 0.05, 0]];
    const at = (p: [number, number, number], z: number): [number, number, number] => [p[0], p[1], z];
    k.poly('lead', q > 0 ? [at(a, f1), at(a, wall), at(b, wall), at(b, f1)] : [at(a, wall), at(a, f1), at(b, f1), at(b, wall)], 0x6a7074);
  }
  // At its top and its two ends, something to finish on.
  for (const [x, y, s] of [[0, ridge, 1], [-half, eave + 0.3, 0.8], [half, eave + 0.3, 0.8]] as const) {
    k.box('portland', x, y, f1 - 0.1, 0.8 * s, 0.5 * s, 0.7 * s, STONE, 0.02);
    k.tube('portland', x, y + 0.5 * s, f1 - 0.1, 0.12 * s, 0.34 * s, 0.6 * s, STONE, 14);
    k.ball('portland', x, y + 1.25 * s, f1 - 0.1, 0.3 * s, STONE, 1.1, 12);
  }
}
