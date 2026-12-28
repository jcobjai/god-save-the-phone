import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 588: what lies on a tailor's shelves (149 of them on the two maps), a hundred plain boxes until now. A shelf's
 * length at a time: folded lengths of plain cloth, their edges showing; of striped; of checked; and bolts, their ends to the room.
 */
export const LENGTHS = ['plain', 'bolts', 'striped', 'checked'] as const;
/** How long a place on the shelf is (m). */
export const PER = 0.42;

type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const WHITE = new THREE.Color(0xe9e2d2);
const mix = (c: number, t: number): number => new THREE.Color(c).lerp(WHITE, t).getHex();
const dark = (c: number, t: number): number => new THREE.Color(c).multiplyScalar(t).getHex();

/** What lies at x (its middle), on y, the shelf's middle at z; `n` picks; the two cloths' colours, the lower one's first. */
export function lengthsOf(k: Kit, shade: Shade, n: number, x: number, y: number, z: number, low: number, high: number): void {
  const what = LENGTHS[((n % LENGTHS.length) + LENGTHS.length) % LENGTHS.length]!;
  k.afar(() => {
    k.box('shop', x, y, z, 0.36, 0.13, 0.28, low, 0, shade);
    k.box('shop', x, y + 0.13, z, 0.33, 0.11, 0.28, high, 0, shade);
  });
  k.fine(() => {
    const front = (x0: number, x1: number, y0: number, y1: number, c: number, out = 0.002): void => k.poly('shop', [[x0, y0, z + 0.14 + out], [x1, y0, z + 0.14 + out], [x1, y1, z + 0.14 + out], [x0, y1, z + 0.14 + out]], c);
    if (what === 'bolts') {
      // Three below and two between them; the card they are wound on, and the last turn of the cloth.
      for (let i = 0; i < 5; i++) {
        const [R, top] = [0.064, i > 2];
        const [px, py, c] = [x + (top ? i - 3.5 : i - 1) * 0.131, y + R + (top ? 0.112 : 0), i % 2 ? high : low];
        k.add('shop', new THREE.CylinderGeometry(R, R, 0.28, 6, 1, true).rotateX(Math.PI / 2).translate(px, py, z), c, (p, q) => shade(p, q) * (0.62 + 0.5 * Math.max(0, q.y)));
        k.add('shop', new THREE.RingGeometry(0.02, R, 6, 1).translate(px, py, z + 0.14), mix(c, 0.12), shade);
        k.add('shop', new THREE.CircleGeometry(0.02, 5).translate(px, py, z + 0.139), 0xc9ab78, shade);
      }
      return;
    }
    let foot = y;
    for (const [i, [c, wide, tall]] of ([[low, 0.38, 0.125], [high, 0.35, 0.105]] as const).entries()) {
      const [x0, x1] = [x + (i ? 0.008 : 0) - wide / 2, x + (i ? 0.008 : 0) + wide / 2];
      k.box('shop', (x0 + x1) / 2, foot, z, wide, tall, 0.28, c, 0, (p, q) => shade(p, q) * (0.78 + 0.3 * Math.max(0, q.y)));
      if (what === 'plain') {
        // The folds, one over the other, and light on each.
        for (let f = 1; f < 4; f++) {
          const at = foot + (tall * f) / 4;
          front(x0, x1, at - 0.004, at + 0.002, dark(c, 0.4));
          front(x0, x1, at + 0.002, at + 0.008, mix(c, 0.12));
        }
      } else {
        const pale = mix(c, what === 'striped' ? 0.24 : 0.15);
        const every = what === 'striped' ? 0.042 : 0.076;
        for (let s = x0 + every / 2; s < x1; s += every) front(s - (what === 'striped' ? 0.0022 : 0.005), s + (what === 'striped' ? 0.0022 : 0.005), foot, foot + tall, pale);
        if (what === 'checked') for (const h of [0.25, 0.75]) front(x0, x1, foot + tall * h - 0.005, foot + tall * h + 0.005, pale, 0.003);
        front(x0, x1, foot + tall * 0.5 - 0.003, foot + tall * 0.5 + 0.002, dark(c, 0.4), 0.004);
      }
      // Its ticket, on a string, on one of the two.
      if ((n >> 2) % 2 === i) front(x1 - 0.085, x1 - 0.04, foot + 0.015, foot + 0.075, 0xcfc6b0, 0.006);
      foot += tall;
    }
  });
}
