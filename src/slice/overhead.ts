import * as THREE from 'three';
import { GFX } from '../config';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 654: what hangs over Carnaby Street, wire after wire down the length of it: crowns as wide as a man is tall,
 * open, with lamps round the band and coloured stones; telephones lit as if somebody were ringing; great glossy balls between.
 */
const [GILT, IRON] = [0xd8a83e, 0x1c1d20];
/** The stones and the balls: one pair of colours a wire. */
export const PAIRS: readonly (readonly [number, number])[] = [[0xc2185b, 0x0e8f8a], [0xe8641c, 0x5a2a9c], [0x1f5fc0, 0xe0a312], [0x0f8a4c, 0xc8203a]];

/** An open crown, its band's foot at y 0, `r` to the band. */
function crown(k: Kit, r: number, stone: number): void {
  const n = 24;
  const o = new Faces();
  const ring = (i: number, y: number, by = 1): [number, number, number] => [Math.cos((i / n) * Math.PI * 2) * r * by, y, Math.sin((i / n) * Math.PI * 2) * r * by];
  for (let i = 0; i < n; i++) {
    // Darker at the band than at the points, and brighter where it faces along the street.
    const by = 0.5 + 0.32 * Math.abs(Math.cos((i / n) * Math.PI * 2 + 0.6)) ** 2;
    const [c, d] = [col(GILT, by), col(GILT, by * 1.45)];
    const up = (j: number): number => (j % 4 === 2 ? 0.92 : j % 4 === 0 ? 0.4 : 0.52) * r;
    o.tri(ring(i, 0), ring(i + 1, 0), ring(i + 1, up(i + 1), 1.1), c, c, d);
    o.tri(ring(i, 0), ring(i + 1, up(i + 1), 1.1), ring(i, up(i), 1.1), c, d, d);
  }
  o.put(k);
  for (const y of [0.02, 0.27]) k.add('brass', new THREE.TorusGeometry(r * 1.03, 0.035, 5, n).rotateX(Math.PI / 2).translate(0, y * r, 0), GILT);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    k.ball('festoon', Math.cos(a) * r * 1.07, 0.145 * r, Math.sin(a) * r * 1.07, 0.075, 0xffe2a8, 1, 6);
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i * 4 + 2) / n) * Math.PI * 2;
    k.ball('gloss', Math.cos(a) * r * 1.12, 0.98 * r, Math.sin(a) * r * 1.12, 0.12, stone, 1, 8);
  }
}

/** A telephone as tall as a door is wide, its face lit on both sides. */
function telephone(k: Kit, h: number, lit: number): void {
  const w = h * 0.5;
  k.box('gloss', 0, 0, 0, w, h, 0.12, IRON, 0.04);
  for (const s of [-1, 1]) k.move(0, 0, s * 0.064, () => {
    const o = new Faces();
    const [x, y0, y1] = [w / 2 - 0.06, 0.1, h - 0.1];
    o.tri([-x, y0, 0], [x, y0, 0], [x, y1, 0], col(lit, 0.55), col(lit, 0.6), col(lit, 1.1));
    o.tri([-x, y0, 0], [x, y1, 0], [-x, y1, 0], col(lit, 0.55), col(lit, 1.1), col(lit, 1));
    o.put(k);
    // A crown on its face, and the two buttons one would press.
    const c = w * 0.26;
    k.poly('shop', [[-c, h * 0.55, 0.004], [c, h * 0.55, 0.004], [c * 1.1, h * 0.55 + c * 1.1, 0.004], [c * 0.5, h * 0.55 + c * 0.5, 0.004], [0, h * 0.55 + c * 1.3, 0.004], [-c * 0.5, h * 0.55 + c * 0.5, 0.004], [-c * 1.1, h * 0.55 + c * 1.1, 0.004]], 0xfff0c0);
    for (const [u, b] of [[-1, 0xc8203a], [1, 0x1f9a4c]] as const) k.add('shop', new THREE.CircleGeometry(w * 0.11, 10).translate(u * w * 0.22, h * 0.24, 0.004), b);
  }, s < 0 ? Math.PI : 0);
}

/** One wire of them, along x from 0 to `span`, its ends at height 0; `n` says which it is. */
export function overhead(k: Kit, span: number, n: number): void {
  const O = GFX.overhead;
  const at = (x: number): number => -O.sag * span * 4 * (x / span) * (1 - x / span);
  for (let i = 0; i < 12; i++) k.rod('iron', [(span * i) / 12, at((span * i) / 12), 0], [(span * (i + 1)) / 12, at((span * (i + 1)) / 12), 0], 0.014, IRON, 4);
  for (let x = 0.7; x < span - 0.6; x += 0.62) k.ball('festoon', x, at(x) - 0.07, 0, 0.055, 0xffe2a8, 1.1, 5);
  for (const x of [0.03, span - 0.03]) k.box('iron', x, -0.16, 0, 0.06, 0.32, 0.32, IRON, 0.01);
  const [stone, ball] = PAIRS[n % PAIRS.length]!;
  const middle = n % 2 === 0;
  // The great thing in the middle, one of the other kind to each side of it where there is room, balls between.
  const hang = (x: number, big: boolean, king: boolean): void => {
    const top = at(x);
    if (king) {
      const r = big ? 0.85 : 0.5;
      const foot = top - r * 2.1;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.5;
        k.rod('iron', [x, top, 0], [x + Math.cos(a) * r, foot + r * 0.27, Math.sin(a) * r], 0.01, IRON, 3);
      }
      k.move(x, foot, 0, () => crown(k, r, stone));
    } else {
      const h = big ? 2 : 1.3;
      for (const s of [-1, 1]) k.rod('iron', [x + s * h * 0.15, top, 0], [x + s * h * 0.15, top - 0.35, 0], 0.01, IRON, 3);
      k.move(x, top - 0.35 - h, 0, () => telephone(k, h, n % 4 < 2 ? 0x6fd0e8 : 0xf4a0c0), (n % 3 - 1) * 0.25);
    }
  };
  hang(span / 2, true, middle);
  if (span > 7) for (const s of [-1, 1]) hang(span / 2 + s * span * 0.28, false, !middle);
  for (const [u, drop, r] of [[0.1, 0.35, 0.2], [0.36, 0.75, 0.27], [0.64, 0.45, 0.24], [0.9, 0.55, 0.18]] as const) {
    const [x, top] = [u * span, at(u * span)];
    k.rod('iron', [x, top, 0], [x, top - drop, 0], 0.008, IRON, 3);
    k.ball('gloss', x, top - drop - r, 0, r, u < 0.5 ? ball : stone, 1, 12);
    k.tube('brass', x, top - drop - 0.03, 0, 0.05, 0.05, 0.07, GILT, 8);
  }
}
