import * as THREE from 'three';
import type { Kit } from './kit';
import { DARK, cycle, whole } from './locked';

/**
 * GFX-MAP, step 476: a hired bicycle of the invented Crown company, standing where it was left (`hireBikes` in
 * `src/map/kerbThings.ts`) or lying there. A heavy thing to step through, violet, with fat tyres and a battery; along x.
 */
export const VIOLET = 0x5b3a9e;
const GILT = 0xd9a93a;
const CREAM = 0xe9e4d6;
/** The bicycle, and how it stands (on its stand, which is not quite long enough) or lies: out, up, and over (radians). */
export const HIRED = {
  plan: { ...whole({ paint: VIOLET, r: 0.33, t: 0.027, low: true, bars: 'up', saddle: DARK }), basket: false },
  up: { off: 0, up: 0.004, turn: 0.09 },
  down: { off: -0.45, up: 0.091, turn: 1.33 },
} as const;

function hired(k: Kit): void {
  cycle(k, HIRED.plan);
  // The one thick tube, with the battery on it, down to the cranks.
  k.rod('gloss', [0.36, 0.74, 0], [0.06, 0.34, 0], 0.045, VIOLET, 14);
  k.rod('gloss', [0.06, 0.34, 0], [-0.12, 0.3, 0], 0.045, VIOLET, 14);
  k.rod('gloss', [-0.1, 0.32, 0], [-0.2, 0.66, 0], 0.034, VIOLET, 12);
  k.rod('plastic', [0.27, 0.68, 0], [0.12, 0.48, 0], 0.052, 0x24262b, 12);
  // Full guards, cream; the back one carries the number and is closed at the side, to keep coats out.
  for (const x of [-0.52, 0.54]) k.add('plastic', new THREE.TorusGeometry(0.352, 0.02, 6, 20, 2.6).rotateZ(x < 0 ? 0.55 : 0.2).scale(1, 1, 2).translate(x, 0.33, 0), CREAM);
  for (const s of [-1, 1]) k.add('plastic', new THREE.CircleGeometry(0.3, 16, 0.35, 2.5).rotateY(s > 0 ? 0 : Math.PI).translate(-0.52, 0.36, s * 0.052), VIOLET);
  // The hub that does the work.
  k.rod('trim', [-0.52, 0.33, -0.05], [-0.52, 0.33, 0.05], 0.075, 0x2b2d31, 14);
  // A deep basket, and what the company says of itself on the front of it: a crown.
  k.box('plastic', 0.6, 0.76, 0, 0.27, 0.03, 0.34, 0x24262b, 0.008);
  for (const s of [-1, 1]) {
    k.box('plastic', 0.6, 0.78, s * 0.165, 0.27, 0.17, 0.014, 0x24262b, 0.005);
    k.box('plastic', 0.6 + s * 0.13, 0.78, 0, 0.014, 0.17, 0.33, 0x24262b, 0.005);
  }
  k.box('gloss', 0.741, 0.79, 0, 0.01, 0.14, 0.24, VIOLET, 0.004);
  k.box('gloss', 0.749, 0.82, 0, 0.008, 0.02, 0.13, GILT);
  k.fine(() => {
    for (const i of [-1, 0, 1]) k.add('gloss', new THREE.ConeGeometry(0.024, 0.06, 4).translate(0.749, 0.87, i * 0.045), GILT);
    // The box that lets it go for money, by the saddle, with its lamp; a lamp before, one behind.
    k.box('plastic', -0.4, 0.66, 0, 0.13, 0.09, 0.12, 0x24262b, 0.02);
    k.box('gloss', -0.4, 0.75, 0, 0.09, 0.006, 0.08, 0xf4f5f3);
    k.box('gloss', 0.752, 0.72, 0, 0.03, 0.045, 0.06, 0xf6f3e6, 0.008);
    k.box('plastic', 0.33, 1.05, 0, 0.05, 0.11, 0.09, 0x17181a, 0.01);
    k.rod('trim', [0.37, 0.72, 0.03], [0.32, 1.02, 0.07], 0.006, 0x17181a, 5);
  });
}

export const HIRE_MODELS: Record<string, (k: Kit) => void> = {
  hire_bike: (k) => {
    k.move(0, HIRED.up.up, HIRED.up.off, () => {
      hired(k);
      k.rod('iron', [-0.16, 0.27, 0.05], [-0.22, 0.02, 0.19], 0.012, 0x2b2d31, 8);
    }, 0, HIRED.up.turn);
  },
  // On its side, as the wind or somebody's opinion left it: on a pedal, a grip and the basket.
  hire_down: (k) => k.move(0, HIRED.down.up, HIRED.down.off, () => hired(k), 0, HIRED.down.turn),
};
