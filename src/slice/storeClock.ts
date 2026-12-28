import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { GFX } from '../config';
import type { Building } from './front';
import { GROUND } from '../map/frontGrid';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 646: the great clock a department store hangs over the pavement, seen from the end of the street: a drum on
 * an iron arm, a dial to either side of it, a crown on top. No two of them agree.
 */
const [ENAMEL, GILT, IRON, DIAL, INK] = [0x1f3d31, 0xd0a648, 0x1a1c1e, 0xf6efdc, 0x1c1a1c];

/** Where along a front `w` m long, if this one has it. */
export function clockAt(w: number, b: Building): number | undefined {
  const C = GFX.storeClock;
  if (b.shop.goods !== 'counters' || b.shop.row || b.office || b.podium || b.sig || b.splay || b.low || b.h < C.tall || w < C.wide) return undefined;
  // Where a mark comes round every so many metres along the way the wall runs: so never two side by side.
  const from = (b.a[0] * (b.b[0] - b.a[0]) + b.a[1] * (b.b[1] - b.a[1])) / Math.hypot(b.b[0] - b.a[0], b.b[1] - b.a[1]) / C.every;
  if (Math.ceil(from) >= from + w / C.every) return undefined;
  // On the wall between two windows, not in front of one.
  const m = b.quoins || b.giant || b.grand ? 0.75 : 0.35;
  return m + ((w - m * 2) * Math.max(1, Math.floor(b.bays / 2))) / b.bays;
}

/** Its arm from the wall (z 0), its middle over (x, y); `n` says what time it thinks it is. */
export function storeClock(k: Kit, x: number, y: number, n: number): void {
  const [R, half, out] = [0.55, 0.14, 1.08];
  k.move(x, y, 0, () => {
    // The arm: a plate, two bars and a scroll between.
    k.box('iron', 0, 0.1, 0.03, 0.16, 0.95, 0.05, IRON);
    k.rod('iron', [0, 0.86, 0.04], [0, 0.86, out + 0.02], 0.026, IRON, 6);
    k.rod('iron', [0, 0.18, 0.04], [0, 0.18, out - R], 0.022, IRON, 6);
    k.fine(() => {
      k.add('iron', new THREE.TorusGeometry(0.17, 0.017, 5, 14, 5.2).rotateY(-Math.PI / 2).translate(0, 0.6, 0.27), IRON);
      k.add('iron', new THREE.TorusGeometry(0.085, 0.014, 5, 10, 5).rotateY(Math.PI / 2).translate(0, 0.33, 0.14), IRON);
      k.ball('brass', 0, 0.86, out + 0.06, 0.04, GILT, 1, 8);
    });
    k.move(0, 0.18, out, () => {
      k.rod('iron', [0, R, 0], [0, R + 0.17, 0], 0.03, IRON, 6);
      k.twice(true, (lite) => {
        const round = lite ? 12 : 24;
        k.add('paint', new THREE.CylinderGeometry(R, R, half * 2, round, 1, true).rotateZ(Math.PI / 2), ENAMEL);
        for (const s of [-1, 1]) k.add('brass', new THREE.TorusGeometry(R - 0.005, 0.032, lite ? 4 : 6, round).rotateY(Math.PI / 2).translate(s * half, 0, 0), GILT);
      });
      for (const s of [-1, 1]) k.move(s * (half + 0.004), 0, 0, () => {
        k.add('shop', new THREE.CircleGeometry(R - 0.02, 24), DIAL, (p) => 1.04 - 0.24 * (Math.hypot(p.x, p.y) / R) ** 2);
        const bar = (a: number, r0: number, r1: number, t: number, c: number, up: number, tip = t): void => {
          const at = (of: number, d: number): [number, number, number] => {
            const r = (of * R) / 0.47;
            return [Math.sin(a) * r + Math.cos(a) * d, Math.cos(a) * r - Math.sin(a) * d, up];
          };
          k.poly('shop', [at(r0, -t), at(r0, t), at(r1, tip), at(r1, -tip)], c);
        };
        k.fine(() => { for (let i = 0; i < 60; i++) if (i % 5) bar((i / 30) * Math.PI, 0.405, 0.42, 0.0025, INK, 0.003); });
        for (let i = 0; i < 12; i++) bar((i / 6) * Math.PI, i % 3 ? 0.34 : 0.3, 0.42, i % 3 ? 0.009 : 0.016, INK, 0.003);
        // Both dials say the same; it is the next shop's clock that does not.
        const t = hash01(n, 647) * 12;
        bar((t / 6) * Math.PI, -0.07, 0.24, 0.016, INK, 0.008, 0.006);
        bar((t % 1) * Math.PI * 2, -0.09, 0.37, 0.011, INK, 0.012, 0.004);
        k.add('shop', new THREE.CircleGeometry(0.03, 8).translate(0, 0, 0.015), 0x8a6a2a);
      }, (s * Math.PI) / 2);
      // A drop under it, and the crown.
      k.tube('brass', 0, -R - 0.09, 0, 0.03, 0.075, 0.08, GILT, 8);
      k.ball('brass', 0, -R - 0.12, 0, 0.042, GILT, 1.2, 8);
      k.move(0, R + 0.17, 0, () => {
        k.tube('brass', 0, 0, 0, 0.13, 0.15, 0.07, GILT, 12);
        k.ball('paint', 0, 0.08, 0, 0.125, 0x7a1626, 0.9, 10);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const [px, pz] = [Math.cos(a) * 0.145, Math.sin(a) * 0.145];
          k.rod('brass', [px, 0.06, pz], [px * 1.1, 0.17, pz * 1.1], 0.016, GILT, 4);
          k.fine(() => k.ball('brass', px * 1.12, 0.185, pz * 1.12, 0.022, GILT, 1, 6));
        }
        k.ball('brass', 0, 0.215, 0, 0.034, GILT, 1, 6);
      });
    });
  });
}
/** The clock of this front, if it has one. */
export function clockOver(k: Kit, w: number, b: Building): void {
  const x = clockAt(w, b);
  if (x !== undefined) storeClock(k, x, GROUND + GFX.storeClock.up, Math.round(b.a[0] * 7 + b.a[1] * 13));
}
