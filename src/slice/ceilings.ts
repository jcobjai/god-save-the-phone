import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 650: what is overhead. From the saddle one looks up into a shop, and every ceiling was one flat colour that met
 * the walls in a line. Coffers with a gilt edge where money is spent, a cove with the light hidden in it where one is looked
 * at closely, a duct and a track where clothes are, and tiles in a grid, one missing, where everything is cheap.
 */
export type Overhead = 'coffers' | 'cove' | 'duct' | 'grid';
export const OVERHEAD: Partial<Record<string, Overhead>> = {
  counters: 'coffers', jewels: 'coffers', tailor: 'coffers', glasses: 'cove', beauty: 'cove', rails: 'duct', shoes: 'cove', piles: 'grid', wash: 'grid',
};
const TOP = 3.095;
const GILT = 0xd6b060;

export interface Overroom { x0: number; x1: number; depth: number; open: readonly [boolean, boolean] }

/** `wall`: the colour of the room; `look`: whose it is. */
export function ceiling(k: Kit, q: Overroom, goods: string, wall: number, look: number): void {
  const kind = OVERHEAD[goods];
  if (!kind || q.depth < 1.6) return;
  const o = new Faces();
  const glow = new Faces();
  const [z0, z1] = [-0.12, -q.depth];
  const white = new THREE.Color(wall).lerp(new THREE.Color(0xfff8ea), 0.55).getHex();
  /** Flat, seen from below. */
  const under = (x0: number, za: number, x1: number, zb: number, y: number, a: THREE.Color, b = a): void => {
    o.tri([x0, y, za], [x0, y, zb], [x1, y, zb], a, b, b);
    o.tri([x0, y, za], [x1, y, zb], [x1, y, za], a, b, a);
  };
  /** Along the three walls: from `out` off the wall at height `y` to the next, one strip for each pair. */
  const round = (f: Faces, line: readonly (readonly [out: number, y: number])[], tones: readonly (readonly [number, number])[]): void => {
    for (let i = 1; i < line.length; i++) {
      const [[d0, y0], [d1, y1]] = [line[i - 1]!, line[i]!];
      const [c0, c1] = [col(tones[i - 1]![0], tones[i - 1]![1]), col(tones[i - 1]![0], tones[i - 1]![1] * 1.1)];
      const run = (a: number[], b: number[], c: number[], d: number[]): void => {
        f.tri(a, b, c, c0, c0, c1);
        f.tri(a, c, d, c0, c1, c1);
      };
      const [l0, l1] = [q.open[0] ? 0 : d0, q.open[0] ? 0 : d1];
      const [r0, r1] = [q.open[1] ? 0 : d0, q.open[1] ? 0 : d1];
      run([q.x0 + l0, y0, z1 + d0], [q.x1 - r0, y0, z1 + d0], [q.x1 - r1, y1, z1 + d1], [q.x0 + l1, y1, z1 + d1]);
      if (!q.open[0]) run([q.x0 + d0, y0, z0], [q.x0 + d0, y0, z1 + d0], [q.x0 + d1, y1, z1 + d1], [q.x0 + d1, y1, z0]);
      if (!q.open[1]) run([q.x1 - d0, y0, z1 + d0], [q.x1 - d0, y0, z0], [q.x1 - d1, y1, z0], [q.x1 - d1, y1, z1 + d1]);
    }
  };
  const w = q.x1 - q.x0;
  if (kind === 'coffers') {
    round(o, [[0.012, 2.86], [0.012, 2.89], [0.05, 2.95], [0.05, 2.98], [0.15, 3.06], [0.15, TOP]], [[GILT, 0.95], [white, 0.7], [white, 0.95], [white, 0.82], [white, 1]]);
    const [nx, nz] = [Math.max(2, Math.min(5, Math.round((w - 0.4) / 1.5))), Math.max(1, Math.min(3, Math.round((q.depth - 0.4) / 1.4)))];
    const [ex, ez] = [(w - 0.4) / nx, (q.depth - 0.45) / nz];
    // Each is a hollow: its near side dark, its far side light, the field deeper than the beams about it.
    const field = new THREE.Color(wall).lerp(new THREE.Color(0xfff8ea), 0.2).getHex();
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [a, b] = [q.x0 + 0.2 + i * ex + 0.11, q.x0 + 0.2 + (i + 1) * ex - 0.11];
      const [c, d] = [z0 - 0.08 - j * ez - 0.1, z0 - 0.08 - (j + 1) * ez + 0.1];
      under(a, c, b, d, TOP - 0.002, col(GILT, 0.9));
      under(a + 0.025, c - 0.025, b - 0.025, d + 0.025, TOP - 0.004, col(field, 0.5), col(field, 0.72));
      under(a + 0.1, c - 0.1, b - 0.1, d + 0.04, TOP - 0.006, col(field, 0.78), col(field, 0.92));
    }
  } else if (kind === 'cove') {
    // A shelf round the walls, and light from behind it on the ceiling.
    round(o, [[0.004, 2.8], [0.16, 2.86], [0.16, 2.93], [0.12, 2.93]], [[white, 0.72], [white, 0.98], [white, 0.8]]);
    round(glow, [[0.02, 2.94], [0.02, 3.05], [0.1, 3.088]], [[0xffe6bc, 0.9], [0xffe6bc, 0.86]]);
    round(o, [[0.1, 3.089], [0.55, 3.091]], [[new THREE.Color(white).lerp(new THREE.Color(0xffe6bc), 0.5).getHex(), 0.92]]);
  } else if (kind === 'duct') {
    round(o, [[0.006, 2.99], [0.05, 3.03], [0.05, TOP]], [[white, 0.72], [white, 0.95]]);
    // A round duct from side to side, its joints and its mouths; and before it a track with lamps on the clothes.
    const z = -Math.min(q.depth - 0.9, 1.75);
    const [y, R, n] = [2.9, 0.15, k.lean ? 8 : 14];
    const steel = [0xb8bcbe, 0x34383c, 0xd8d4c8][Math.floor(hash01(look, 650) * 3)]!;
    const ring = (x: number, r: number, i: number): number[] => {
      const a = (i / n) * Math.PI * 2;
      return [x, y + Math.sin(a) * r, z + Math.cos(a) * r];
    };
    const tone = (i: number, by: number): THREE.Color => col(steel, by * (0.62 + 0.3 * Math.max(0, Math.cos((i / n) * Math.PI * 2)) + 0.12 * Math.max(0, -Math.sin((i / n) * Math.PI * 2))));
    const pipe = (a: number, b: number, r: number, by: number): void => {
      for (let i = 0; i < n; i++) {
        o.tri(ring(a, r, i), ring(b, r, i + 1), ring(b, r, i), tone(i, by), tone(i + 1, by), tone(i, by));
        o.tri(ring(a, r, i), ring(a, r, i + 1), ring(b, r, i + 1), tone(i, by), tone(i + 1, by), tone(i + 1, by));
      }
    };
    pipe(q.x0 + 0.01, q.x1 - 0.01, R, 1);
    const joints = Math.max(1, Math.round(w / 2.2));
    for (let i = 0; i < joints; i++) {
      const x = q.x0 + (w * (i + 0.5)) / joints;
      pipe(x - 0.03, x + 0.03, R + 0.012, 0.8);
      // A grille, facing the street and down.
      const gx = x + w / joints / 4;
      const face = (u: number, v: number): number[] => [gx + u, y - 0.075 + v * 0.82, z + R * 0.92 + 0.006 + v * 0.45];
      for (let s = 0; s < 4; s++) o.tri(face(-0.16, -0.045 + s * 0.026), face(0.16, -0.045 + s * 0.026), face(0.16, -0.03 + s * 0.026), col(0x101214));
      for (let s = 0; s < 4; s++) o.tri(face(-0.16, -0.045 + s * 0.026), face(0.16, -0.03 + s * 0.026), face(-0.16, -0.03 + s * 0.026), col(0x101214));
    }
  } else {
    round(o, [[0.004, 3.0], [0.035, 3.0], [0.035, TOP]], [[white, 0.7], [white, 0.95]]);
    const each = 0.9;
    const [nx, nz] = [Math.ceil(w / each), Math.ceil((q.depth - 0.1) / each)];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const [a, b] = [q.x0 + i * each + 0.018, Math.min(q.x1, q.x0 + (i + 1) * each - 0.018)];
      const [c, d] = [z0 - j * each - 0.018, Math.max(z1, z0 - (j + 1) * each + 0.018)];
      if (b - a < 0.1 || c - d < 0.1) continue;
      const own = hash01(i * 31 + j * 7, look + 650);
      // One has gone, and what is above it is nobody's business; another has had water through it.
      const gone = i === 1 + (Math.abs(look) % Math.max(1, nx - 2)) && j === Math.min(1, nz - 1);
      under(a, c, b, d, TOP - 0.002, gone ? col(0x17181a) : col(0xecebe2, 0.8 + own * 0.12), gone ? col(0x2a2a2a) : col(own > 0.9 ? 0xc8a878 : 0xecebe2, 0.9 + own * 0.06));
    }
  }
  o.put(k);
  if (kind === 'cove') glow.put(k, 'bulb');
}
