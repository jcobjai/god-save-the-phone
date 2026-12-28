import { SKY } from '../config';
import { hash01 } from '../map/geom2d';

/**
 * GFX-MAP, step 479: aeroplanes, drawn by the sky's own shader (`Sky.ts`). High ones drag a white line; low ones come in
 * over the town to the airport in the west. No airline's. Places are on a flat sheet over the rider, in heights of it.
 */
export interface Flight {
  x: number;
  z: number;
  dx: number;
  dz: number;
}

const P = SKY.planes;

/** Where number `i` of its kind is, `time` seconds in. */
export function flightAt(kind: 'high' | 'low', i: number, time: number): Flight {
  const K = P[kind];
  const tail = kind === 'high' ? P.high.trail : 0;
  // From out of sight to out of sight, trail and all.
  const way = P.gone * 2 + K.wide + 0.4 + tail;
  const t = (time * K.speed) / way + i / K.count + K.first;
  const n = Math.floor(t);
  const roll = (salt: number): number => hash01(n * 31 + i * 7 + salt * 13, n - salt * 5 + (kind === 'low' ? 400 : 0));
  const yaw = kind === 'high' ? roll(1) * Math.PI * 2 : -Math.PI / 2 + (roll(1) - 0.5) * 0.3;
  const [dx, dz] = [Math.sin(yaw), Math.cos(yaw)];
  const side = (roll(2) - 0.5) * K.wide;
  const along = (t - n) * way - P.gone - K.wide / 2 - 0.2;
  return { x: dx * along + dz * side, z: dz * along - dx * side, dx, dz };
}

const f = (v: number): string => v.toFixed(5);

/** `trails`: over the blue and under the cloud; `jets`: before everything, by day a shape, by night its lights. */
export const PLANES_GLSL = /* glsl */ `
  uniform vec4 uHigh[${P.high.count}];
  uniform vec4 uLow[${P.low.count}];
  uniform float uClock;
  /** Along it (nose forward) and across it. */
  vec2 along(vec2 q, vec4 a) { vec2 r = q - a.xy; return vec2(dot(r, a.zw), dot(r, vec2(a.w, -a.z))); }
  float bar(vec2 p, vec2 a, vec2 b, float r) { vec2 e = b - a; return length(p - a - e * clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0)) - r; }
  /** How far outside an airliner 1 long, seen from under, p is. */
  float jet(vec2 p) {
    p.y = abs(p.y);
    float s = bar(p, vec2(-0.47, 0.0), vec2(0.46, 0.0), 0.036);
    s = min(s, bar(p, vec2(0.08, 0.0), vec2(-0.12, 0.44), 0.034 - 0.05 * clamp(p.y, 0.0, 0.45)));
    s = min(s, bar(p, vec2(-0.4, 0.0), vec2(-0.47, 0.17), 0.02));
    return min(s, bar(p, vec2(0.0, 0.15), vec2(0.09, 0.15), 0.024));
  }
  vec3 trails(vec3 c, vec2 q, float show, vec3 white, float day) {
    for (int i = 0; i < ${P.high.count}; i++) {
      vec2 r = along(q, uHigh[i]);
      float back = -r.x - ${f(P.high.size * 0.7)};
      float s = clamp(back / ${f(P.high.trail)}, 0.0, 1.0);
      float w = ${f(P.high.size * 0.16)} + s * ${f(P.high.spread)};
      float line = smoothstep(w, w * 0.25, abs(r.y)) * step(0.0, back) * pow(1.0 - s, 1.5);
      c = mix(c, white, line * show * day * ${f(P.high.white)});
      c = mix(c, white, smoothstep(${f(P.high.size * 0.12)}, 0.0, jet(r / ${f(P.high.size)}) * ${f(P.high.size)}) * show * day * 0.8);
      float wink = step(0.92, fract(uClock * 0.8 + float(i) * 0.37));
      c += vec3(1.0, 0.9, 0.85) * smoothstep(${f(P.high.size * 0.5)}, 0.0, length(r)) * (0.25 + wink) * show * (1.0 - day);
    }
    return c;
  }
  vec3 jets(vec3 c, vec2 q, float show, vec3 under, float day) {
    for (int i = 0; i < ${P.low.count}; i++) {
      vec2 r = along(q, uLow[i]) / ${f(P.low.size)};
      if (dot(r, r) > 1.0) continue;
      float edge = fwidth(r.x) + fwidth(r.y);
      c = mix(c, under, smoothstep(edge * 0.6, -edge * 0.2, jet(r)) * show * mix(0.35, 0.85, day));
      float wink = step(0.93, fract(uClock * 0.9 + float(i) * 0.5));
      float dusk = 1.0 - day * 0.9;
      // Red to its left, green to its right, white in the nose and a wink under the belly.
      c += vec3(1.0, 0.1, 0.06) * smoothstep(0.05, 0.0, distance(r, vec2(-0.12, 0.45))) * show * dusk * 1.4;
      c += vec3(0.1, 1.0, 0.3) * smoothstep(0.05, 0.0, distance(r, vec2(-0.12, -0.45))) * show * dusk * 1.4;
      c += vec3(1.0, 0.95, 0.85) * smoothstep(0.09, 0.0, distance(r, vec2(0.44, 0.0))) * show * 1.6;
      c += vec3(1.0, 0.25, 0.2) * smoothstep(0.1, 0.0, length(r)) * wink * show * 2.0;
    }
    return c;
  }
`;
