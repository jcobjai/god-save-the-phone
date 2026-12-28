import * as THREE from 'three';
import { GFX } from '../config';
import { archBand, archWindow, panelDoor } from './gothic';
import type { Kit } from './kit';
import { inRing } from './over';
import { quoins } from './quoins';

/**
 * GFX-MAP, step 343: the tower of the old church in the Wardour Street gardens: stock brick with stone at the corners, a
 * belfry with louvres, and over it the odd lead cupola it is known by, two barrels laid across each other with a clock in
 * each of the four ends.
 */
const STONE = 0xe4dac4;
const STONE_DARK = 0xcfc3a8;
const LEAD = 0x6c7674;
const GILT = 0xd8b35a;

export interface SteepleAt {
  x: number;
  z: number;
  /** Along its north side, west to east (unit), and its size (m). */
  u: readonly [number, number];
  L: number;
  W: number;
  /** The church it belongs to. */
  ring: readonly number[];
}

/** Where it stands: on the part of the church that stands out to the west. Null on a map without the church. */
export function steepleAt(walls: readonly { ring: readonly number[]; y0: number }[]): SteepleAt | null {
  const { from, to, deep } = GFX.steeple;
  const L = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const u = [(to[0] - from[0]) / L, (to[1] - from[1]) / L] as const;
  const [x, z] = [from[0] + (u[0] * L) / 2 - (u[1] * deep) / 2, from[1] + (u[1] * L) / 2 + (u[0] * deep) / 2];
  const own = walls.find((w) => w.y0 < 1 && inRing(w.ring, x, z) && w.ring.some((v, i) => i % 2 === 0 && Math.hypot(v - from[0], w.ring[i + 1]! - from[1]) < 0.3));
  return own ? { x, z, u, L, W: deep, ring: own.ring } : null;
}

