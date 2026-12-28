import * as THREE from 'three';
import { GFX } from '../config';
import { shutterOf } from './shutter';
import type { Kit } from './kit';
import type { ShopSpec } from './shops';
import { lookOf } from './dining';
import { barGlow } from './taproom';

/**
 * GFX-MAP, step 109: what a lit shop throws on the pavement at night. A sheet over the paving that multiplies what is
 * drawn there (the `spill` material), so that the slabs, their joints and the wet stay in it.
 */
export interface SpillRule {
  /** How far out from the glass it reaches (m). */
  out: number;
  /** How much wider it is to each side for each metre out. */
  spread: number;
  /** How soft its sides are at the glass (m). */
  soft: number;
}

/** How bright (0..1) at `x` along the front and `z` out from it, with glass from `x0` to `x1`. */
export function spillAt(x: number, z: number, x0: number, x1: number, rule: SpillRule): number {
  if (z >= rule.out) return 0;
  const edge = rule.soft + rule.spread * z;
  const side = (d: number): number => {
    const t = Math.min(1, Math.max(0, 0.5 + (d / edge) * 0.5));
    return t * t * (3 - 2 * t);
  };
  const far = z / rule.out;
  return (side(x - x0) * side(x1 - x) * (1 - far) * (1 - far * 0.4)) / (1 + far * 1.2);
}

/** Its colour; null where no lamp is lit. */
export function spillColor(s: ShopSpec): number | null {
  if (s.goods === 'boarded' || s.goods === 'none') return null;
  if (s.goods === 'bar') return barGlow(lookOf(s.sign));
  // The lamps', and something of the walls'.
  const wall = new THREE.Color(s.room ?? GFX.spill.lamp);
  wall.multiplyScalar(1 / Math.max(0.05, wall.r, wall.g, wall.b));
  return new THREE.Color(GFX.spill.lamp).lerp(wall, GFX.spill.wall).getHex();
}

/** The sheet, for glass from `x0` to `x1`. */
export function spill(k: Kit, x0: number, x1: number, s: ShopSpec): void {
  const c = spillColor(s);
  if (c === null) return;
  const rule = GFX.spill;
  const [nx, nz] = [Math.min(12, Math.max(5, Math.round((x1 - x0) / 0.9))), 6];
  const g = new THREE.PlaneGeometry(1, 1, nx, nz);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const z = (0.5 - p.getY(i)) ** 1.4 * rule.out;
    const edge = rule.soft + rule.spread * z;
    p.setXYZ(i, x0 - edge + (p.getX(i) + 0.5) * (x1 - x0 + edge * 2), rule.up, z);
  }
  // Step 411: gone once its shutter is down (step 466: a grille's too, the lamps being off).
  k.add(shutterOf(s) ? 'spillDay' : 'spill', g, c, (v) => spillAt(v.x, v.z, x0, x1, rule));
}

/**
 * Step 129: the same light on whoever stands at its window, as soft lamps along the glass for `lampPicture`: x, z of each,
 * how far it goes, and its red, green and blue. For a front from `a` to `b` with the street on its left; null if unlit.
 */
export function shopLights(a: readonly [number, number], b: readonly [number, number], s: ShopSpec): { at: number[]; reach: number[]; level: number[] } | null {
  const c = spillColor(s);
  if (c === null) return null;
  const P = GFX.spill.people;
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [tx, tz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const n = Math.max(1, Math.round(long / P.every));
  const color = new THREE.Color(c).multiplyScalar(P.level).toArray();
  const out: { at: number[]; reach: number[]; level: number[] } = { at: [], reach: [], level: [] };
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * long;
    out.at.push(a[0] + tx * t - tz * P.out, a[1] + tz * t + tx * P.out);
    out.reach.push(P.reach);
    out.level.push(...color);
  }
  return out;
}
