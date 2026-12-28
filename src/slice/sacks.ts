import type { Color } from 'three';
import { hash01 } from '../map/geom2d';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 712: what stands about a coffee roaster: sacks with their mouths rolled down and beans to the brim, a crown
 * stencilled on the front, and the pan before the drum where a batch cools. (The sacks were two balls one on the other.)
 */
const CLOTHS = [0x9c8052, 0xa68c62, 0x8c744e] as const;
const BEANS = [0x6a4026, 0x8a9a6a, 0x4a2a18] as const;
const N = 12;

/** Beans lying about on a heap: a bright fleck and a dark one, not a bean each. */
function flecks(o: Faces, x: number, y: number, z: number, r: number, rise: number, c: number, many: number, seed: number): void {
  for (let i = 0; i < many; i++) {
    const [t, d] = [hash01(seed + i, 712) * 6.2832, Math.sqrt(hash01(seed + i, 713)) * r * 0.9];
    const [px, pz, py] = [x + Math.cos(t) * d, z + Math.sin(t) * d, y + rise * (1 - (d / r) ** 2) + 0.004];
    const a = hash01(seed + i, 714) * 3.1416;
    const [ux, uz] = [Math.cos(a) * 0.012, Math.sin(a) * 0.012];
    o.tri([px - ux, py, pz - uz], [px + uz * 0.6, py + 0.005, pz - ux * 0.6], [px + ux, py, pz + uz], col(c, i % 3 ? 1.7 : 0.5));
  }
}

/** One with its foot at (x, y, z), R at its widest and `h` to the rim; `n`: which cloth, which beans. */
export function sack(o: Faces, x: number, y: number, z: number, R: number, h: number, n: number): void {
  const [cloth, bean] = [CLOTHS[n % 3]!, BEANS[n % 3]!];
  // It slumps: fuller to the one side low down, and hangs in folds.
  const rings = [[0.8, 0, 0.45], [0.98, 0.07, 0.62], [1.04, 0.28, 0.9], [0.99, 0.55, 1], [0.86, 0.8, 0.98], [0.8, 0.91, 0.72], [0.93, 0.9, 0.95], [0.95, 0.97, 1.12], [0.84, 1, 1.18], [0.78, 0.97, 0.5]] as const;
  const at = (i: number, j: number): number[] => {
    const [r, up] = rings[j]!;
    const t = (i / N) * Math.PI * 2;
    const fold = 1 + (j > 0 && j < 6 ? 0.028 * Math.cos(i * Math.PI) * (j === 5 ? 1.4 : 0.8) : 0);
    return [x + Math.cos(t) * R * r * fold + (j > 0 && j < 4 ? R * 0.03 * (n % 2 ? 1 : -1) : 0), y + up * h, z + Math.sin(t) * R * r * fold];
  };
  const tone = (i: number, j: number): Color => col(cloth, rings[j]![2] * (0.86 + 0.16 * Math.sin((i / N) * Math.PI * 2) + (i % 2 ? -0.12 : 0.05)));
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < N; i++) {
    // The back of it is against the wall.
    if (j < 5 && Math.sin(((i + 0.5) / N) * Math.PI * 2) < -0.6) continue;
    o.tri(at(i, j - 1), at(i + 1, j - 1), at(i + 1, j), tone(i, j - 1), tone(i + 1, j - 1), tone(i + 1, j));
    o.tri(at(i, j - 1), at(i + 1, j), at(i, j), tone(i, j - 1), tone(i + 1, j), tone(i, j));
  }
  const top = y + h * 0.965;
  o.turned(x, z, [[R * 0.79, top, col(bean, 0.7)], [R * 0.45, top + 0.03, col(bean, 1.05)], [0, top + 0.042, col(bean, 1.25)]], 8);
  flecks(o, x, top, z, R * 0.75, 0.042, bean, 12, n * 31 + Math.round(h * 100));
  // The crown, laid on the cloth's own faces: at the middle one, three points and a band.
  const mark = col(0x3a2a20);
  const on = (u: number, v: number): number[] => {
    const t = Math.PI / 2 - u / R;
    return [x + Math.cos(t) * (R * 1.055 + 0.003) + R * 0.03 * (n % 2 ? 1 : -1), y + h * v, z + Math.sin(t) * (R * 1.055 + 0.003)];
  };
  for (const s of [-1, 0, 1]) o.tri(on(s * 0.036 - 0.018, 0.38), on(s * 0.036 + 0.018, 0.38), on(s * 0.046, 0.5), mark);
  for (const s of [-1, 0]) {
    o.tri(on(s * 0.054, 0.33), on((s + 1) * 0.054, 0.33), on((s + 1) * 0.054, 0.36), mark);
    o.tri(on(s * 0.054, 0.33), on((s + 1) * 0.054, 0.36), on(s * 0.054, 0.36), mark);
  }
}

/** The pan before the drum: a shallow round tray, R across the half, beans in it and an arm to stir them. */
export function coolingPan(o: Faces, x: number, y: number, z: number, R: number): void {
  o.turned(x, z, [[R * 0.94, y, col(0x8a6a3a, 0.6)], [R, y + 0.055, col(0xd6b060)], [R * 0.95, y + 0.058, col(0xf0d890)], [R * 0.93, y + 0.03, col(0x4a3a24)]], 16);
  o.turned(x, z, [[R * 0.93, y + 0.032, col(0x3a2012)], [R * 0.5, y + 0.042, col(0x5e361e)], [0, y + 0.046, col(0x6e4226)]], 10);
  flecks(o, x, y + 0.032, z, R * 0.86, 0.014, 0x6a3e22, 16, 5);
  o.stick([x - R * 0.8, y + 0.055, z + R * 0.3], [x + R * 0.8, y + 0.055, z - R * 0.3], 0.012, col(0xb8bcc0));
}

/** Where the sacks of a roaster's stand (x): before the end of a counter `cw` long about `m` whose front is at `z`; none where there is no going round them. */
export function sackPlaces(m: number, cw: number, z: number): readonly (readonly [x: number, z: number, R: number, h: number])[] {
  if (cw < 2.6 || z + 0.46 > -1.2) return [];
  const e = m + cw / 2;
  return [[e - 0.2, z + 0.225, 0.2, 0.62] as const, ...(cw > 3.4 ? [[e - 0.63, z + 0.205, 0.18, 0.46] as const] : [])];
}
export function sacks(k: Kit, m: number, cw: number, z: number, n: number): void {
  const at = sackPlaces(m, cw, z);
  if (!at.length) return;
  k.fine(() => {
    const o = new Faces();
    for (const [i, [x, d, R, h]] of at.entries()) sack(o, x, 0.02, d, R, h, n + i);
    o.put(k);
  });
  for (const [i, [x, d, R, h]] of at.entries()) k.afar(() => k.tube('shop', x, 0.02, d, R, R, h, CLOTHS[(n + i) % 3]!, 7));
}
