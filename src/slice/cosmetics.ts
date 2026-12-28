import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 573: what beauty shops and the scent counters of department stores sell, near enough to be told apart
 * through a window: scent in four bottles, some of it already gone; lipsticks cut aslant; palettes open at their mirror.
 */
const GILT = 0xd6b060;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.68 + 0.24 * Math.max(0, n.y) + 0.24 * Math.max(0, n.z) - 0.08 * Math.abs(n.x);
export const FLACONS = 4;
const pale = (c: number): number => new THREE.Color(c).lerp(new THREE.Color(0xffffff), 0.62).getHex();
/** A column of `n` sides, flat to the front, `deep` as thick as it is wide. */
const post = (r0: number, r1: number, h: number, n: number, deep: number): THREE.BufferGeometry =>
  new THREE.CylinderGeometry(r1, r0, h, n, 1, true, Math.PI / n).scale(1, 1, deep).translate(0, h / 2, 0);

/** The `i`th bottle, `h` m tall with its stopper, its foot at (x, y, z), of what is that colour. */
export function flacon(k: Kit, i: number, x: number, y: number, z: number, color: number, h: number): void {
  const add = (g: THREE.BufferGeometry, up: number, c: number): void => k.add('shop', g.toNonIndexed().translate(x, y + up, z), c, lit);
  const kind = ((i % FLACONS) + FLACONS) % FLACONS;
  if (kind === 1) {
    // Round, cut in facets, a crown for a stopper.
    const R = h * 0.34;
    add(new THREE.CylinderGeometry(R, R, 0.034, 9, 1, true, Math.PI / 9).rotateX(Math.PI / 2), R * 0.94, color);
    add(new THREE.CircleGeometry(R * 0.8, 9).translate(0, 0, 0.018), R * 0.94, pale(color));
    add(post(R * 0.26, R * 0.5, h * 0.2, 5, 0.8), R * 1.8, GILT);
    return;
  }
  const [r, n, deep, body] = ([[h * 0.42, 4, 0.6, 0.66], [], [h * 0.2, 6, 1, 0.72], [h * 0.4, 4, 0.5, 0.5]] as const)[kind] as readonly [number, number, number, number];
  const full = h * body * (0.55 + 0.1 * (i % 5));
  add(post(r * (kind === 3 ? 1.12 : 1), r, full, n, deep), 0, color);
  add(post(r, r * (kind === 3 ? 0.62 : 0.98), h * body - full, n, deep), full, pale(color));
  if (n === 4) add(post(r * (kind === 3 ? 0.62 : 0.98), r * 0.3, h * 0.06, n, deep), h * body, pale(color));
  // The stopper: a cap, or cut to a point.
  add(post(r * 0.36, r * (kind === 3 ? 0.62 : 0.36), h * 0.16, 4, 1), h * (body + 0.05), GILT);
  if (kind !== 2) add(post(r * (kind === 3 ? 0.62 : 0.36), 0.001, h * 0.07, 4, 1), h * (body + 0.21), GILT);
}

/** One wound out of its case. */
export function lipstick(k: Kit, x: number, y: number, z: number, color: number): void {
  k.add('shop', post(0.02, 0.02, 0.05, 6, 1).translate(x, y, z), 0x1c1a1e, lit);
  k.add('shop', post(0.017, 0.017, 0.035, 6, 1).translate(x, y + 0.05, z), GILT, lit);
  const g = new THREE.CylinderGeometry(0.013, 0.013, 0.05, 6, 1).translate(0, 0.025, 0);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.04) p.setY(i, 0.043 + p.getX(i) * 0.95);
  g.computeVertexNormals();
  k.add('shop', g.translate(x, y + 0.085, z), color, lit);
}

/** Open, leaning back on its hinge: four colours, and whoever looks at them. */
export function palette(k: Kit, x: number, y: number, z: number, tints: readonly number[]): void {
  k.box('shop', x, y, z, 0.13, 0.014, 0.07, 0x1c1a1e);
  for (let i = 0; i < 4; i++) k.add('shop', new THREE.PlaneGeometry(0.024, 0.045).rotateX(-Math.PI / 2).translate(x - 0.045 + i * 0.03, y + 0.0155, z), tints[i % tints.length]!);
  k.move(x, y + 0.012, z - 0.034, () => {
    k.add('shop', new THREE.PlaneGeometry(0.13, 0.08).translate(0, 0.04, 0), 0x1c1a1e);
    k.add('shop', new THREE.PlaneGeometry(0.112, 0.062).translate(0, 0.04, 0.002), 0xdfe9ee, (p) => 0.75 + p.y * 3);
  }, 0, -0.35);
}
