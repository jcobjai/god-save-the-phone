import * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import { cornice, sash, wall, type Opening, type WindowStyle } from '../slice/facade';
import { type Kit, wallFrame } from '../slice/kit';
import { arcFront, type Chain } from './arc';
import { HEAD } from '../slice/shops';
import { SCENES, curtain, showWindow } from '../slice/showWindow';

/**
 * GFX-CIRCUS: one of the four curved corners of Oxford Circus, in Portland stone. A rusticated ground floor of tall shop
 * windows between piers, a giant order of engaged columns through three storeys, a deep bracketed cornice, an attic and a
 * balustrade. Invented: no shop is named and nothing is lettered. Built in world space (the kit's frame must be the world).
 */
const STONE = 0xf1eadb;
const TRIM = 0xfbf5e8;
const BRONZE = 0x4a3d2a;
const GILT = 0xd6b060;
const PAPERS = [0xcdb588, 0x86a398, 0xbb8a80, 0x8a96ba] as const;
/** Step 648: how the middle windows of a corner are dressed (`showWindow`), from any of them on; in the narrow ones at its ends stands evening dress. */
const DRESSED = [4, 1, 3, 2] as const;
const SILKS = [0x7a1626, 0x1f4a38, 0x1f2c52, 0x7a1626] as const;

export function quadrant(k: Kit, chain: Chain, kerb: number, r: Rng): void {
  const bays = GFX.quadrant.bays;
  const arc = arcFront(chain.from, chain.to, GFX.quadrant, bays);
  const top = chain.h - kerb;
  // Another window first at every corner.
  const own = Math.floor(r.next() * 4);
  for (let i = 0; i < bays; i++) {
    const { frame } = wallFrame(arc.points[i]!, arc.points[i + 1]!, kerb);
    k.at(frame, () => bay(k, arc.bay, top, i === 0, i === bays - 1, i === (bays - 1) / 2, own + i, r));
  }
}

