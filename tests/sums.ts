/**
 * A shader's own sum, worked out here: the game writes each once, in words GLSL and JavaScript both read. Only tests turn
 * words into a function: the game itself must not, since a page may forbid it.
 */
export const sum = (args: string[], body: string): ((...a: number[]) => number) =>
  new Function(...args, `const { sin, cos, exp, abs, floor, pow, max, min } = Math, mix = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }; return ${body};`) as (...a: number[]) => number;
