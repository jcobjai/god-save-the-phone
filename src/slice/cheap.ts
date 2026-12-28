import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { packets } from './packets';

/** GFX-MAP, step 645: what a value shop is full of: pails one in another, striped balls, and a counter hung with the last things one might want. */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
/** Light from over the street's side, a little from the right. */
const lit = (a: number, up: number): number => 0.5 + 0.42 * Math.max(0, Math.cos(a) * 0.35 + Math.sin(a) * 0.94) * Math.sqrt(1 - up * up) + 0.3 * Math.max(0, up);

/** The half towards the street of rings of radius, height and colour, lit by the way each side faces. */
function round(o: Faces, x: number, z: number, rings: readonly (readonly [r: number, y: number, c: number])[], n: number): void {
  const at = (a: number, r: number, y: number): number[] => [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
  for (let j = 1; j < rings.length; j++) {
    const [[r0, y0], [r1, y1, c]] = [rings[j - 1]!, rings[j]!];
    const up = Math.max(-1, Math.min(1, (r0 - r1) / Math.hypot(r0 - r1, y1 - y0)));
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI, ((i + 1) / n) * Math.PI];
      const [p, q] = [col(c, lit(a, up)), col(c, lit(b, up))];
      o.tri(at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), p, q, q);
      if (r1 > 0) o.tri(at(a, r0, y0), at(b, r1, y1), at(a, r1, y1), p, q, p);
    }
  }
}

/** Pails (or tubs, without a handle) one in another, `R` at the rim and `h` tall, each `apart` over the last. */
export function pail(k: Kit, x: number, y: number, z: number, R: number, h: number, colors: readonly number[], apart: number, handle = true): void {
  const o = new Faces();
  const n = 6;
  colors.forEach((c, i) => {
    const last = i === colors.length - 1;
    const foot = y + i * apart;
    const [r, top] = [R * 0.72, foot + h];
    // Of those further up only what stands out of the one below is made.
    const from = i ? (h - apart) / h : 0;
    round(o, x, z, [[r + (R - r) * from, foot + h * from, c], [R * 0.97, top - 0.022, c], [R * 1.05, top - 0.022, c], [R * 1.05, top, c]], n);
    const ring = (r0: number, y0: number, t: THREE.Color): void => {
      for (let j = 0; j < 8; j++) {
        const [a, b] = [(j / 8) * Math.PI * 2, ((j + 1) / 8) * Math.PI * 2];
        o.tri([x, y0, z], [x + Math.cos(a) * r0, y0, z + Math.sin(a) * r0], [x + Math.cos(b) * r0, y0, z + Math.sin(b) * r0], t);
      }
    };
    // The dark of its inside, and under the lowest its foot, for one that hangs.
    if (last) ring(R, top - 0.006, col(c, 0.34));
    if (!i && handle) ring(r, foot + 0.001, col(c, 0.42));
  });
  o.put(k);
  if (!handle) return;
  const top = y + (colors.length - 1) * apart + h;
  k.fine(() => k.add('shop', new THREE.TorusGeometry(R * 0.98, 0.004, 3, 8, Math.PI).rotateX(-0.5).translate(x, top - 0.012, z), 0xc8ccd0));
}

/** For the seaside: six stripes, every other one white, and a cap. Its middle at (x, y, z). */
export function beachBall(k: Kit, x: number, y: number, z: number, R: number, color: number, lean = 0.5): void {
  const o = new Faces();
  const [n, m] = [12, 5];
  const p = (i: number, j: number): THREE.Vector3 => {
    const [a, b] = [(i / n) * Math.PI * 2, (j / m) * Math.PI];
    return new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)).applyAxisAngle(new THREE.Vector3(0.6, 0, 0.8), lean);
  };
  const by = (v: THREE.Vector3): number => 0.5 + 0.3 * Math.max(0, v.y) + 0.34 * Math.max(0, v.z);
  const at = (v: THREE.Vector3): number[] => [x + v.x * R, y + v.y * R, z + v.z * R];
  for (let i = 0; i < n; i++) {
    const c = (i >> 1) % 2 ? 0xf4f0e6 : color;
    for (let j = 0; j < m; j++) {
      // (Nobody sees the back of it.)
      if (p(i + 0.5, j + 0.5).z < -0.3) continue;
      const [a, b, d, e] = [p(i, j), p(i + 1, j), p(i, j + 1), p(i + 1, j + 1)];
      if (j > 0) o.tri(at(a), at(b), at(e), col(c, by(a)), col(c, by(b)), col(c, by(e)));
      if (j < m - 1) o.tri(at(a), at(e), at(d), col(c, by(a)), col(c, by(e)), col(c, by(d)));
    }
  }
  o.put(k);
}

/** Its foot's middle at (x, z), `w` long, its front to the street: slats, a band with the shop's colours, two rows of packets on hooks. */
export function bargainCounter(k: Kit, shade: Shade, x: number, z: number, w: number, color: number, n: number): void {
  k.box('shop', x, 0, z, w, 0.9, 0.5, color, 0, shade);
  k.box('shop', x, 0.9, z, w + 0.06, 0.04, 0.56, 0xf0eee8, 0, shade);
  const f = z + 0.25;
  const by = shade(new THREE.Vector3(x, 0.5, f), new THREE.Vector3(0, 0, 1));
  const o = new Faces();
  o.quad(x - w / 2, 0, x + w / 2, 0.1, f + 0.002, col(0x24262a, by));
  for (let i = 0; i < 6; i++) o.quad(x - w / 2, 0.19 + i * 0.105, x + w / 2, 0.203 + i * 0.105, f + 0.002, col(color, by * 0.45));
  o.quad(x - w / 2, 0.81, x + w / 2, 0.9, f + 0.003, col(0xf2d23a, by));
  o.quad(x - w / 2, 0.8, x + w / 2, 0.812, f + 0.004, col(0xd8322a, by));
  o.put(k);
  const most = Math.floor((w - 0.1) / 0.17);
  k.fine(() => {
    for (const [row, y] of [0.47, 0.17].entries()) for (let i = 0; i < most; i++) {
      if ((i * 3 + row + n) % 5 === 4) continue;
      packets(k, shade, n + (i >> 1) * 3 + row * 5, x - (most * 0.17) / 2 + i * 0.17 + 0.02, y, f + 0.022, 0.13, 0.23, 0.03, 1, 0.13, 'bargain');
    }
  });
}