/** x along it (the hall is at +x), z across, y 0 the ground; the materials of a clock's face and of leaded windows, dark and lit. */
export function steeple(k: Kit, L: number, W: number, { clock, dim, lit }: { clock: string; dim: string; lit: string }): void {
  const P = GFX.steeple.proud;
  const [w, d] = [L + P * 2, W + P * 2];
  const { shaft, belfry } = GFX.steeple;
  k.box('granite', 0, -0.2, 0, w + 0.2, 0.95, d + 0.2, 0xb9b4aa);
  k.box('brickStock', 0, 0.7, 0, w, belfry - 0.7, d, 0xffffff);
  const course = (y: number, h: number, out: number, color = STONE): void => k.box('portland', 0, y, 0, w + out * 2, h, d + out * 2, color);
  course(0.75, 0.18, 0.07, STONE_DARK);
  course(5.6, 0.32, 0.08);
  course(shaft - 0.4, 0.4, 0.1);
  course(shaft, 0.14, 0.2);
  // Stone at the corners, long and short.
  quoins(k, { x: [-w / 2, w / 2], z: [-d / 2, d / 2], y: [0.93, belfry - 0.4] }, [STONE, STONE_DARK], (y) => Math.abs(y - 5.7) < 0.4 || Math.abs(y - shaft) < 0.5);
  // Its four sides: 0 west (the way in), 1 south, 2 the hall's, 3 north.
  const faces = [[-w / 2, 0, -Math.PI / 2, d], [0, d / 2, 0, w], [w / 2, 0, Math.PI / 2, d], [0, -d / 2, Math.PI, w]] as const;
  for (const [i, [x, z, yaw, wide]] of faces.entries())
    k.move(x, 0, z, () => {
      if (i === 0) {
        // Two steps, a pair of doors, a light over them under a round arch.
        k.box('granite', 0, 0, 0.45, 3.4, 0.16, 0.9, 0xb9b4aa);
        k.box('granite', 0, 0.16, 0.3, 2.8, 0.16, 0.6, 0xc4bfb4);
        k.move(0, 0.32, 0.02, () => {
          panelDoor(k, { w: 1.9, h: 2.5, color: 0x2a3a30 });
          k.add(lit, new THREE.CircleGeometry(0.95, 20, 0, Math.PI).translate(0, 2.55, 0.04));
          for (const a of [1, 2, 3]) k.rod('iron', [0, 2.55, 0.06], [Math.cos((a * Math.PI) / 4) * 0.95, 2.55 + Math.sin((a * Math.PI) / 4) * 0.95, 0.06], 0.02, 0x22282a, 5);
          k.box('portland', 0, 2.47, 0.08, 1.9, 0.12, 0.16, STONE);
          archBand(k, 1.9, 2.55, 'round', 0.34, 0, 0.22, STONE);
          k.box('portland', 0, 3.42, 0.14, 0.36, 0.52, 0.28, STONE_DARK);
        });
        archWindow(k, { x: 0, y: 6.9, w: 1.5, h: 2.9, head: 'round', glass: lit, stone: STONE, uprights: 2 });
      } else if (i !== 2) {
        k.move(0, 0.95, 0.01, () => panelDoor(k, { w: 1.1, h: 2.2, color: 0x2a3a30 }));
        k.box('portland', 0, 3.15, 0.08, 1.6, 0.24, 0.2, STONE);
        archWindow(k, { x: 0, y: 6.9, w: 1.5, h: 2.9, head: 'round', glass: dim, stone: STONE, uprights: 2 });
      }
      // The belfry: a round-headed opening with louvres, a flat pier each side of it.
      const [y, ow, oh] = [shaft + 1, 1.9, 2.5];
      const hole = new THREE.Shape().moveTo(-ow / 2, 0).lineTo(ow / 2, 0).lineTo(ow / 2, oh);
      hole.absarc(0, oh, ow / 2, 0, Math.PI, false);
      k.add('room', new THREE.ShapeGeometry(hole, 12).translate(0, y, 0.02), 0x14181a);
      for (let q = 0; q < 11; q++) {
        const up = 0.12 + q * 0.3;
        const half = up < oh ? ow / 2 : Math.sqrt(Math.max(0, (ow / 2) ** 2 - (up - oh) ** 2));
        if (half > 0.2) k.move(0, y + up, 0.07, () => k.box('lead', 0, -0.015, 0, half * 2, 0.03, 0.3, 0x59605f), 0, 0.65);
      }
      k.add('portland', new THREE.RingGeometry(ow / 2, ow / 2 + 0.26, 20, 1, 0, Math.PI).translate(0, y + oh, 0.1), STONE);
      k.box('portland', 0, y + oh + ow / 2 - 0.02, 0.09, 0.34, 0.5, 0.2, STONE_DARK);
      for (const s of [-1, 1]) {
        k.box('portland', s * (ow / 2 + 0.13), y, 0.05, 0.26, oh, 0.12, STONE);
        k.box('portland', s * (ow / 2 + 0.13), y + oh - 0.12, 0.08, 0.36, 0.16, 0.18, STONE);
        k.box('portland', s * (wide / 2 - 1.05), shaft + 0.2, 0.05, 0.62, belfry - shaft - 0.9, 0.14, STONE);
        k.box('portland', s * (wide / 2 - 1.05), belfry - 0.9, 0.08, 0.76, 0.22, 0.2, STONE);
      }
      k.box('portland', 0, y - 0.2, 0.1, ow + 0.8, 0.2, 0.26, STONE);
    }, yaw);
  // The cornice, a blocking course, an urn at each corner.
  course(belfry - 0.68, 0.36, 0.06);
  course(belfry - 0.32, 0.14, 0.2);
  course(belfry - 0.18, 0.18, 0.38);
  course(belfry, 0.7, -0.15, STONE_DARK);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.move(sx * (w / 2 - 0.55), belfry + 0.7, sz * (d / 2 - 0.55), () => {
    k.box('portland', 0, 0, 0, 0.5, 0.35, 0.5, STONE);
    k.tube('portland', 0, 0.35, 0, 0.1, 0.24, 0.42, STONE, 12);
    k.ball('portland', 0, 0.86, 0, 0.22, STONE, 1.25, 10);
  });
  // The cupola: a square skirt of lead drawn in, two barrels across each other, a clock in every end, a ball and a vane.
  const top = belfry + 0.7;
  k.add('lead', new THREE.CylinderGeometry(1.75 * Math.SQRT2, 2.45 * Math.SQRT2, 1.1, 4, 1).rotateY(Math.PI / 4).translate(0, top + 0.55, 0), LEAD);
  const [r, half, mid] = [1.45, 2.05, top + 2.5];
  const barrel = (): THREE.BufferGeometry => new THREE.LatheGeometry([[0, -half], [r, -half], [r + 0.12, -half + 0.12], [r + 0.3, -half * 0.5], [r + 0.38, 0], [r + 0.3, half * 0.5], [r + 0.12, half - 0.12], [r, half], [0, half]].map(([x, y]) => new THREE.Vector2(x, y)), k.lean ? 20 : 32);
  k.add('lead', barrel().rotateZ(Math.PI / 2).translate(0, mid, 0), LEAD);
  k.add('lead', barrel().rotateX(Math.PI / 2).translate(0, mid, 0), LEAD);
  for (let q = 0; q < 4; q++)
    k.move(0, mid, 0, () => {
      k.add('portland', new THREE.TorusGeometry(1.24, 0.11, 6, 32).translate(0, 0, half + 0.03), STONE);
      k.add(clock, new THREE.CircleGeometry(1.2, 32).translate(0, 0, half + 0.05));
    }, (q * Math.PI) / 2);
  k.add('lead', new THREE.ConeGeometry(0.95, 1.3, 16).translate(0, mid + r + 0.85, 0), LEAD);
  k.ball('brass', 0, mid + r + 1.7, 0, 0.26, GILT, 1, 12);
  k.rod('iron', [0, mid + r + 1.7, 0], [0, mid + r + 3.3, 0], 0.035, 0x22282a, 6);
  k.box('brass', 0.12, mid + r + 2.7, 0, 1.1, 0.07, 0.03, GILT);
  k.box('brass', -0.42, mid + r + 2.55, 0, 0.3, 0.36, 0.03, GILT);
}
