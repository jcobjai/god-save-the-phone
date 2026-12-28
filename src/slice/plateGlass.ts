import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import { lookOf } from './dining';
import { doorCard } from './doorCard';
import { shutterOf } from './shutter';
import type { Kit } from './kit';
import type { Office } from './office';
import { FASCIA, HEAD, PW, type ShopSpec, seenOf } from './shops';
import { signSheet } from './signSheet';

/**
 * GFX-MAP, step 245: the shop under a modern block. Sheets of glass nearly to the ground in thin metal, flat cladding, a
 * name on a plain box and a glass door on a long handle; the panelled timber of `shops.ts` is for the houses.
 */
export interface Plate {
  metal: number;
  /** The panels at its ends, and round the name. */
  clad: number;
  /** A shelf of metal over the name, against the rain. */
  hood: boolean;
}

/** `undefined`: it keeps the front that such a place is known by. */
export function plateOf(goods: ShopSpec['goods'], o: Office, seed: number): Plate | undefined {
  if (goods === 'pub' || goods === 'theatre' || goods === 'arcade' || goods === 'boarded' || goods === 'none') return undefined;
  const P = GFX.plate;
  return { metal: o.metal, clad: P.clad[Math.floor(hash01(seed, 245) * P.clad.length)]!, hood: hash01(seed, 246) < P.hood };
}

const tone = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();
const quad = (k: Kit, mat: string, x0: number, x1: number, y0: number, y1: number, z: number, c: number): void => k.poly(mat, [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], c);
const pane = (k: Kit, x0: number, x1: number, y0: number, y1: number, z: number): void => k.add('glass', new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z));

/** Its ends, and the box with the name. */
export function plateFrame(k: Kit, w: number, s: ShopSpec, p: Plate, named: boolean): void {
  const top = HEAD + FASCIA + 0.28;
  for (const x of [PW / 2, w - PW / 2]) {
    k.box('paint', x, 0, 0.05, PW, HEAD, 0.18, p.clad, 0.008);
    k.box('chrome', x, 0, 0.055, PW + 0.01, 0.16, 0.19, 0x9a9d9f);
    // Where one sheet of it meets the next.
    k.fine(() => {
      for (const y of [1.1, 2.06]) quad(k, 'paint', x - PW / 2, x + PW / 2, y, y + 0.012, 0.142, tone(p.clad, 0.35));
    });
  }
  k.box('paint', w / 2, HEAD, 0.07, w, top - HEAD, 0.26, s.blank ? (s.board ?? s.paint) : s.paint, 0.008);
  for (const y of [HEAD - 0.015, top - 0.03]) k.box('paint', w / 2, y, 0.08, w, 0.045, 0.28, p.metal);
  const [from, to] = seenOf(w, s);
  if (named && (!s.shown || to - from > GFX.signs.least)) signSheet(k, s.sign, (from + to) / 2, HEAD + 0.13, 0.206, to - from - 0.06, FASCIA + 0.02, s.span);
  // A line of light on the glass from under the box.
  k.poly('strip', [[PW, HEAD - 0.018, 0.1], [w - PW, HEAD - 0.018, 0.1], [w - PW, HEAD - 0.018, 0.14], [PW, HEAD - 0.018, 0.14]], 0xfff0d6);
  if (p.hood) {
    k.box('paint', w / 2, top, 0.24, w, 0.05, 0.6, p.metal);
    k.box('paint', w / 2, top - 0.05, 0.52, w, 0.1, 0.04, p.metal);
  }
}

/** One run of glass from a to b. */
export function plateLights(k: Kit, a: number, b: number, p: Plate): void {
  const P = GFX.plate;
  const [m, bw, z] = [(a + b) / 2, b - a, 0.05];
  const n = Math.max(1, Math.round(bw / P.pane));
  k.box('granite', m, 0, 0.03, bw, P.foot - 0.04, 0.16, 0x5d5a57);
  k.box('paint', m, P.foot - 0.04, z, bw, 0.05, 0.08, p.metal);
  k.box('paint', m, HEAD - 0.06, z, bw, 0.06, 0.08, p.metal);
  for (let i = 0; i <= n; i++) k.box('paint', a + (bw * i) / n + (i === 0 ? 0.02 : i === n ? -0.02 : 0), P.foot, z, 0.04, HEAD - P.foot, 0.08, p.metal);
  for (let i = 0; i < n; i++) pane(k, a + (bw * i) / n, a + (bw * (i + 1)) / n, P.foot, HEAD, z);
  // Dashes on it, so that nobody walks into it.
  k.fine(() => {
    for (let x = a + 0.12; x + P.dash[0] < b - 0.08; x += P.dash[1]) quad(k, 'paint', x, x + P.dash[0], 1.38, 1.41, z + 0.006, 0xd8dcdc);
  });
}

/** The way in, set back between two sheets of glass: a mat, a leaf in thin metal, a handle as long as an arm. */
export function plateDoor(k: Kit, d0: number, dw: number, s: ShopSpec, p: Plate): void {
  const [dm, back] = [d0 + dw / 2, -0.7];
  k.box('granite', dm, 0, (0.14 + back) / 2, dw, 0.03, 0.14 - back, 0x8f8b84);
  k.poly('paint', [[d0 + 0.08, 0.036, -0.12], [d0 + dw - 0.08, 0.036, -0.12], [d0 + dw - 0.08, 0.036, back + 0.06], [d0 + 0.08, 0.036, back + 0.06]], 0x26282a);
  for (const x of [d0, d0 + dw]) {
    k.box('paint', x, 0, back, 0.05, HEAD, 0.05, p.metal);
    k.box('paint', x, 0, back / 2, 0.04, 0.06, -back, p.metal);
    k.add('glass', new THREE.PlaneGeometry(-back, HEAD - 0.06).rotateY(Math.PI / 2).translate(x, (HEAD + 0.06) / 2, back / 2));
  }
  k.box('paint', dm, HEAD - 0.02, back / 2, dw, 0.04, -back, tone(p.metal, 0.9));
  k.move(dm, 0, back, () => {
    const h = dw / 2 - 0.04;
    for (const x of [-h, h]) k.box('paint', x, 0.03, 0, 0.05, 2.24, 0.045, p.metal);
    for (const [y, t] of [[0.03, 0.14], [2.2, 0.07]] as const) k.box('paint', 0, y, 0, h * 2, t, 0.045, p.metal);
    pane(k, -h, h, 0.17, 2.2, 0);
    pane(k, -h, h, 2.27, HEAD, 0);
    k.rod('chrome', [h - 0.12, 0.75, 0.07], [h - 0.12, 1.75, 0.07], 0.016, 0xd8dadc, 8);
    for (const y of [0.85, 1.65]) k.rod('chrome', [h - 0.12, y, 0], [h - 0.12, y, 0.07], 0.01, 0xd8dadc, 6);
    if (s.goods !== 'boarded')
      k.fine(() => doorCard(k, 0.05, lookOf(s.sign) + Math.round(d0 * 100), shutterOf(s)?.kind === 'grille'));
  });
}
