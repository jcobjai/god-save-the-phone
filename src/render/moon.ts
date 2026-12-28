import { SKY } from '../config';

/**
 * GFX-MAP, step 504: the moon's face, for the sky's shader (`Sky.ts`): seas, land, a dimmer edge, and a little short of
 * full. (u, v) is across the disc and up it, 1 at the edge. `ragged` moves the shores of its seas.
 * `moonAt` is the same sums without that, for the tests.
 */
const M = SKY.moon;
const f = (n: number): string => n.toFixed(4);
const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export function moonAt(u: number, v: number): number {
  const r = Math.hypot(u, v);
  if (r >= 1) return 0;
  let sea = 0;
  for (const [x, y, wide, deep] of M.seas) sea = Math.max(sea, deep * (1 - smooth(wide * 0.6, wide * 1.15, Math.hypot(u - x, v - y))));
  // Where its shade begins: a half ellipse from pole to pole.
  const line = -Math.sqrt(Math.max(0, 1 - v * v)) * M.phase;
  const lit = smooth(line - 0.1, line + 0.16, u);
  return (1 - sea) * (1 - M.limb * r ** 4) * lit * smooth(1, 0.94, r);
}

export const MOON_GLSL = /* glsl */ `
        float moonFace(vec2 m, vec2 ragged) {
          float r = length(m);
          float sea = 0.0;
${M.seas.map(([x, y, wide, deep]) => `          sea = max(sea, ${f(deep)} * (1.0 - smoothstep(${f(wide * 0.6)}, ${f(wide * 1.15)}, distance(m + ragged, vec2(${f(x)}, ${f(y)})))));`).join('\n')}
          float line = -sqrt(max(0.0, 1.0 - m.y * m.y)) * ${f(M.phase)};
          return (1.0 - sea) * (1.0 - ${f(M.limb)} * r * r * r * r) * smoothstep(line - 0.1, line + 0.16, m.x) * (1.0 - smoothstep(0.94, 1.0, r));
        }`;
