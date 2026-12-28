import * as THREE from 'three';
import { GFX, SCAFFOLD } from '../config';
import { hash01 } from '../map/geom2d';
import { polesOf } from '../map/scaffolds';
import type { NavData } from '../map/types';
import { Kit } from './kit';
import type { MergePlan } from './merge';
import { face } from './props';
import type { Piece } from './signature';
import { wrapPicture } from './wrapPicture';

type V3 = [number, number, number];
type SignMaker = (text: string, board: number, ink: number, serif: boolean) => string;
const S = SCAFFOLD;
const POLE = 0x9aa0a2;
const BOARD = 0xb09468;

/** How many lifts a wall `high` m tall has over the way under. */
export const liftsOf = (high: number): number => Math.max(1, Math.floor((high - S.under - S.deck) / S.lift));
const clothOf = (seed: number): (typeof S.cloths)[number] => S.cloths[Math.floor(hash01(seed, 1) * S.cloths.length)]!;
/** Has the `i`-th bay of the `j`-th lift nothing hung before it? */
export const openBay = (seed: number, i: number, j: number): boolean => hash01(seed, 100 + i * 11 + j) < clothOf(seed).gaps;

/**
 * GFX-MAP, step 377: scaffolding on a house, x from 0 to `span` along its wall and z out from it: poles on the pavement in
 * yellow sleeves, a boarded way over the heads of the people with lamps under it, lifts of boards up the house behind netting
 * or sheets, ladders, and on some a chute for the rubbish.
 */
