import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { hash01 } from '../map/geom2d';
import { KERB } from '../map/frontGrid';
import { downpipe, type Opening, sash, wall } from './facade';
import { halo } from './flood';
import type { Building } from './front';
import type { Kit } from './kit';
import { PICTURES, print } from './prints';

const IRON = 0x15171a;
/** What such doors are painted, long ago. (Step 448: none of them the red of the bricks.) */
const PAINTS = [0x2f5e48, 0x34475f, 0x3a3d42, 0x7c9088, 0x5f8098, 0xa89a78, 0x3f6a6a] as const;
const RETURN = 3.2;

/**
 * GFX-MAP, step 305: a building of one low storey with no shop: a garage, a store, a yard's end. Boarded doors on strap
 * hinges, a barred window, a coping, a lamp on a bracket.
 */
export function outhouse(k: Kit, w: number, b: Building): void {
  const top = b.h - KERB;
  const own = new Rng(Math.floor(hash01(b.a[0] * 3 + b.b[0], b.a[1] * 3 + b.b[1]) * 0x7fffffff) + 305);
  const paint = PAINTS[own.int(PAINTS.length)]!;
  const head = Math.min(2.3, top - 0.45);
  // From one end: a pair of garage doors where there is room, then a window, a small door, a window...
  const units: { kind: 'garage' | 'door' | 'window'; o: Opening }[] = [];
  const kinds = w >= 4.4 ? (['garage', 'window', 'door', 'window'] as const) : (['door', 'window'] as const);
  const wide = { garage: 2.5, door: 0.95, window: 1.1 };
  let used = 0;
  const picked: (keyof typeof wide)[] = [];
  for (let i = 0; ; i++) {
    const kind = kinds[i % kinds.length]!;
    if (used + wide[kind] + 0.9 > w - 0.3) break;
    picked.push(kind);
    used += wide[kind] + 0.9;
  }
  if (own.next() < 0.5) picked.reverse();
  const gap = (w - picked.reduce((s, q) => s + wide[q], 0)) / (picked.length + 1);
  let x = gap;
  for (const kind of picked) {
    units.push({ kind, o: kind === 'window' ? { x, y: 1.05, w: wide[kind], h: head - 1.05 } : { x, y: 0.03, w: wide[kind], h: head - 0.03 } });
    x += wide[kind] + gap;
  }
  wall(k, b.wall, 0, w, 0, top, units.map((u) => u.o), b.wallColor);
  // Its ends, no further back than it goes.
  const deep = Math.min(b.low ?? RETURN, RETURN);
  for (const [i, at] of [0.1, w - 0.1].entries()) {
    const d = Math.min(deep, b.over?.[i] ?? RETURN, b.returns?.[i] ?? RETURN);
    if (b.caps?.[i] && d > 0.05) k.box(b.wall, at, 0, -d / 2, 0.2, top, d, b.wallColor);
  }
  k.box(b.wall, w / 2, 0, 0.02, w, 0.28, 0.06, b.wallColor, 0.01);
  k.moulding('portland', -0.03, w + 0.03, top, 0, [[-0.4, 0], [0.06, 0], [0.07, 0.02], [0.07, 0.08], [-0.17, 0.13], [-0.42, 0.08]], 0xb9b2a4);
  for (const { kind, o } of units) {
    const mid = o.x + o.w / 2;
    // A lintel, and the sill or the step.
    k.box('portland', mid, o.y + o.h, 0.012, o.w + 0.36, 0.2, 0.05, 0xc4bcac, 0.01);
    if (kind === 'window') {
      k.box('portland', mid, o.y - 0.09, 0.03, o.w + 0.16, 0.09, 0.16, 0xc4bcac, 0.01);
      sash(k, o, { ...b.win, dress: 'plain', guard: false }, own);
      for (let i = 1; i < 7; i++) k.rod('iron', [o.x + (o.w * i) / 7, o.y, -0.03], [o.x + (o.w * i) / 7, o.y + o.h, -0.03], 0.011, IRON, 5);
      k.box('iron', mid, o.y + o.h / 2, -0.03, o.w, 0.035, 0.012, IRON);
      continue;
    }
    k.box('granite', mid, 0, 0.03, o.w + 0.1, 0.04, 0.3, 0x9c988f);
    const leaves = kind === 'garage' ? 2 : 1;
    const lw = o.w / leaves;
    for (let i = 0; i < leaves; i++) {
      const lx = o.x + lw * (i + 0.5);
      const hinge = leaves === 2 ? (i ? 1 : -1) : -1;
      k.box('gloss', lx, o.y + 0.03, -0.11, lw - 0.012, o.h - 0.03, 0.05, paint);
      for (const s of [-1, 1]) k.box('gloss', lx + s * (lw / 2 - 0.06), o.y + 0.03, -0.075, 0.1, o.h - 0.05, 0.03, paint, 0.006);
      for (const y of [0.12, o.h * 0.5, o.h - 0.16]) k.box('gloss', lx, o.y + y, -0.075, lw - 0.2, 0.11, 0.03, paint, 0.006);
      // Its boards, no two weathered alike and all paler at the foot, and the braces that keep it square.
      k.fine(() => {
        const n = Math.max(3, Math.round((lw - 0.2) / 0.13));
        const bw = (lw - 0.2) / n;
        for (let q = 0; q < n; q++) {
          const a = o.x + lw * i + 0.1 + q * bw;
          const tone = new THREE.Color(paint).multiplyScalar(0.8 + own.next() * 0.35);
          const [y0, y1, z] = [o.y + 0.05, o.y + o.h, -0.083];
          const foot = 0.2 + own.next() * 0.25;
          k.poly('gloss', [[a + 0.006, y0 + foot, z], [a + bw - 0.006, y0 + foot, z], [a + bw - 0.006, y1, z], [a + 0.006, y1, z]], tone.getHex());
          k.poly('gloss', [[a + 0.006, y0, z], [a + bw - 0.006, y0, z], [a + bw - 0.006, y0 + foot, z], [a + 0.006, y0 + foot, z]], tone.clone().lerp(new THREE.Color(0x8a8272), 0.35).getHex());
        }
      });
      for (const [y0, y1] of [[0.23, o.h * 0.5], [o.h * 0.5 + 0.11, o.h - 0.16]] as const) {
        // Up from the hinge, as they should.
        const [a, c] = [lx + hinge * (lw / 2 - 0.12), lx - hinge * (lw / 2 - 0.12)];
        const l: [number, number, number][] = [[a, o.y + y0, -0.066], [a - hinge * 0.13, o.y + y0, -0.066], [c, o.y + y1, -0.066], [c + hinge * 0.13, o.y + y1, -0.066]];
        k.poly('gloss', hinge < 0 ? l : l.reverse(), paint);
      }
      for (const y of [0.17, o.h - 0.11]) k.box('iron', lx + hinge * lw * 0.17, o.y + y, -0.055, lw * 0.62, 0.045, 0.012, IRON);
    }
    // The hasp and its padlock, or a knob.
    const hx = leaves === 2 ? mid : mid + lw * 0.36;
    k.box('iron', hx, 1.08, -0.05, 0.16, 0.045, 0.02, IRON);
    k.box('brass', hx, 0.99, -0.03, 0.06, 0.075, 0.03, 0xa8863c, 0.006);
  }
  between(k, w, units.map((u) => u.o), Math.round(Math.abs(b.a[0] * 7 + b.a[1] * 13)));
  // A bulkhead lamp over the first way in.
  const way = units.find((u) => u.kind !== 'window')?.o;
  if (way) {
    const lx = way.x + way.w / 2;
    const ly = way.y + way.h + 0.3;
    if (ly < top - 0.03) {
      k.box('iron', lx, ly - 0.07, 0.05, 0.22, 0.13, 0.07, IRON, 0.02);
      k.ball('lamp', lx, ly, 0.09, 0.05, 0xffd9a0, 1.2, 8);
      halo(k, lx, ly - 0.05, 0.05, w, top);
    }
  }
  downpipe(k, w - 0.13, 0, top - 0.02);
}