/** One bay, from x = 0 to `w`, facing +z. The pier and column on its left joint are its own; the last bay closes the right. */
function bay(k: Kit, w: number, top: number, first: boolean, last: boolean, middle: boolean, look: number, r: Rng): void {
  const ground = 5.3;
  const order = Math.max(ground + 9, top * 0.71);
  const attic = top - 0.95;
  const pier = 0.46;
  const joints = last ? [0, w] : [0];

  // --- Ground floor: banded piers, a tall shop window between them. ---
  for (const x of joints) {
    k.box('granite', x, 0, 0.02, pier * 2 + 0.12, 0.55, 0.62, 0x8f8a82, 0.02);
    k.box('portland', x, 0.55, -0.06, pier * 2 - 0.06, ground - 1.15, 0.4, STONE);
    for (let y = 0.6; y < ground - 0.95; y += 0.44) k.box('portland', x, y, 0.0, pier * 2 + 0.04, 0.37, 0.5, TRIM, 0.025);
  }
  // Step 512: at either end a block of stone under the cornice, out past the scroll that ends the next shop's name board.
  const block = GFX.quadrant.block;
  for (const x of [...(first ? [0] : []), ...(last ? [w] : [])]) {
    k.box('portland', x, HEAD - 0.02, block / 2 - 0.15, pier * 2 + 0.2, 0.98, block + 0.3, TRIM, 0.03);
    k.box('portland', x, HEAD - 0.14, block / 2 - 0.19, pier * 2 + 0.12, 0.12, block + 0.22, STONE, 0.02);
  }
  const x0 = pier;
  const x1 = w - pier;
  const sill = 0.55;
  const head = ground - 1.0;
  k.box('granite', w / 2, 0, -0.1, w, sill, 0.3, 0x8f8a82);
  // Step 513: the room behind the glass, papered and lit from its ceiling, and dressed as a department store dresses its own.
  const paper = PAPERS[look % PAPERS.length]!;
  const shade = (p: THREE.Vector3): number => 0.6 + 0.4 * Math.min(1, Math.max(0, (p.y - sill) / (head - sill)));
  // Step 648: at either end of the corner the next shop's side wall runs behind the window, so the paper follows it there.
  const { near, slope } = GFX.quadrant.end;
  const end = first ? 0 : last ? 1 : -1;
  const back = (x: number): number => (end < 0 ? 1.5 : Math.min(1.5, near + slope * Math.max(0, end ? w - x : x)));
  const [wx0, wx1] = [first ? 0 : -0.15, last ? w : w + 0.15];
  const walls = new THREE.PlaneGeometry(wx1 - wx0, head - sill, end < 0 ? 1 : 10, 4).translate((wx0 + wx1) / 2, (sill + head) / 2, 0);
  const at = walls.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setZ(i, -back(at.getX(i)));
  k.add('shop', walls, paper, shade);
  // Where it is deep enough to stand something in.
  const deep = (1.5 - near) / slope;
  const [s0, s1] = [first ? Math.min(deep * 0.72, x1 - 1.2) : x0, last ? Math.max(w - deep * 0.72, x0 + 1.2) : x1];
  k.fine(() => {
    for (const s of [0.2, 0.5, 0.8]) {
      if (back(x0 + (x1 - x0) * s + (end ? 1 : -1) * (x1 - x0) * 0.12) < 1.49) continue;
      const [m, half, a, b] = [x0 + (x1 - x0) * s, (x1 - x0) * 0.12, sill + 0.35, sill + 2.5];
      for (const e of [-1, 1]) k.box('shop', m + e * half, a, -1.485, 0.025, b - a, 0.02, GILT);
      for (const y of [a, b]) k.box('shop', m, y, -1.485, half * 2 + 0.025, 0.025, 0.02, GILT);
      // Step 648: the panels a shade deeper than the wall between them.
      k.poly('shop', [[m - half, a, -1.492], [m + half, a, -1.492], [m + half, b, -1.492], [m - half, b, -1.492]], new THREE.Color(paper).multiplyScalar(0.66).getHex());
    }
    const [c0, c1] = [first ? deep : 0, last ? w - deep : w];
    k.box('shop', (c0 + c1) / 2, sill + 0.04, -1.49, c1 - c0, 0.2, 0.02, new THREE.Color(paper).multiplyScalar(0.5).getHex());
    k.box('shop', (c0 + c1) / 2, sill + 0.24, -1.485, c1 - c0, 0.025, 0.03, GILT);
  });
  if (end < 0) k.box('paint', w / 2, head, -0.8, w + 0.3, 0.08, 1.5, 0x3a342c);
  for (let i = 0; i < 3; i++) k.box('lamp', s0 + ((s1 - s0) * (i + 0.5)) / 3, head - 0.06, -0.7, Math.min(0.5, (s1 - s0) / 4), 0.05, 0.16, 0xfff0d2);
  const plan = (y: number): [number, number, number][] => (first ? [[0, y, -0.05], [wx1, y, -0.05], [wx1, y, -1.5], [deep, y, -1.5], [0, y, -near]] : last ? [[wx0, y, -0.05], [w, y, -0.05], [w, y, -near], [w - deep, y, -1.5], [wx0, y, -1.5]] : [[wx0, y, -0.05], [wx1, y, -0.05], [wx1, y, -1.5], [wx0, y, -1.5]]);
  if (end < 0) k.box('timber', w / 2, sill, -0.8, w + 0.3, 0.04, 1.5, 0x9c8466);
  else k.poly('timber', plan(sill + 0.04), 0x9c8466);
  // Sides and a ceiling of its own. (One saw past the paper into the next window, and the sky over it.)
  const side = new THREE.Color(paper).multiplyScalar(0.78).getHex();
  for (const [a, b] of [...(first ? [] : [[0.02, -0.15]]), ...(last ? [] : [[w - 0.02, w + 0.15]])] as [number, number][]) k.poly('shop', [[a, sill, -0.16], [b, sill, -1.5], [b, head, -1.5], [a, head, -0.16]], side);
  k.poly('shop', plan(head - 0.01), 0xd8d0c0);
  k.move(0, sill + 0.04, 0, () => showWindow(k, { x0: s0, x1: s1, d0: s1, d1: s1, depth: 1.5, shade: () => 1, look }, (end < 0 ? DRESSED[look % DRESSED.length]! : 0) % SCENES, r));
  // A gathered pelmet over it all, with a fringe.
  curtain(k, w / 2, head - 0.72, head, -0.3, x1 - x0, SILKS[look % SILKS.length]!);
  k.box('shop', w / 2, head - 0.76, -0.28, x1 - x0, 0.05, 0.03, GILT);
  k.sheet('glass', w / 2, sill, -0.14, x1 - x0, head - sill);
  // Bronze frame: head, sill, a transom and a mullion.
  k.box('brass', w / 2, head - 0.07, -0.13, x1 - x0, 0.07, 0.09, BRONZE);
  k.box('brass', w / 2, sill, -0.13, x1 - x0, 0.06, 0.09, BRONZE);
  k.box('brass', w / 2, head - 0.95, -0.13, x1 - x0, 0.05, 0.07, BRONZE);
  k.box('brass', w / 2, sill, -0.13, 0.05, head - sill, 0.07, BRONZE);
  for (const x of [x0 + 0.03, x1 - 0.03]) k.box('brass', x, sill, -0.13, 0.06, head - sill, 0.09, BRONZE);
  // Over the window: a stone lintel with a keystone, a plain bronze fascia (nothing lettered), and the first cornice.
  k.box('portland', w / 2, head, -0.04, w, 0.34, 0.36, STONE);
  k.box('portland', w / 2, head - 0.06, 0.06, 0.34, 0.46, 0.24, TRIM, 0.02);
  k.box('brass', w / 2, head + 0.36, 0.0, w - pier * 2 + 0.3, 0.34, 0.08, BRONZE, 0.01);
  k.moulding('portland', 0, w, ground - 0.3, 0.02, [[0, 0], [0.08, 0], [0.1, 0.05], [0.2, 0.1], [0.3, 0.13], [0.32, 0.24], [0.06, 0.3], [0, 0.3]], TRIM, first || last);

  // --- The order: three storeys of windows between engaged columns. ---
  const y0 = ground + 0.05;
  const span = order - 1.0 - y0;
  const each = span / 3;
  const win: WindowStyle = { dress: 'architrave', panes: [2, 3], frame: 0x2b2a27, stone: 'portland', stoneColor: TRIM };
  const holes: Opening[] = [];
  const ww = Math.min(1.45, w - 1.7);
  for (let s = 0; s < 3; s++) {
    const h = [each * 0.74, each * 0.68, each * 0.52][s]!;
    holes.push({ x: w / 2 - ww / 2, y: y0 + s * each + (each - h) * 0.45, w: ww, h });
  }
  wall(k, 'portland', 0, w, y0 - 0.05, order, holes, STONE, 0.3);
  for (const [s, o] of holes.entries()) sash(k, o, { ...win, dress: s === 0 ? 'pediment' : 'architrave' }, r);
  // A shallow iron balcony at the first of them.
  const bal = holes[0]!;
  k.box('portland', w / 2, bal.y - 0.14, 0.16, ww + 0.5, 0.12, 0.42, TRIM, 0.02);
  k.box('iron', w / 2, bal.y + 0.74, 0.33, ww + 0.44, 0.04, 0.04, 0x151617);
  for (let i = 0; i <= 8; i++) k.box('iron', w / 2 - (ww + 0.4) / 2 + ((ww + 0.4) * i) / 8, bal.y - 0.02, 0.33, 0.025, 0.76, 0.025, 0x151617);
  for (const x of joints) {
    const sh = order - 1.55 - y0;
    k.box('portland', x, y0, 0.2, 1.2, 0.38, 0.9, TRIM, 0.02);
    k.tube('portland', x, y0 + 0.38, 0.2, 0.5, 0.5, 0.12, TRIM, 20);
    k.tube('portland', x, y0 + 0.5, 0.2, 0.45, 0.39, sh, TRIM, 20);
    // A capital: an abacus on two scrolls.
    k.tube('portland', x, y0 + 0.5 + sh, 0.2, 0.41, 0.5, 0.16, TRIM, 20);
    for (const s of [-1, 1]) k.move(x + s * 0.44, y0 + 0.74 + sh, 0.28, () => k.tube('portland', 0, -0.17, 0, 0.13, 0.13, 0.34, TRIM, 12), 0, Math.PI / 2);
    k.box('portland', x, y0 + 0.86 + sh, 0.2, 1.16, 0.13, 0.92, TRIM, 0.02);
  }
  // The entablature and its cornice, on brackets.
  k.box('portland', w / 2, order - 0.56, 0.06, w, 0.56, 0.3, STONE);
  k.moulding('portland', 0, w, order - 0.6, 0.2, [[0, 0], [0.05, 0.02], [0.05, 0.1], [0, 0.12]], TRIM, first || last);
  cornice(k, 'portland', 0, w, order, TRIM, 'bracket', 1.7);

  // --- The attic: a square window, strips at the joints, a balustrade on top. ---
  const a0 = order + 0.62;
  const ah = Math.max(1.1, attic - a0 - 0.75);
  const aw = Math.min(1.2, w - 1.9);
  const sq: Opening = { x: w / 2 - aw / 2, y: a0 + 0.42, w: aw, h: Math.min(ah, 1.55) };
  wall(k, 'portland', 0, w, order + 0.5, attic, attic - a0 > 1.6 ? [sq] : [], STONE, 0.26);
  if (attic - a0 > 1.6) sash(k, sq, { ...win, panes: [2, 2], dress: 'key' }, r);
  for (const x of joints) k.box('portland', x, order + 0.62, 0.06, 0.72, attic - order - 0.62, 0.16, TRIM, 0.012);
  k.moulding('portland', 0, w, attic, 0.02, [[0, 0], [0.1, 0.03], [0.16, 0.1], [0.24, 0.13], [0.26, 0.22], [0, 0.26]], TRIM, first || last);
  for (const x of joints) {
    k.box('portland', x, attic + 0.26, 0.02, 0.5, 0.7, 0.4, TRIM, 0.02);
    k.ball('portland', x, attic + 1.2, 0.02, 0.2, TRIM, 1.25, 12);
    k.box('portland', x, attic + 0.96, 0.02, 0.3, 0.08, 0.3, TRIM);
  }
  k.box('portland', w / 2, attic + 0.82, 0.02, w - 0.5, 0.13, 0.3, TRIM, 0.02);
  const n = Math.max(3, Math.round((w - 0.6) / 0.36));
  for (let i = 0; i < n; i++) k.tube('portland', 0.3 + ((w - 0.6) * (i + 0.5)) / n, attic + 0.26, 0.02, 0.085, 0.06, 0.56, TRIM, 8);
  // Behind the balustrade, a lead flat back to the old roof line.
  k.box('lead', w / 2, attic + 0.2, -1.3, w + 0.4, 0.06, 2.6, 0x6d7173);
  if (middle) {
    // A flagstaff over the middle bay.
    k.tube('paint', w / 2, attic + 0.2, -0.5, 0.05, 0.035, 6.2, 0xe9e6dc, 10);
    k.ball('brass', w / 2, attic + 6.45, -0.5, 0.09, 0xcaa64a);
  }
}
