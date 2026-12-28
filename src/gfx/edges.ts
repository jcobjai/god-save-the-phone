import { GFX } from '../config';

/**
 * GFX-MAP, step 511: the finished picture's edges, smoothed by how it looks: where light and dark meet, find which way the
 * edge runs, feel along it both ways for its ends, and take the pixel that far over towards the other side. (Two samples a
 * pixel, D-026, are averaged before the film curve, where a bright side outweighs a dark one and the steps stay.)
 */
const E = GFX.edges;
const STEPS = E.steps;

/** The same sums as the shader's, on a picture of one grey: `at` pixel (x, y). For tests. */
export function smoothed(at: (x: number, y: number) => number, x: number, y: number): number {
  const read = (u: number, v: number): number => {
    const [i, j] = [Math.floor(u), Math.floor(v)];
    const [a, b] = [u - i, v - j];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
  };
  const m = at(x, y);
  const [n, s, w, e] = [at(x, y + 1), at(x, y - 1), at(x - 1, y), at(x + 1, y)];
  const top = Math.max(m, n, s, w, e);
  const range = top - Math.min(m, n, s, w, e);
  if (range < Math.max(E.least, top * E.share)) return m;
  const [nw, ne, sw, se] = [at(x - 1, y + 1), at(x + 1, y + 1), at(x - 1, y - 1), at(x + 1, y - 1)];
  const flat = Math.abs(nw + sw - 2 * w) + 2 * Math.abs(n + s - 2 * m) + Math.abs(ne + se - 2 * e) >= Math.abs(nw + ne - 2 * n) + 2 * Math.abs(w + e - 2 * m) + Math.abs(sw + se - 2 * s);
  const [up, down] = flat ? [n, s] : [e, w];
  const side = Math.abs(up - m) >= Math.abs(down - m) ? 1 : -1;
  const grad = Math.max(Math.abs(up - m), Math.abs(down - m)) * 0.25;
  const mid = (m + (side > 0 ? up : down)) / 2;
  const walk = (dir: number): [number, number] => {
    let go = 0;
    let off = 0;
    for (const step of STEPS) {
      go += step;
      off = (flat ? read(x + dir * go, y + side * 0.5) : read(x + side * 0.5, y + dir * go)) - mid;
      if (Math.abs(off) >= grad) break;
    }
    return [go, off];
  };
  const [a, b] = [walk(-1), walk(1)];
  const near = a[0] < b[0] ? a : b;
  const good = near[1] < 0 !== m - mid < 0;
  const over = good ? 0.5 - near[0] / (a[0] + b[0]) : 0;
  const around = (2 * (n + s + w + e) + nw + ne + sw + se) / 12;
  const q = Math.min(1, Math.abs(around - m) / range);
  const soft = (q * q * (3 - 2 * q)) ** 2 * E.fine;
  const t = Math.max(over, soft) * side;
  return flat ? read(x, y + t) : read(x + t, y);
}

export const EDGES = /* glsl */ `
uniform sampler2D tPicture;
uniform vec2 uTexel;
varying vec2 vUv;
float grey(vec2 uv) { return dot(texture2D(tPicture, uv).rgb, vec3(0.299, 0.587, 0.114)); }
void main() {
  vec3 own = texture2D(tPicture, vUv).rgb;
  float m = dot(own, vec3(0.299, 0.587, 0.114));
  vec2 t = uTexel;
  float n = grey(vUv + vec2(0.0, t.y));
  float s = grey(vUv - vec2(0.0, t.y));
  float w = grey(vUv - vec2(t.x, 0.0));
  float e = grey(vUv + vec2(t.x, 0.0));
  float top = max(m, max(max(n, s), max(w, e)));
  float range = top - min(m, min(min(n, s), min(w, e)));
  if (range < max(${E.least.toFixed(4)}, top * ${E.share.toFixed(4)})) { gl_FragColor = vec4(own, 1.0); return; }
  float nw = grey(vUv + vec2(-t.x, t.y));
  float ne = grey(vUv + t);
  float sw = grey(vUv - t);
  float se = grey(vUv + vec2(t.x, -t.y));
  bool flatEdge = abs(nw + sw - 2.0 * w) + 2.0 * abs(n + s - 2.0 * m) + abs(ne + se - 2.0 * e) >= abs(nw + ne - 2.0 * n) + 2.0 * abs(w + e - 2.0 * m) + abs(sw + se - 2.0 * s);
  float up = flatEdge ? n : e;
  float down = flatEdge ? s : w;
  float side = abs(up - m) >= abs(down - m) ? 1.0 : -1.0;
  float grad = max(abs(up - m), abs(down - m)) * 0.25;
  float mid = 0.5 * (m + (side > 0.0 ? up : down));
  vec2 across = flatEdge ? vec2(0.0, t.y) : vec2(t.x, 0.0);
  vec2 along = flatEdge ? vec2(t.x, 0.0) : vec2(0.0, t.y);
  vec2 on = vUv + across * side * 0.5;
  float stepsOut[${STEPS.length}] = float[](${STEPS.map((v) => v.toFixed(2)).join(', ')});
  float a = 0.0, b = 0.0, offA = 0.0, offB = 0.0;
  bool atA = false, atB = false;
  for (int i = 0; i < ${STEPS.length}; i++) {
    if (!atA) { a += stepsOut[i]; offA = grey(on - along * a) - mid; atA = abs(offA) >= grad; }
    if (!atB) { b += stepsOut[i]; offB = grey(on + along * b) - mid; atB = abs(offB) >= grad; }
    if (atA && atB) break;
  }
  bool good = ((a < b ? offA : offB) < 0.0) != (m - mid < 0.0);
  float over = good ? 0.5 - min(a, b) / (a + b) : 0.0;
  float q = clamp(abs((2.0 * (n + s + w + e) + nw + ne + sw + se) / 12.0 - m) / range, 0.0, 1.0);
  q = q * q * (3.0 - 2.0 * q);
  gl_FragColor = vec4(texture2D(tPicture, vUv + across * side * max(over, q * q * ${E.fine.toFixed(3)})).rgb, 1.0);
}`;
