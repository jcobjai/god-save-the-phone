import * as THREE from 'three';
import { GFX } from '../config';
import { hash01 } from '../map/geom2d';
import type { Building } from './front';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 116: the great fronts are lit from below at night: a lamp on the shop's cornice before each pier. A sheet
 * before the wall that multiplies what is drawn there, as a shop's light on the pavement does (`spill.ts`; it is of the
 * same material, so it goes with the day and costs no draw).
 */
export interface FloodRule {
  /** How wide a beam is at its lamp (m), and how much wider for each metre up. */
  beam: number;
  spread: number;
  /** How far up it is half as bright (m). */
  half: number;
}

const GRAND: ReadonlySet<string> = new Set(['counters', 'theatre', 'bank', 'hotel']);

/** Is this front one that is lit? */
export function floodlit(b: Building): boolean {
  if (b.lit !== undefined) return b.lit;
  if (b.podium || b.office || b.shop.id === 'side') return false;
  if (b.giant || (b.grand && b.grand !== 'plain') || GRAND.has(b.shop.goods)) return true;
  return b.wall === 'portland' && b.h > GFX.flood.tall && hash01(b.a[0] + b.b[0], b.a[1] + b.b[1]) < GFX.flood.share;
}

/** How bright (0..1) at `x` along the wall, `y` over the lamps, which stand at `at`; `top`: where the light ends. */
export function floodAt(x: number, y: number, at: readonly number[], top: number, rule: FloodRule): number {
  if (y >= top) return 0;
  const wide = rule.beam + rule.spread * y;
  let sum = 0;
  for (const p of at) sum += Math.exp(-(((x - p) / wide) ** 2));
  const end = Math.min(1, (top - y) / (top * 0.3));
  // (At the very foot the beam has not reached the wall yet.)
  return Math.min(1, (sum * end * Math.min(1, 0.35 + y * 1.6)) / (1 + (y / rule.half) ** 1.5));
}

const FOOT = 4.05;
/** What marks such a sheet to its material: its uv is how far along its front it is, and that front's length and this much. */
const MARK = 2;

/** Step 301: where along its front the line of sight through the sheet at `x` meets the wall; `along`, `into`: how the sight goes, along the wall and into it. The material's sum (`softDisc.ts`). */
export const onWall = (x: number, along: number, into: number): number => x + (GFX.flood.out * along) / into;

/** For a front `w` long whose wall ends `eaves` m up, with a lamp at each of `at`. */
export function flood(k: Kit, w: number, eaves: number, at: readonly number[]): void {
  const rule = GFX.flood;
  const high = eaves - 0.1 - FOOT;
  if (high < 3) return;
  const [nx, ny] = [Math.min(24, Math.max(6, (at.length - 1) * 5)), 7];
  const g = new THREE.PlaneGeometry(1, 1, nx, ny);
  const p = g.getAttribute('position');
  // Close rows low down, where it changes fast.
  for (let i = 0; i < p.count; i++) p.setXYZ(i, (p.getX(i) + 0.5) * w, FOOT + (p.getY(i) + 0.5) ** 1.7 * high, rule.out);
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), w + MARK);
  k.add('spill', g, rule.color, (v) => rule.power * floodAt(v.x, v.y - FOOT, at, high, rule));
  k.fine(() => {
    for (const x of at) {
      k.box('iron', x, FOOT - 0.1, 0.3, 0.2, 0.1, 0.14, 0x1a1b1d);
      k.box('lamp', x, FOOT, 0.3, 0.15, 0.012, 0.09, rule.color);
    }
  });
}

/** What a lamp by a door lights (step 119): the wall round it, `y` m up at `x`, within a front `w` long, and the pavement under it. `panes`: windows, which have a light of their own (step 381). */
export function halo(k: Kit, x: number, y: number, z: number, w: number, top = 3.84, panes: readonly { x: number; y: number; w: number; h: number }[] = []): void {
  const { reach, power, core } = GFX.porch;
  const { color } = GFX.porch;
  const fall = (d: number): number => {
    const t = d / reach;
    return t >= 1 ? 0 : (power * (1 - t * t) ** 2) / (1 + 5 * t * t);
  };
  // Step 521: and right by it, where it all but touches the wall, a hot spot.
  const hot = (d: number): number => fall(d) + core.power * Math.exp(-((d / core.wide) ** 2));
  const [x0, x1] = [Math.max(0, x - reach), Math.min(w, x + reach)];
  const [y0, y1] = [0.02, Math.min(top, y + reach)];
  // Cut where a window's edges are, and finely near the lamp.
  const cuts = (a: number, b: number, mid: number, at: readonly number[]): number[] => {
    const all = [a, b, ...[...core.cuts.flatMap((v) => [mid - v * reach, mid + v * reach]), ...at].filter((v) => v > a && v < b)].sort((p, q) => p - q);
    return all.filter((v, i) => i === 0 || v - all[i - 1]! > 1e-4);
  };
  // Step 494: and each one's sill, which lies face up under the street lamps already.
  const { side, deep } = GFX.porch.sill;
  const pale = panes.flatMap((o) => [o, { x: o.x - side, y: o.y - deep, w: o.w + side * 2, h: deep }]);
  const near = pale.filter((o) => o.x < x1 && o.x + o.w > x0);
  const [xs, ys] = [cuts(x0, x1, x, near.flatMap((o) => [o.x, o.x + o.w])), cuts(y0, y1, y, near.flatMap((o) => [o.y, o.y + o.h]))];
  const [pos, share]: [number[], number[]] = [[], []];
  for (let i = 0; i + 1 < xs.length; i++)
    for (let j = 0; j + 1 < ys.length; j++) {
      const [a, b, c, d] = [xs[i]!, xs[i + 1]!, ys[j]!, ys[j + 1]!];
      pos.push(a, c, z, b, c, z, b, d, z, a, c, z, b, d, z, a, d, z);
      const [mx, my] = [(a + b) / 2, (c + d) / 2];
      const s = near.some((o) => mx > o.x && mx < o.x + o.w && my > o.y && my < o.y + o.h) ? GFX.porch.pane : 1;
      for (let q = 0; q < 6; q++) share.push(s);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  let i = 0;
  k.add('spill', g, color, (v) => share[i++]! * hot(Math.hypot(v.x - x, v.y - y)));
  // On the ground it is as far round as it is up the wall.
  k.add('spill', new THREE.PlaneGeometry(reach * 2, reach, 8, 4).rotateX(-Math.PI / 2).translate(x, GFX.spill.up, reach / 2), color, (v) => 0.8 * fall(Math.hypot(v.x - x, v.z - 0.3)));
}