export function scaffoldOf(k: Kit, span: number, high: number, bays: number, seed: number, sign: SignMaker): void {
  k.lean = true;
  const roll = (n: number): number => hash01(seed, n);
  const [near, out] = [S.inner, S.outer];
  const step = span / bays;
  const lifts = liftsOf(high);
  const top = S.deck + lifts * S.lift;
  const cloth = clothOf(seed);
  const mid = (near + out) / 2;
  const xs = Array.from({ length: bays + 1 }, (_, i) => i * step);
  xs.forEach((x, i) => {
    for (const z of [near, out]) {
      k.rod('chrome', [x, 0.05, z], [x, z === out ? top + 1.15 + roll(20 + i) * 0.5 : top - 0.1, z], 0.027, POLE, 12);
      k.box('timber', x, 0, z, 0.34, 0.04, 0.22, 0x8a7050);
      k.box('iron', x, 0.04, z, 0.15, 0.012, 0.15, 0x54585a);
      // A sleeve to be seen by, banded.
      k.rod('plastic', [x, 0.1, z], [x, 2.1, z], 0.05, S.sleeve, 12);
      k.fine(() => {
        for (const y of [0.5, 1.1, 1.7]) k.rod('plastic', [x, y, z], [x, y + 0.14, z], 0.053, 0x1b1b1d, 12);
      });
    }
    // Ties across, their ends every one a different length, and a slant on every other bay.
    for (let j = 0; j <= lifts; j++) k.rod('chrome', [x, S.deck + j * S.lift - 0.1, near - 0.3], [x, S.deck + j * S.lift - 0.1, out + (j ? 0.12 + roll(40 + i * 7 + j) * 0.22 : 0.1)], 0.026, POLE, 8);
    if (i < bays && i % 2 === 0) for (let j = 0; j < lifts; j++) k.rod('chrome', [x, S.deck + j * S.lift, out + 0.05], [x + step, S.deck + (j + 1) * S.lift, out + 0.05], 0.025, POLE, 8);
  });
  for (let j = 0; j <= lifts; j++) {
    const y = S.deck + j * S.lift;
    for (const z of [near, out]) k.rod('chrome', [-0.25, y - 0.14, z], [span + 0.25, y - 0.14, z], 0.026, POLE, 8);
    for (const up of [0.55, 1.05]) k.rod('chrome', [-0.2, y + up, out], [span + 0.2, y + up, out], 0.026, POLE, 8);
    for (let b = 0; b < 4; b++) k.box('timber', span / 2 + (roll(60 + j * 5 + b) - 0.5) * 0.16, y - 0.06, near + 0.14 + b * ((out - near - 0.28) / 3), span + 0.2, 0.04, 0.24, new THREE.Color(BOARD).multiplyScalar(0.85 + roll(70 + j * 5 + b) * 0.25).getHex());
    k.box('timber', span / 2, y - 0.02, out - 0.05, span, 0.2, 0.03, 0xc0a476);
  }
  // The way under: a ceiling of ply, painted boards along its edge, and a lamp to each bay.
  k.box('paint', span / 2, S.deck - 0.2, mid, span + 0.3, 0.03, out - near + 0.24, 0xd9d2c0);
  k.box('paint', span / 2, S.deck - 0.36, out + 0.14, span + 0.36, 0.78, 0.035, S.board);
  for (const y of [S.deck - 0.36, S.deck + 0.37]) k.box('paint', span / 2, y, out + 0.15, span + 0.38, 0.05, 0.05, S.gilt);
  for (const x of [-0.17, span + 0.17]) k.box('paint', x, S.deck - 0.36, mid, 0.035, 0.78, out - near + 0.28, S.board);
  const said = GFX.site.notices[Math.floor(roll(2) * GFX.site.notices.length)]!;
  const wide = Math.min(span * 0.7, 4.4);
  const tall = (wide * GFX.merge.signs.h) / GFX.merge.signs.w;
  k.box('paint', span / 2, S.deck - tall / 2 - 0.005, out + 0.152, wide + 0.07, tall + 0.07, 0.016, S.gilt);
  k.sheet(sign(said, S.board, S.gilt, true), span / 2, S.deck + 0.03 - tall / 2, out + 0.164, wide, tall);
  for (let i = 0; i < bays; i++) {
    k.box('iron', (i + 0.5) * step, S.deck - 0.27, mid, 0.2, 0.07, 0.12, 0x2a2c2e);
    k.ball('festoon', (i + 0.5) * step, S.deck - 0.31, mid, 0.075, 0xffe2b0, 0.7, 8);
  }
  // Netting or sheets on the outside and round both ends, tied at the lifts and bellied between.
  // Step 412: a printed one has the house on it, `n` times over so that it comes out in whole windows, and a piece more round each end.
  const [low, high1] = [S.deck + 0.42, S.deck + lifts * S.lift - 0.02];
  const n = Math.max(1, Math.round(span / ((high1 - low) * S.picture)));
  const panel = (at: (u: number, y: number, o: number) => V3, j: number, i: number): void => {
    if (openBay(seed, i, j)) return;
    const [y0, y1] = [S.deck + j * S.lift + (j ? 0.03 : 0.42), S.deck + (j + 1) * S.lift - 0.02];
    const belly = 0.04 + roll(200 + i * 11 + j) * 0.08;
    const tone = new THREE.Color(cloth.color).multiplyScalar(0.88 + roll(300 + i * 11 + j) * 0.18).getHex();
    // Tied at its corners, and hanging in creases between.
    const [across, down] = [5, 3];
    const point = (u: number, v: number): V3 => {
      const held = u % across === 0 || v % down === 0;
      const crease = (roll(500 + i * 97 + j * 31 + u * 7 + v) - 0.5) * 0.03 + (u % 2 ? 0.008 : -0.008);
      return at(u / across, y0 + ((y1 - y0) * v) / down, held ? (u % across && v % down === 0 ? 0.012 * (u % 2) : 0) : belly * Math.sin((Math.PI * u) / across) + crease);
    };
    for (let u = 0; u < across; u++)
      for (let v = 0; v < down; v++) {
        const [a, b, c, d] = [point(u, v), point(u + 1, v), point(u + 1, v + 1), point(u, v + 1)];
        const own = (p: V3, s: number, h: number): [number, number] => cloth.print === undefined ? [0, s % across === 0 || h % down === 0 ? 0 : S.stir * Math.sin((Math.PI * s) / across)]
          : [((i === 90 ? p[0] + p[2] - out - 0.09 : i === 91 ? p[0] - p[2] + out + 0.09 : (i + s / across) * step) / span) * n, (p[1] - low) / (high1 - low)];
        const [A, B, C, D] = [own(a, u, v), own(b, u + 1, v), own(c, u + 1, v + 1), own(d, u, v + 1)];
        for (const [t, uv] of ((u + v) % 2 ? [[[a, b, c], [A, B, C]], [[a, c, d], [A, C, D]]] : [[[a, b, d], [A, B, D]], [[b, c, d], [B, C, D]]]) as [V3[], [number, number][]][])
          if (cloth.print === undefined) k.flying(() => k.poly('blown', t, tone, uv), i < 90);
          else k.poly(`wrap${cloth.print}`, t, tone, uv);
      }
  };
  for (let j = 0; j < lifts; j++) {
    for (let i = 0; i < bays; i++) panel((u, y, o) => [(i + u) * step, y, out + 0.09 + o], j, i);
    panel((u, y, o) => [-0.09 - o, y, near + u * (out - near + 0.09)], j, 90);
    panel((u, y, o) => [span + 0.09 + o, y, out + 0.09 - u * (out - near + 0.09)], j, 91);
  }
  // A ladder out of the top, and one up from the way under.
  const ladder = (x: number, y0: number, y1: number, z0: number, z1: number): void => {
    for (const e of [-0.2, 0.2]) k.rod('timber', [x + e, y0, z0], [x + e, y1, z1], 0.028, 0xc9a86a, 8);
    k.fine(() => {
      const n = Math.floor((y1 - y0) / 0.3);
      for (let i = 1; i < n; i++) k.rod('timber', [x - 0.2, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n], [x + 0.2, y0 + ((y1 - y0) * i) / n, z0 + ((z1 - z0) * i) / n], 0.016, 0xc9a86a, 6);
    });
  };
  ladder(step * 0.6, top - S.lift, top + 1.3, mid - 0.2, mid + 0.25);
  if (roll(3) > S.chutes) return;
  // The chute: tubs one in the next, down the end of it to the boards over the way.
  const cx = span - step * 0.4;
  for (let y = S.deck + 0.55; y < top + 0.4; y += 0.85) {
    k.tube('plastic', cx, y, out + 0.42, 0.2, 0.3, 0.8, S.sleeve, 14);
    k.tube('plastic', cx, y + 0.72, out + 0.42, 0.325, 0.325, 0.08, 0xc99a14, 14);
    k.rod('iron', [cx - 0.33, y + 0.76, out + 0.42], [cx - 0.33, y + 0.76, out], 0.015, 0x54585a, 6);
  }
}

/** All of them, each a piece of its own. */
export function buildScaffolds(nav: NavData, mats: Map<string, THREE.Material>, sign: SignMaker, plan?: MergePlan): Piece[] {
  if (typeof document !== 'undefined')
    S.cloths.forEach(({ print }) => {
      if (print === undefined) return;
      const m = mats.get(face(mats, `wrap${print}`, 1024, 1280, (g, w, h) => wrapPicture(g, w, h, print))) as THREE.MeshStandardMaterial;
      m.map!.wrapS = THREE.RepeatWrapping;
      m.map!.anisotropy = 8;
      m.roughness = 0.8;
    });
  return (nav.scaffolds ?? []).map((s, i) => {
    const k = new Kit();
    const span = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    k.move(s.a[0], nav.kerbHeight, s.a[1], () => scaffoldOf(k, span, s.h - nav.kerbHeight, polesOf(s).bays, i + 1, sign), -Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0]));
    const group = k.build(mats, plan);
    group.name = `scaffold_${i}`;
    return { id: `scaffold${i}`, x: (s.a[0] + s.b[0]) / 2, z: (s.a[1] + s.b[1]) / 2, group, see: S.see };
  });
}
