import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';
import { STEEL } from './trades';

/**
 * GFX-MAP, step 684: the counter in a dumpling restaurant's window. It was a row of white boxes with white drums on them. It is
 * one length of brushed steel, with stock pots that shine down one side, and boards of what is folded there: wun tons,
 * half moons with pleats, and noodles in nests.
 */
const [WOOD, FLOUR, DOUGH, BROTH] = [0xb98a4c, 0xf3eee0, 0xf6ead2, 0xc79a4a] as const;
/** The counter: its height, where its front and back are (m). */
export const BAR = { top: 0.83, front: -0.13, back: -0.79 } as const;
const PLACE = 0.62;

/** How bright round steel is on the side that faces `a` (a quarter turn is the street): a broad light, a narrow one, dark at its edges. */
export const steelAt = (a: number): number => 0.5 + 0.55 * Math.exp(-(((a - 2.05) / 0.36) ** 2)) + 0.28 * Math.exp(-(((a - 0.95) / 0.16) ** 2)) + 0.12 * Math.sin(a);

type Tone = (hex: number, by?: number) => THREE.Color;

function pot(o: Faces, c: Tone, x: number, y: number, z: number, R: number, h: number, n: number): void {
  const N = 20;
  const at = (i: number, r: number, up: number): number[] => [x + Math.cos((i / N) * Math.PI * 2) * r, y + up, z + Math.sin((i / N) * Math.PI * 2) * r];
  const band = (r0: number, y0: number, r1: number, y1: number, by: (i: number) => number, hex: number = STEEL): void => {
    for (let i = 0; i < N; i++) {
      const [p, q] = [c(hex, by(i)), c(hex, by(i + 1))];
      o.tri(at(i, r0, y0), at(i + 1, r0, y0), at(i + 1, r1, y1), p, q, q);
      o.tri(at(i, r0, y0), at(i + 1, r1, y1), at(i, r1, y1), p, q, p);
    }
  };
  const shine = (i: number): number => steelAt((i / N) * Math.PI * 2);
  band(R * 0.97, 0, R, 0.02, (i) => shine(i) * 0.6);
  band(R, 0.02, R, h, shine);
  band(R, h, R + 0.012, h + 0.008, (i) => shine(i) * 1.15);
  band(R + 0.012, h + 0.008, R - 0.012, h + 0.014, () => 1.12);
  // Down its inside to what is on the boil, lighter in the middle where it rolls.
  band(R - 0.012, h + 0.014, R - 0.014, h - 0.05, (i) => 0.75 - 0.3 * Math.sin((i / N) * Math.PI * 2));
  o.turned(x, z, [[R - 0.014, y + h - 0.05, c(BROTH, 0.72)], [R * 0.55, y + h - 0.044, c(BROTH)], [0, y + h - 0.046, c(BROTH, 1.1)]], 14);
  for (let j = 0; j < 8; j++) {
    const [a, r] = [j * 0.9 + n, j ? R * (0.34 + 0.34 * hash01(n * 9 + j, 684)) : 0];
    wunTon(o, c, x + Math.cos(a) * r, y + h - 0.052, z + Math.sin(a) * r, a * 2, 0.8);
  }
  // A loop at either side to lift it by.
  for (const s of [-1, 1]) {
    const loop = [[0, h * 0.62], [0.04, h * 0.64], [0.04, h * 0.8], [0, h * 0.82]] as const;
    for (let i = 1; i < 4; i++) o.stick([x + s * (R + loop[i - 1]![0]), y + loop[i - 1]![1], z + 0.02], [x + s * (R + loop[i]![0]), y + loop[i]![1], z + 0.02], 0.013, c(STEEL, 0.85));
  }
}

/** A square of dough about a spoon of filling, its corners drawn up into a frill. */
function wunTon(o: Faces, c: Tone, x: number, y: number, z: number, turn: number, s = 1): void {
  const at = (a: number, r: number, h: number): number[] => [x + Math.cos(a + turn) * r * s, y + h * s, z + Math.sin(a + turn) * r * s];
  const N = 6;
  for (let i = 0; i < N; i++) {
    const [a, b] = [(i / N) * Math.PI * 2, ((i + 1) / N) * Math.PI * 2];
    const side = (t: number): number => 0.84 + 0.14 * Math.sin(t + turn);
    o.tri(at(a, 0.036, 0), at(b, 0.036, 0), at(b, 0.03, 0.026), c(DOUGH, 0.62), c(DOUGH, 0.62), c(DOUGH, side(b)));
    o.tri(at(a, 0.036, 0), at(b, 0.03, 0.026), at(a, 0.03, 0.026), c(DOUGH, 0.62), c(DOUGH, side(b)), c(DOUGH, side(a)));
    o.tri(at(a, 0.03, 0.026), at(b, 0.03, 0.026), at((a + b) / 2, 0.009, 0.042), c(DOUGH, side(a)), c(DOUGH, side(b)), c(DOUGH, 0.7));
    // The frill: every other edge of it higher.
    o.tri(at(a, 0.008, 0.038), at(b, 0.008, 0.038), at((a + b) / 2, 0.026, i % 2 ? 0.066 : 0.054), c(DOUGH, 0.72), c(DOUGH, 0.72), c(0xfffaec));
  }
}

