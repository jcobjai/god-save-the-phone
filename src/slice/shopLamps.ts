import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 647: what hangs from the ceiling of the shops that sell things to wear, to be looked at in, or for nothing much.
 * It was one black seven-sided cone in all of them. Now each trade has its own: opal globes on brass, spun domes, drums of
 * milk glass, a tailor's green shades, and bare tubes where everything is cheap.
 */
export type Lamp = 'globe' | 'dome' | 'drum' | 'green' | 'tubes';
export const LAMPS: Partial<Record<string, Lamp>> = {
  counters: 'globe', jewels: 'globe', rails: 'dome', shoes: 'dome', glasses: 'drum', beauty: 'drum', wash: 'drum', tailor: 'green', piles: 'tubes',
};
const [BRASS, FLEX] = [0xc89a44, 0x1a1a1c];
const DOMES = [0x24282a, 0xf2eee4, 0xb87848, 0x33505a, 0x8a2f2a, 0xc8a23a] as const;
type Ring = readonly [r: number, y: number, c: number, glow?: number];

/** Rings from the top down, each side lit by the way it faces (`glow`: as if from within). */
function spun(o: Faces, x: number, y: number, z: number, rings: readonly Ring[], n: number): void {
  const by = (a: number, glow = 0): number => glow || 0.46 + 0.5 * Math.max(0, Math.sin(a) * 0.86 + Math.cos(a) * 0.5) ** 1.5;
  const at = (a: number, r: number, h: number): number[] => [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
  for (let j = 1; j < rings.length; j++) {
    const [[r0, y0, c0, g0], [r1, y1, c1, g1]] = [rings[j - 1]!, rings[j]!];
    for (let i = 0; i < n; i++) {
      const [a, b] = [(i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2];
      if (r1 > 0) o.tri(at(a, r0, y0), at(b, r1, y1), at(a, r1, y1), col(c0, by(a, g0)), col(c1, by(b, g1)), col(c1, by(a, g1)));
      if (r0 > 0) o.tri(at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), col(c0, by(a, g0)), col(c0, by(b, g0)), col(c1, by(b, g1)));
    }
  }
}

/** One of them, hung from the ceiling at `top`; `i`: which of the room's, `look`: whose. False where the trade has none of its own. */
export function shopLamp(k: Kit, goods: string, x: number, top: number, z: number, i: number, look: number): boolean {
  const kind = LAMPS[goods];
  if (!kind) return false;
  const n = i < 3 ? 10 : 7;
  const [o, lit] = [new Faces(), new Faces()];
  if (kind === 'tubes') {
    // Two bare tubes on a tin batten.
    for (const e of [-0.42, 0.42]) k.rod('shop', [x + e, top, z], [x + e, 2.74, z], 0.004, 0x9a9c9c, 4);
    k.box('shop', x, 2.69, z, 1.16, 0.05, 0.13, 0xe4e6e4);
    for (const e of [-0.04, 0.04]) k.box('bulb', x, 2.655, z + e, 1.1, 0.026, 0.026, 0xf4faff);
    return true;
  }
  const foot = kind === 'globe' ? 2.62 : kind === 'drum' ? 2.66 : 2.56;
  k.rod('shop', [x, top, z], [x, foot, z], kind === 'globe' ? 0.012 : 0.006, kind === 'globe' ? BRASS : FLEX, 5, true);
  if (kind === 'globe') {
    spun(o, x, foot, z, [[0.012, 0.035, BRASS], [0.06, 0.015, BRASS], [0.066, -0.025, BRASS]], n);
    const R = 0.14;
    const ring = (t: number, by: number): Ring => [Math.sin(t) * R, -0.02 - R * 0.9 - Math.cos(t) * -R, 0xfff0d2, by];
    spun(lit, x, foot, z, [ring(0.45, 0.62), ring(1.0, 0.74), ring(1.6, 0.86), ring(2.2, 0.8), ring(2.75, 0.68), [0, -0.02 - R * 1.9, 0xfff0d2, 0.62]], n);
  } else if (kind === 'dome' || kind === 'green') {
    const c = kind === 'green' ? 0x1f6a4a : DOMES[Math.abs(look) % DOMES.length]!;
    const [R, h] = kind === 'green' ? [0.19, 0.13] : [0.17, 0.17];
    spun(o, x, foot, z, [[0.02, 0.03, BRASS], [0.03, -0.01, BRASS]], 6);
    spun(o, x, foot, z, kind === 'green' ? [[0.03, 0, c], [0.1, -0.035, c], [R, -h, c], [R * 1.02, -h - 0.014, BRASS]] : [[0.03, 0, c], [R * 0.62, -0.03, c], [R * 0.93, -0.085, c], [R, -h, c], [R * 1.05, -h - 0.008, c]], n);
    // White inside, and brighter to the middle.
    spun(lit, x, foot, z, [[R * 0.97, -h + 0.004, 0xffe9c4, 0.52], [R * 0.45, -h + 0.02, 0xffe9c4, 0.78], [0, -h + 0.02, 0xfff6e0, 1]], n);
    spun(lit, x, foot, z, [[0.05, -h + 0.02, 0xffe2b0, 0.95], [0.05, -h - 0.012, 0xffe2b0, 0.95], [0, -h - 0.03, 0xfff0d0, 1]], 6);
  } else {
    spun(o, x, foot, z, [[0.02, 0.05, 0xb8bcc0], [0.12, 0.03, 0xb8bcc0], [0.16, 0.0, 0xb8bcc0]], n);
    spun(lit, x, foot, z, [[0.16, 0, 0xfaf6ea, 0.66], [0.175, -0.05, 0xfaf6ea, 0.8], [0.16, -0.1, 0xfaf6ea, 0.86], [0, -0.112, 0xfffaf0, 0.95]], n);
  }
  o.put(k);
  lit.put(k, 'bulb');
  return true;
}
