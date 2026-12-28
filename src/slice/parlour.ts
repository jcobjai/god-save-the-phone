import * as THREE from 'three';
import type { Kit } from './kit';

/** GFX-MAP, step 595: a tattooist's furniture: a mechanic's chest of drawers along the back wall, inks in bottles, a padded couch. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const INKS = [0xc9303a, 0x2f6a8a, 0x3a7a4a, 0xd8a83a, 0x2a2a30, 0x8a3a7a, 0xe07a2a, 0x5ab0b8] as const;
const [STEEL, DARK, WHITE] = [0xb0b5b9, 0x1b1a1e, 0xe9e6de];
const lift = (shade: Shade): Shade => (p, n) => shade(p, n) * (0.66 + 0.34 * Math.max(0, n.y) + 0.3 * Math.max(0, n.z));

/** From x0 to x1, its middle at z, 0.36 deep: drawers in columns, each with a rail to pull, on a dark foot, a steel top. */
export function chest(k: Kit, shade: Shade, x0: number, x1: number, z: number, paint: number): void {
  const s = lift(shade);
  const [w, m, f] = [x1 - x0, (x0 + x1) / 2, z + 0.18];
  k.box('shop', m, 0, z - 0.02, w, 0.1, 0.32, DARK, 0, s);
  k.box('shop', m, 0.1, z, w, 0.76, 0.36, new THREE.Color(paint).multiplyScalar(0.5).getHex(), 0, s);
  k.box('shop', m, 0.86, z, w + 0.04, 0.03, 0.42, STEEL, 0, s);
  const n = Math.max(1, Math.round(w / 0.62));
  const each = w / n;
  for (let i = 0; i < n; i++) {
    let y = 0.115;
    // Deep ones below, shallow above.
    for (const h of [0.24, 0.2, 0.15, 0.12]) {
      const cx = x0 + (i + 0.5) * each;
      k.box('shop', cx, y, f, each - 0.022, h - 0.012, 0.018, paint, 0, s);
      k.fine(() => k.box('shop', cx, y + h - 0.045, f + 0.018, Math.min(0.34, each - 0.12), 0.014, 0.014, STEEL, 0, s));
      y += h;
    }
  }
}

/** `n` bottles of ink on y, the first at x; round, a paper label, a pointed cap. */
export function inks(k: Kit, shade: Shade, x: number, y: number, z: number, n: number, first = 0): void {
  for (let i = 0; i < n; i++) {
    const [px, c] = [x + i * 0.075, INKS[(i * 5 + first) % INKS.length]!];
    const round: Shade = (p, q) => shade(p, q) * (0.6 + 0.45 * Math.max(0, q.z) + 0.15 * q.x);
    k.add('shop', new THREE.CylinderGeometry(0.027, 0.029, 0.11, 8, 1, true).translate(px, y + 0.055, z), c, round);
    k.fine(() => {
      k.add('shop', new THREE.CylinderGeometry(0.0295, 0.0295, 0.045, 5, 1, true, -1.1, 2.2).translate(px, y + 0.05, z), WHITE, round);
      k.add('shop', new THREE.CylinderGeometry(0.006, 0.024, 0.04, 6, 1, true).translate(px, y + 0.13, z), DARK, round);
    });
  }
}

/** Boxes of gloves, a roll of paper, a steriliser with its little lamp: `at` along the chest's top. */
export function onTop(k: Kit, shade: Shade, at: number, x: number, y: number, z: number): void {
  const s = lift(shade);
  if (at === 0) {
    for (let i = 0; i < 3; i++) {
      k.box('shop', x, y + i * 0.085, z, 0.25, 0.08, 0.13, [0x3a6a9a, WHITE, 0x2a2a30][i]!, 0, s);
      k.fine(() => k.add('shop', new THREE.CircleGeometry(0.04, 10).scale(1.4, 0.55, 1).translate(x, y + i * 0.085 + 0.04, z + 0.067), i === 1 ? 0x2a2a30 : WHITE, shade));
    }
  } else if (at === 1) {
    k.box('shop', x, y, z, 0.4, 0.26, 0.28, 0xd0d4d6, 0, s);
    k.box('shop', x - 0.05, y + 0.04, z + 0.14, 0.26, 0.18, 0.01, 0x24282c, 0, s);
    k.fine(() => {
      k.box('shop', x - 0.05, y + 0.12, z + 0.155, 0.2, 0.014, 0.014, STEEL, 0, s);
      for (const [i, c] of [0x5affa0, 0xff5a4a].entries()) k.box('bulb', x + 0.14, y + 0.17 - i * 0.05, z + 0.142, 0.02, 0.02, 0.006, c);
    });
  } else {
    k.add('shop', new THREE.CylinderGeometry(0.07, 0.07, 0.24, 10).translate(x, y + 0.12, z), WHITE, s);
    k.add('shop', new THREE.CylinderGeometry(0.012, 0.012, 0.31, 5).translate(x, y + 0.155, z), STEEL, s);
  }
}

/** Padded in dark red-brown hide, quilted across; its head to −x. */
export function couch(k: Kit, shade: Shade, x: number, z: number): void {
  const hide = 0x4a2226;
  const s = lift(shade);
  /** A pad of rolls side by side along x, from 0 to `long`. */
  const pad = (long: number, wide: number, rolls: number): void => {
    const top: THREE.Vector3[] = [];
    const n = rolls * 4;
    for (let i = 0; i <= n; i++) top.push(new THREE.Vector3((long * i) / n, 0.075 + 0.028 * Math.abs(Math.sin((i / 4) * Math.PI)) ** 0.6, 0));
    const at: number[] = [];
    for (let i = 0; i < n; i++) {
      const [a, b] = [top[i]!, top[i + 1]!];
      const [h, o] = [wide / 2, wide / 2 - 0.03];
      // The top, and its two edges rolled over.
      for (const [za, ya, zb, yb] of [[-o, 0, o, 0], [o, 0, h, 0.04], [h, 0.04, h, 9], [-h, 0.04, -o, 0], [-h, 9, -h, 0.04]] as const) {
        const y = (v: THREE.Vector3, d: number): number => (d === 9 ? 0 : v.y - d);
        at.push(a.x, y(a, ya), za, a.x, y(a, yb), zb, b.x, y(b, yb), zb, a.x, y(a, ya), za, b.x, y(b, yb), zb, b.x, y(b, ya), za);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    k.add('shop', g, hide, (p, q) => {
      const roll = Math.abs(Math.sin((p.x / long) * rolls * Math.PI)) ** 0.6;
      return shade(p, q) * (0.55 + 0.75 * roll) * (p.y < 0.02 ? 0.55 : 1) * (0.85 + 0.35 * Math.max(0, q.y));
    });
    k.box('shop', long / 2, -0.03, 0, long, 0.03, wide - 0.06, 0x2a2c30, 0, s);
  };
  k.move(x - 0.55, 0.56, z, () => pad(1.12, 0.58, 6));
  k.move(x - 0.57, 0.6, z, () => pad(0.7, 0.54, 4), 0, 0, Math.PI - 0.8 + Math.PI);
  k.box('shop', x + 0.2, 0.668, z, 0.62, 0.004, 0.42, WHITE, 0, shade);
  k.tube('shop', x, 0.1, z, 0.05, 0.06, 0.43, STEEL, 12, true);
  k.tube('shop', x, 0, z, 0.34, 0.26, 0.1, 0x4a4e52, 16);
  k.fine(() => k.rod('shop', [x + 0.05, 0.3, z + 0.05], [x + 0.32, 0.26, z + 0.3], 0.012, STEEL, 5));
}