/** A round of dough folded over, pinched in pleats along its edge. */
function halfMoon(o: Faces, c: Tone, x: number, y: number, z: number, turn: number): void {
  const [ct, st] = [Math.cos(turn), Math.sin(turn)];
  const at = (u: number, h: number, v: number): number[] => [x + u * ct - v * st, y + h, z + u * st + v * ct];
  const N = 6;
  const rib = (i: number): { foot: number[]; belly: number[]; edge: number[] } => {
    const t = (i / N) * 2 - 1;
    const r = Math.sqrt(Math.max(0, 1 - t * t));
    return { foot: at(t * 0.052, 0, 0.012 + 0.03 * r), belly: at(t * 0.05, 0.006 + 0.022 * r, 0.006 + 0.02 * r), edge: at(t * 0.056, 0.012 + 0.03 * r, -0.006 - (i % 2) * 0.008) };
  };
  for (let i = 0; i < N; i++) {
    const [p, q] = [rib(i), rib(i + 1)];
    const [lo, hi] = [c(DOUGH, 0.6), c(DOUGH, 1)];
    const pleat = c(DOUGH, i % 2 ? 0.8 : 1.04);
    o.tri(p.foot, q.foot, q.belly, lo, lo, hi);
    o.tri(p.foot, q.belly, p.belly, lo, hi, hi);
    o.tri(p.belly, q.belly, q.edge, hi, hi, pleat);
    o.tri(p.belly, q.edge, p.edge, hi, pleat, pleat);
  }
}

/** Fresh noodles, wound into a nest. */
function nest(o: Faces, c: Tone, x: number, y: number, z: number, n: number): void {
  const [EGG, R] = [0xecc766, 0.056];
  o.turned(x, z, [[R, y, c(EGG, 0.55)], [R * 1.02, y + 0.018, c(EGG, 0.9)], [R * 0.72, y + 0.036, c(EGG, 1.06)], [R * 0.3, y + 0.026, c(EGG, 0.66)], [0, y + 0.022, c(EGG, 0.5)]], 10);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7 + n;
    const [r, w] = [R * (0.5 + 0.09 * (i % 4)), 0.0026];
    const at = (t: number, out: number): number[] => [x + Math.cos(t) * (r + out), y + 0.0385 - 0.012 * Math.abs(r / R - 0.72), z + Math.sin(t) * (r + out)];
    const tone = c(EGG, i % 2 ? 0.74 : 1.2);
    o.tri(at(a, -w), at(a, w), at(a + 0.5, w), tone);
    o.tri(at(a, -w), at(a + 0.5, w), at(a + 0.5, -w), tone);
  }
}

const HELD = ['wun tons', 'half moons', 'nests'] as const;
/** A floured board of them, its middle at (x, z). */
function board(k: Kit, o: Faces, c: Tone, x: number, z: number, what: (typeof HELD)[number], n: number): void {
  const [y, w, d] = [BAR.top, 0.54, 0.4];
  k.box('shop', x, y, z, w, 0.022, d, WOOD, 0, (_, m) => (m.y > 0.5 ? 1 : 0.68));
  const f = y + 0.0225;
  // Flour, thickest where the folding is done, and the board shows at its edges.
  const F = (i: number, j: number): number[] => [x + (i / 4 - 0.5) * (w - 0.02), f, z + (j / 3 - 0.5) * (d - 0.02)];
  const dust = (i: number, j: number): THREE.Color => c(FLOUR).lerp(c(WOOD), (i % 4 === 0 || j % 3 === 0 ? 0.75 : 0.06) * (0.55 + 0.45 * hash01(n * 31 + i * 7 + j, 685)));
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
    o.tri(F(i, j), F(i + 1, j + 1), F(i + 1, j), dust(i, j), dust(i + 1, j + 1), dust(i + 1, j));
    o.tri(F(i, j), F(i, j + 1), F(i + 1, j + 1), dust(i, j), dust(i, j + 1), dust(i + 1, j + 1));
  }
  const g = f + 0.001;
  if (what === 'wun tons') {
    for (let a = 0; a < 5; a++) for (let b = 0; b < 3; b++) {
      if (a === 4 && b === 0 && n % 2) continue;
      wunTon(o, c, x - 0.2 + a * 0.1, g, z - 0.12 + b * 0.115, hash01(n * 17 + a * 3 + b, 686) * 0.7);
    }
  } else if (what === 'half moons') {
    for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) halfMoon(o, c, x - 0.19 + a * 0.127, g, z - 0.135 + b * 0.095, (hash01(n * 13 + a * 5 + b, 687) - 0.5) * 0.35);
    // The pin it was rolled with, along the front.
    k.rod('shop', [x - 0.13, g + 0.02, z + 0.15], [x + 0.13, g + 0.02, z + 0.155], 0.019, 0xd8b078, 8);
    for (const s of [-1, 1]) k.rod('shop', [x + s * 0.13, g + 0.02, z + 0.1525 + s * 0.0025], [x + s * 0.18, g + 0.02, z + 0.153 + s * 0.003], 0.009, 0x9a6a38, 6);
  } else for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++) nest(o, c, x - 0.19 + a * 0.127, g, z - 0.125 + b * 0.125, a * 5 + b + n);
}