/** Step 535: on the wall between the openings: bills (step 486), or a meter in its box with a pipe to the ground, or nothing. */
function between(k: Kit, w: number, holes: readonly Opening[], seed: number): void {
  const O = GFX.outhouse;
  const l = [...holes].sort((p, q) => p.x - q.x);
  for (let i = 0; i <= l.length; i++) {
    // (Clear of the sills; and of the pipe at the end. Lintels are higher than all of it.)
    const x0 = i ? l[i - 1]!.x + l[i - 1]!.w + 0.12 : 0.15;
    const x1 = i < l.length ? l[i]!.x - 0.12 : w - 0.3;
    const roll = (salt: number): number => hash01(seed + i * 37, 535 + salt);
    if (roll(0) < O.bills) {
      const [bw, bh] = O.sheets[roll(1) < 0.5 || x1 - x0 < O.sheets[0]![0] ? 1 : 0]!;
      const n = Math.min(3, Math.floor((x1 - x0) / (bw + 0.02)));
      const from = x0 + ((x1 - x0) - n * (bw + 0.02)) * roll(2);
      const which = Math.floor(roll(3) * PICTURES.gig.length);
      for (let j = 0; j < n; j++)
        k.move(from + (j + 0.5) * (bw + 0.02), 1.02 + bh / 2 + roll(4 + j) * 0.03, 0.012 + (j % 2) * 0.002, () => print(k, 'gig', which, 0, 0, 0, bw, bh, 0, 0.72 + 0.25 * roll(8 + j), 'posted'), 0, 0, (roll(12 + j) - 0.5) * 0.025);
    } else if (roll(0) < O.bills + O.meters && x1 - x0 > 0.5) {
      const x = x0 + 0.23 + (x1 - x0 - 0.46) * roll(2);
      const c = [0xb9b4a6, 0x8d9694, 0x5d6a62][Math.floor(roll(3) * 3)]!;
      k.box('paint', x, 0.95, 0.07, 0.42, 0.56, 0.14, c, 0.012);
      k.fine(() => {
        k.box('paint', x, 1.0, 0.142, 0.35, 0.46, 0.006, new THREE.Color(c).multiplyScalar(0.86).getHex());
        k.box('iron', x + 0.12, 1.22, 0.148, 0.025, 0.05, 0.008, IRON);
        k.tube('paint', x - 0.1, 0, 0.05, 0.018, 0.018, 0.95, new THREE.Color(c).multiplyScalar(0.75).getHex(), 6);
      });
    }
  }
}
