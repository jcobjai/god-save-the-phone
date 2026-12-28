import * as THREE from 'three';
import { OVER_STREET } from '../config';
import type { Wire } from '../map/overStreet';
import { Kit } from './kit';
import type { MergePlan } from './merge';
import type { Piece } from './signature';

type P = readonly [number, number];

/** A crown, and a telephone, as flat shapes in a circle of radius 1: colour by name. */
export const DEVICES: readonly (readonly (readonly ['gilt' | 'cream' | 'field', readonly P[]])[])[] = [
  [
    ['gilt', [[-0.8, -0.62], [0.8, -0.62], [0.8, -0.36], [-0.8, -0.36]]],
    ...[-0.56, 0, 0.56].flatMap((x) => {
      const h = x ? 0.42 : 0.72;
      return [['gilt', [[x - 0.28, -0.24], [x + 0.28, -0.24], [x, h]]], ['cream', [[x - 0.1, h], [x, h - 0.1], [x + 0.1, h], [x, h + 0.12]]]] as const;
    }),
  ],
  [
    ['gilt', [[-0.48, -0.86], [0.48, -0.86], [0.48, 0.86], [-0.48, 0.86]]],
    ['field', [[-0.38, -0.6], [0.38, -0.6], [0.38, 0.68], [-0.38, 0.68]]],
    ['cream', [[-0.13, -0.77], [0.13, -0.77], [0.13, -0.69], [-0.13, -0.69]]],
  ],
];

/**
 * GFX-MAP, step 371: a wire of flags and lamps, along x from 0 to `span`, its ends at height 0: swallow-tailed, red and navy in
 * turn, each with a crown or a telephone in gilt, swaying up and down the street.
 */
export function stringOf(k: Kit, span: number, turn = 0): void {
  const O = OVER_STREET;
  const F = O.flag;
  const at = (x: number): number => -O.sag * span * 4 * (x / span) * (1 - x / span);
  const n = 16;
  for (let i = 0; i < n; i++) k.rod('iron', [(span * i) / n, at((span * i) / n), 0], [(span * (i + 1)) / n, at((span * (i + 1)) / n), 0], 0.014, 0x1c1d20, 4);
  // An eye in a plate on either wall.
  for (const x of [0.03, span - 0.03]) k.box('iron', x, -0.16, 0, 0.06, 0.32, 0.32, 0x26282c, 0.01);
  const many = Math.floor((span - 1.6) / F.every);
  const from = (span - (many - 1) * F.every) / 2;
  const w = F.wide / 2;
  for (let i = 0; i < many; i++) {
    const x = from + i * F.every;
    const top = at(x) - 0.03;
    const field = F.colours[(i + turn) % F.colours.length]!;
    const colours = { gilt: F.gilt, cream: F.cream, field };
    k.swinging(top, () => {
      // Three breadths of cloth, bellied; the ends of its tail to the sides.
      const xs = [-w, -w / 3, w / 3, w];
      const belly = [0.05, -0.03, 0.04, -0.05];
      for (let q = 0; q < 3; q++) {
        const foot = (j: number): number => top - F.deep + F.tail * (1 - Math.abs(xs[j]!) / w);
        k.poly('swing', [[x + xs[q]!, top, 0], [x + xs[q]!, foot(q), belly[q]!], [x + xs[q + 1]!, foot(q + 1), belly[q + 1]!], [x + xs[q + 1]!, top, 0]], field);
      }
      for (const s of [1, -1]) {
        const z = s * 0.045;
        const face = (l: readonly P[], c: number, lift = 0): void => {
          const points = l.map(([a, b]): [number, number, number] => [x + a, b, z + s * lift]);
          k.poly('swing', s > 0 ? points : points.reverse(), c);
        };
        face([[-w, top - 0.1], [w, top - 0.1], [w, top - 0.03], [-w, top - 0.03]], F.gilt);
        const r = w * 0.76;
        const mid = top - F.deep * 0.47;
        DEVICES[(i + turn) % 2]!.forEach(([c, l], j) => face(l.map(([a, b]) => [a * r, mid + b * r] as const), colours[c], j * 0.002));
      }
    }, true);
    // A lamp between it and the next.
    if (i + 1 < many) {
      const u = x + F.every / 2;
      k.tube('iron', u, at(u) - 0.13, 0, 0.035, 0.026, 0.12, 0x1c1d20, 6);
      k.ball('festoon', u, at(u) - 0.21, 0, 0.12, O.bulb, 1.1, 8);
    }
  }
}

/** All of them, each a piece of its own, drawn from far down the street. */
export function buildStrings(wires: readonly Wire[], kerb: number, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece[] {
  return wires.map(({ a, b }, i) => {
    const k = new Kit();
    const span = Math.hypot(b[0] - a[0], b[1] - a[1]);
    k.move(a[0], kerb + OVER_STREET.up, a[1], () => stringOf(k, span, i), -Math.atan2(b[1] - a[1], b[0] - a[0]));
    const group = k.build(mats, plan);
    group.name = `string_${i}`;
    return { id: `string${i}`, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, group, see: OVER_STREET.see };
  });
}