/** All of it, either side of the door. Gives back where on it there is a pot. */
export function dumplingBar(k: Kit, q: Room): number[] {
  const places = spots(q, PLACE, PLACE / 2);
  const by = q.shade(new THREE.Vector3((q.x0 + q.x1) / 2, BAR.top, -0.4), new THREE.Vector3(0, 0.2, 0.9));
  const c: Tone = (hex, t = 1) => col(hex, t * by);
  const pots: number[] = [];
  // One counter to each side of the door, from the first place on it to the last.
  for (const side of [places.filter((x) => x < q.d0), places.filter((x) => x > q.d1)]) {
    if (!side.length) continue;
    const [a, b] = [side[0]! - PLACE / 2, side[side.length - 1]! + PLACE / 2];
    const o = new Faces();
    const { top, front, back } = BAR;
    const quad = (p: number[], r: number[], s: number[], t: number[], lo: THREE.Color, hi: THREE.Color): void => {
      o.tri(p, r, s, lo, lo, hi);
      o.tri(p, s, t, lo, hi, hi);
    };
    // Its top, in strips with a soft light across them; a rolled edge; its front, darker to the floor.
    const n = Math.max(2, Math.round((b - a) / 0.31));
    const sheen = (i: number, j: number): THREE.Color => c(0xc6cbd0, 0.84 + 0.2 * Math.sin(i * 1.7 + j) ** 2);
    for (let i = 0; i < n; i++) {
      const [u, v] = [a + ((b - a) * i) / n, a + ((b - a) * (i + 1)) / n];
      o.tri([u, top, front], [v, top, front], [v, top, back], sheen(i, 0), sheen(i + 1, 0), sheen(i + 1, 1));
      o.tri([u, top, front], [v, top, back], [u, top, back], sheen(i, 0), sheen(i + 1, 1), sheen(i, 1));
    }
    quad([a, top - 0.035, front + 0.004], [b, top - 0.035, front + 0.004], [b, top, front], [a, top, front], c(STEEL, 0.55), c(0xf4f7fa, 1.1));
    quad([a, 0.02, front - 0.02], [b, 0.02, front - 0.02], [b, top - 0.035, front - 0.02], [a, top - 0.035, front - 0.02], c(STEEL, 0.3), c(STEEL, 0.62));
    for (const x of [a, b]) quad([x, 0.02, front - 0.02], [x, 0.02, back], [x, top, back], [x, top, front], c(STEEL, 0.28), c(STEEL, 0.6));
    o.put(k);
  }
  for (const [i, x] of places.entries()) {
    if (i % 3 === 1) {
      pots.push(x);
      const z = -0.47;
      k.fine(() => {
        const o = new Faces();
        pot(o, c, x, BAR.top, z, 0.21, 0.25, i + (q.look % 7));
        // A net hooked over its side, its cane handle up.
        o.stick([x + 0.15, BAR.top + 0.2, z - 0.05], [x + 0.29, BAR.top + 0.56, z - 0.17], 0.016, c(WOOD));
        o.put(k);
      });
      k.afar(() => {
        k.tube('shop', x, BAR.top, z, 0.21, 0.21, 0.26, STEEL, 12);
      });
      continue;
    }
    const what = HELD[(Math.floor(i / 3) * 2 + (i % 3 === 2 ? 1 : 0) + (q.look % 3)) % 3]!;
    k.fine(() => {
      const o = new Faces();
      board(k, o, c, x, -0.36, what, i + (q.look % 5));
      o.put(k);
    });
    k.afar(() => k.box('shop', x, BAR.top, -0.36, 0.5, 0.05, 0.36, FLOUR));
  }
  return pots;
}
