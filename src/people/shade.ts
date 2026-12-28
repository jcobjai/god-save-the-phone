import { GFX, PED_MODEL } from '../config';
import { DISSOLVE_HASH } from '../render/dissolve';
import { lampLit } from '../render/lampMap';
import * as THREE from 'three';

/** What a surface is: the shader draws its seams, weave, print and colour from where each point was in the modelled pose. */
export const STUFF = {
  plain: 0, hoodie: 1, denim: 2, suit: 3, dress: 4, coat: 5, tee: 6, windbreaker: 7, puffer: 8, blouse: 9, hivis: 10, lycra: 11, thobe: 12, kurta: 13, patrol: 14, overall: 15,
  jeans: 20, trousers: 21, shorts: 22, tights: 23, patrolLeg: 24, hivisLeg: 25,
  face: 30, skin: 31, eye: 32,
  hair: 40, knit: 41, straw: 42, shell: 43, tweed: 44, scarf: 45, cap: 46, patrolCap: 47, hood: 48,
  trainer: 50, leather: 51, pack: 60, metal: 61, fur: 62, canvasBag: 63, paperBag: 64, hide: 65,
} as const;
export type Stuff = keyof typeof STUFF;

const PARS = /* glsl */ `
varying vec3 vB;
varying vec3 vBn;
varying float vOpen;
uniform int uStuff;
uniform vec3 uTint;
uniform vec3 uTint2;
uniform vec3 uSkin;
uniform float uSeed;
uniform float uFill;
float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
/* 1 inside a band of half width w round e, softened to a pixel. */
float band(float v, float e, float w){ float a = max(fwidth(v), 0.0004); return 1.0 - smoothstep(w - a, w + a, abs(v - e)); }
float step2(float e, float v){ float a = max(fwidth(v), 0.0004); return smoothstep(e - a, e + a, v); }
float dotAt(vec2 p, vec2 c, float r){ float d = length(p - c); float a = max(fwidth(d), 0.0004); return 1.0 - smoothstep(r - a, r + a, d); }
/* Fades detail that would shimmer. */
float seen(float size){ return clamp(size / max(length(fwidth(vB)), 1e-5) * 0.45 - 0.35, 0.0, 1.0); }
vec3 bump(vec3 n, float hgt, float face){
  vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  vec3 g = sign(det) * (dFdx(hgt) * r1 + dFdy(hgt) * r2);
  return normalize(abs(det) * n - g);
}
const vec3 SH = vec3(0.17, 1.335, 0.004);
struct Look { vec3 c; float r; float h; float m; };
/* How far down the arm, and whether this is the arm at all. */
float armAlong(vec3 p){ return dot(vec2(abs(p.x) - SH.x, p.y - SH.y), vec2(0.43497, -0.90045)); }
float onArm(vec3 p){ return smoothstep(-0.085, -0.04, dot(vec2(abs(p.x) - SH.x, p.y - SH.y), vec2(0.90045, 0.43497))) * smoothstep(0.0, 0.04, armAlong(p)); }
float stitch(float along, float n){ return smoothstep(0.25, 0.35, abs(fract(along * n) - 0.5) * 2.0); }
float weave(vec3 p, float n){ vec3 a = abs(vBn); vec2 q = a.x > a.z ? p.zy : p.xy; return sin(q.x * n) * sin(q.y * n); }
`;

const MAIN = /* glsl */ `
Look L; L.c = uTint; L.r = 0.85; L.h = 0.0; L.m = 0.0;
vec3 p = vB; float ax = abs(p.x); float front = step(p.z, 0.0); float arm = onArm(p); float al = armAlong(p); float trunk = 1.0 - arm;
float soft = n3(p * 26.0 + uSeed) - 0.5; float fine = n3(p * 900.0) - 0.5;
float near1 = seen(0.0016), near2 = seen(0.004), near3 = seen(0.012);
L.c *= 1.0 + soft * 0.08;
if (uStuff == 1) { // hoodie
  L.c *= 1.0 + fine * 0.14 * near1; L.h += fine * 0.0005 * near1; L.r = 0.95;
  float rib = max(step2(-0.812, -p.y) * trunk, step2(0.415, al) * arm); float t = arm > 0.5 ? atan(p.z, dot(vec2(ax - SH.x, p.y - SH.y), vec2(0.9, 0.435))) * 26.0 : p.x * 330.0;
  L.h += rib * sin(t) * 0.0009 * near2; L.c *= 1.0 - rib * 0.1;
  float edge = max(band(p.y, 0.815, 0.0016) * trunk, band(al, 0.415, 0.0016) * arm); L.c *= 1.0 - edge * 0.35; L.h -= edge * 0.0014;
  float pk = front * trunk * step(p.y, 1.0) * step(0.845, p.y); float slope = 0.145 - max(0.0, p.y - 0.9) * 0.75;
  float pl = max(band(ax, slope, 0.0018) * pk, band(p.y, 0.992, 0.0018) * step(ax, slope) * front * trunk); L.c *= 1.0 - pl * 0.45; L.h -= pl * 0.0016;
  float cord = front * band(ax, 0.034 + sin(p.y * 40.0) * 0.004, 0.0032) * step(1.2 + sign(p.x) * 0.02, p.y) * step(p.y, 1.375); L.c = mix(L.c, vec3(0.82, 0.8, 0.75), cord); L.h += cord * 0.002;
  if (fract(uSeed * 7.3) < 0.4) { float pr = front * trunk * dotAt(p.xy, vec2(0.0, 1.17), 0.06) * (1.0 - dotAt(p.xy, vec2(0.0, 1.17), 0.042)); pr = max(pr, front * trunk * step(ax, 0.075) * band(p.y, 1.17, 0.011)); L.c = mix(L.c, vec3(0.86, 0.83, 0.76), pr * 0.85); }
} else if (uStuff == 2) { // denim jacket
  float tw = weave(p + vec3(p.y * 0.5, 0.0, 0.0), 1900.0); L.c *= 1.0 + (fine * 0.35 + tw * 0.1) * near1 + (n3(p * 60.0) - 0.5) * 0.16; L.h += tw * 0.0003 * near1; L.r = 0.9;
  vec3 thread = vec3(0.66, 0.42, 0.16); float s = 0.0;
  float pl = front * trunk; s = max(s, pl * band(ax, 0.022, 0.0011) * stitch(p.y, 180.0)); s = max(s, pl * band(ax, 0.026, 0.0011) * stitch(p.y, 180.0));
  float yoke = 1.255 + ax * 0.12; s = max(s, trunk * band(p.y, yoke, 0.0011) * stitch(p.x, 180.0)); s = max(s, pl * step(p.y, yoke) * band(ax, 0.055 + (1.25 - p.y) * 0.06, 0.0011) * stitch(p.y, 180.0));
  s = max(s, trunk * band(p.y, 0.835, 0.0011) * stitch(p.x, 180.0)); s = max(s, arm * band(al, 0.44, 0.0011));
  L.c = mix(L.c, thread, s * near2); L.h -= max(band(p.y, yoke + 0.003, 0.0012) * trunk, band(p.y, 0.84, 0.0014) * trunk) * 0.0012; L.c *= 1.0 - band(p.x, 0.0, 0.0016) * pl * 0.5;
  float flap = pl * step(0.052, ax) * step(ax, 0.128) * step(1.185, p.y) * step(p.y, yoke); float fe = flap * max(band(p.y, 1.19 - (0.038 - abs(ax - 0.09)) * 0.4, 0.0014), max(band(ax, 0.054, 0.0014), band(ax, 0.126, 0.0014))); L.c *= 1.0 - fe * 0.45; L.h -= fe * 0.0014;
  float b = pl * (dotAt(vec2(p.x, mod(p.y, 0.085)), vec2(0.006, 0.042), 0.0068) * step(0.84, p.y) * step(p.y, 1.36) + dotAt(vec2(ax, p.y), vec2(0.09, 1.195), 0.006)); L.c = mix(L.c, vec3(0.5, 0.36, 0.2), b); L.r = mix(L.r, 0.3, b); L.m = b * 0.8; L.h += b * 0.0015;
  float wear = smoothstep(0.02, 0.0, abs(al - 0.27)) * arm * step(0.0, p.z); L.c = mix(L.c, L.c * 1.5 + 0.05, wear * 0.4);
} else if (uStuff == 3) { // suit
  float tw = weave(p, 1500.0); L.c *= 1.0 + (tw * 0.08 + fine * 0.1) * near1; L.r = 0.78;
  if (fract(uSeed * 3.7) < 0.35) L.c = mix(L.c, L.c * 1.9 + 0.03, band(mod(p.x + p.z * 0.6, 0.018), 0.009, 0.0007) * near2 * trunk * 0.6);
  float vee = 0.004 + (p.y - 1.06) * 0.2; float shirt = front * trunk * step(1.06, p.y) * step(ax, vee + 0.002) ; shirt = max(shirt, step(1.418, p.y) * trunk * step(length(p.xz - vec2(0.0, 0.004)), 0.074));
  vec3 sh = mix(vec3(0.9, 0.91, 0.93), vec3(0.62, 0.72, 0.86), step(0.6, fract(uSeed * 5.1)));
  L.c = mix(L.c, sh, shirt); L.r = mix(L.r, 0.7, shirt);
  float tieOn = step(fract(uSeed * 9.1), 0.6); float knot = front * step(1.375, p.y) * step(p.y, 1.405) * step(ax, 0.011 + (p.y - 1.375) * 0.25); float blade = front * step(1.05, p.y) * step(p.y, 1.375) * step(ax, 0.011 + (1.375 - p.y) * 0.055);
  float tie = tieOn * shirt * max(knot, blade); vec3 tc = fract(uSeed * 2.3) < 0.5 ? vec3(0.35, 0.05, 0.08) : vec3(0.06, 0.1, 0.24); tc = mix(tc, tc * 2.2 + 0.05, band(mod(p.y + p.x * 0.8, 0.022), 0.011, 0.003) * step(0.4, fract(uSeed * 4.4))); L.c = mix(L.c, tc, tie); L.r = mix(L.r, 0.45, tie); L.h += tie * 0.003;
  float bt = front * trunk * (1.0 - shirt) * (dotAt(p.xy, vec2(0.008, 1.03), 0.0085) + dotAt(p.xy, vec2(0.008, 0.93), 0.0085)); L.c = mix(L.c, L.c * 0.35, bt); L.r = mix(L.r, 0.35, bt); L.h += bt * 0.002;
  float op = front * trunk * step(p.y, 1.06) * band(p.x, -0.006 - max(0.0, 0.92 - p.y) * 0.25, 0.0014); L.c *= 1.0 - op * 0.6; L.h -= op * 0.0015;
  float fl = front * trunk * step(0.05, ax) * step(ax, 0.145) * max(band(p.y, 0.925 + ax * 0.1, 0.0016), band(p.y, 0.885 + ax * 0.1, 0.0012)); L.c *= 1.0 - fl * 0.5; L.h -= fl * 0.0014;
  float wl = front * trunk * step(0.062, p.x) * step(p.x, 0.135) * band(p.y, 1.225 + p.x * 0.12, 0.0022); L.c *= 1.0 - wl * 0.4; if (fract(uSeed * 6.1) < 0.3) L.c = mix(L.c, sh, front * trunk * step(0.07, p.x) * step(p.x, 0.125) * step(1.227 + p.x * 0.12, p.y) * step(p.y, 1.25 + p.x * 0.1));
  float cuff = arm * step(0.463, al); L.c = mix(L.c, sh, cuff); float cb = arm * step(p.z, 0.03) * dotAt(vec2(mod(al, 0.016), p.z), vec2(0.008, 0.02), 0.004) * step(0.4, al) * step(al, 0.45); L.c *= 1.0 - cb * 0.5;
} else if (uStuff == 4) { // printed dress
  vec3 q = p * 26.0; vec3 c = floor(q); vec3 f = fract(q) - 0.5; float r = h31(c + uSeed); vec2 o = vec2(h31(c + 3.0), h31(c + 7.0)) * 0.4 - 0.2; vec2 g = (abs(vBn.x) > abs(vBn.z) ? f.zy : f.xy) - o; float ang = atan(g.y, g.x);
  float petal = step2(0.0, 0.2 + 0.09 * cos(ang * 5.0 + r * 6.0) - length(g)); float on = step(0.32, r) * near3;
  vec3 pc = mix(vec3(0.92, 0.88, 0.8), uTint * 0.35, step(0.7, r)); L.c = mix(L.c, pc, petal * on * 0.9); L.c = mix(L.c, vec3(0.85, 0.65, 0.2), step2(0.0, 0.06 - length(g)) * on);
  L.c *= 1.0 + fine * 0.08 * near1; L.r = 0.8; float w = band(p.y, 1.0, 0.004); L.c *= 1.0 - w * 0.35; L.h -= w * 0.001; L.c *= 1.0 - band(p.y, 0.51, 0.0016) * 0.3;
} else if (uStuff == 5) { // coat
  float fz = n3(p * 420.0) - 0.5; L.c *= 1.0 + (fz * 0.22) * near2 + (n3(p * 90.0) - 0.5) * 0.1; L.h += fz * 0.0006 * near2; L.r = 0.96;
  float op = front * trunk * step(p.y, 1.13) * band(p.x, -0.05, 0.0018); L.c *= 1.0 - op * 0.6; L.h -= op * 0.002;
  float b = 0.0; for (int i = 0; i < 3; i++) b = max(b, dotAt(vec2(ax, p.y), vec2(0.042, 1.1 - float(i) * 0.13), 0.0125)); b *= front * trunk; vec2 bd = vec2(ax - 0.042, 0.0); L.c = mix(L.c, uTint * 0.28 + 0.02, b); L.r = mix(L.r, 0.3, b); L.h += b * 0.0025;
  float fl = front * trunk * step(0.07, ax) * step(ax, 0.16) * max(band(p.y, 0.89 + ax * 0.12, 0.002), band(p.y, 0.835 + ax * 0.12, 0.0015)); L.c *= 1.0 - fl * 0.45; L.h -= fl * 0.0016;
  float belt = trunk * band(p.y, 1.0, 0.021) * step(0.55, fract(uSeed * 8.7)); L.c *= 1.0 - belt * 0.16; float be = trunk * step(0.55, fract(uSeed * 8.7)) * max(band(p.y, 1.021, 0.0015), band(p.y, 0.979, 0.0015)); L.c *= 1.0 - be * 0.5; L.h -= be * 0.002;
  float ep = arm * band(al, 0.43, 0.0016); L.c *= 1.0 - ep * 0.4; float vent = (1.0 - front) * trunk * step(p.y, 0.8) * band(p.x, 0.0, 0.002); L.c *= 1.0 - vent * 0.6;
} else if (uStuff == 6) { // T-shirt
  L.c *= 1.0 + fine * 0.1 * near1; L.r = 0.92; float nk = trunk * band(length(p.xz - vec2(0.0, 0.004)), 0.079, 0.0012) * step(1.37, p.y); L.c *= 1.0 - nk * 0.3; L.h -= nk * 0.001;
  float hm = max(trunk * band(p.y, 0.775, 0.0011), arm * band(al, 0.135, 0.0011)); L.c *= 1.0 - hm * 0.3 * near2; L.h -= hm * 0.001;
  float k = fract(uSeed * 5.7); if (k < 0.3) { float st = step(0.5, fract(p.y * 26.0)); L.c = mix(L.c, vec3(0.12, 0.16, 0.26), st * 0.85); }
  else if (k < 0.65) { float d = front * trunk; float sun = dotAt(p.xy, vec2(0.0, 1.21), 0.075) * step(0.5, fract((p.y - 1.14) * 34.0 + 0.3)); float word = step(ax, 0.085) * band(p.y, 1.105, 0.011) * step(0.3, fract(p.x * 46.0 + floor(uSeed * 9.0))); L.c = mix(L.c, mix(vec3(0.75, 0.2, 0.16), vec3(0.1, 0.22, 0.35), step(0.5, fract(uSeed * 3.1))), d * max(sun, word) * 0.9); }
} else if (uStuff == 7) { // windbreaker
  float yk = max(trunk * step2(1.22 - ax * 0.15, p.y), arm * step(al, 0.16)); vec3 second = mix(vec3(0.08, 0.1, 0.15), vec3(0.86, 0.86, 0.84), step(0.5, fract(uSeed * 4.9))); L.c = mix(L.c, second, yk);
  float ln = max(trunk * band(p.y, 1.215 - ax * 0.15, 0.006), arm * band(al, 0.165, 0.006)); L.c = mix(L.c, vec3(0.78, 0.8, 0.82), ln); L.r = mix(0.42, 0.2, ln);
  float crin = n3(p * vec3(70.0, 46.0, 70.0)) - 0.5; L.h += crin * 0.0022; float zp = front * trunk * band(p.x, 0.0, 0.0042); float teeth = step(0.5, fract(p.y * 210.0)); L.c = mix(L.c, mix(vec3(0.1), vec3(0.5), teeth * near2), zp); L.m = zp * 0.6; L.h += zp * 0.001;
  float pk = front * trunk * step(0.86, p.y) * step(p.y, 1.0) * band(ax, 0.075 + (p.y - 0.86) * 0.18, 0.003); L.c *= 1.0 - pk * 0.6; L.h -= pk * 0.002; L.c *= 1.0 - max(trunk * band(p.y, 0.81, 0.0016), arm * band(al, 0.45, 0.0016)) * 0.4;
} else if (uStuff == 8) { // puffer
  float crin = n3(p * vec3(95.0, 60.0, 95.0)) - 0.5; L.h += crin * 0.0026; L.r = 0.38; float u = arm > 0.5 ? al : p.y; float sm = band(mod(u, 0.066), 0.0, 0.0012) + band(mod(u, 0.066), 0.066, 0.0012); L.c *= 1.0 - sm * 0.4;
  float zp = front * trunk * band(p.x, 0.0, 0.005); L.c = mix(L.c, mix(vec3(0.05), vec3(0.4), step(0.5, fract(p.y * 200.0)) * near2), zp); L.m = zp * 0.5; float bd = front * trunk * step(0.05, p.x) * step(p.x, 0.11) * band(p.y, 1.215, 0.012); L.c = mix(L.c, vec3(0.8, 0.78, 0.72), bd * step(0.4, fract(uSeed * 2.9)));
} else if (uStuff == 9) { // blouse
  L.c *= 1.0 + fine * 0.06 * near1; L.r = 0.6; float pl = front * trunk * band(ax, 0.014, 0.0012); L.c *= 1.0 - pl * 0.3; L.h -= pl * 0.001; float b = front * trunk * dotAt(vec2(p.x, mod(p.y, 0.075)), vec2(0.0, 0.037), 0.0052); L.c = mix(L.c, vec3(0.9, 0.88, 0.84), b); L.r = mix(L.r, 0.25, b); L.h += b * 0.001;
  float cf = arm * band(al, 0.43, 0.0014); L.c *= 1.0 - cf * 0.4; L.c = mix(L.c, L.c * 1.5 + 0.06, step(fract(uSeed * 6.6), 0.35) * band(mod(p.x + p.z * 0.4, 0.016), 0.008, 0.0014) * near2);
} else if (uStuff == 10) { // hi-vis waistcoat over a work shirt
  float vest = trunk * step(ax, 0.158); vec3 org = vec3(0.95, 0.28, 0.03); L.c = mix(L.c, org * (1.0 + fine * 0.1 * near1), vest);
  float tape = vest * max(max(band(p.y, 0.95, 0.025), band(p.y, 1.1, 0.025)), band(ax, 0.1, 0.024) * step(1.1, p.y)); float hex = weave(p, 800.0); L.c = mix(L.c, vec3(0.74, 0.76, 0.76) * (1.0 + hex * 0.1 * near1), tape); L.r = mix(0.82, 0.35, tape); L.h += vest * 0.002; float zp = front * vest * band(p.x, 0.0, 0.004); L.c *= 1.0 - zp * 0.7; float eg = trunk * band(ax, 0.158, 0.003); L.c *= 1.0 - eg * 0.6;
} else if (uStuff == 11) { // lycra
  float pn = max(trunk * step2(0.085 + (1.2 - p.y) * 0.16, ax), arm); L.c = mix(L.c, vec3(0.05, 0.05, 0.06), pn); L.c = mix(L.c, vec3(0.86), trunk * band(ax, 0.09 + (1.2 - p.y) * 0.16, 0.004)); L.r = 0.4; L.h += weave(p, 1200.0) * 0.0002 * near1; float zp = front * trunk * band(p.x, 0.0, 0.003) * step(1.2, p.y); L.c *= 1.0 - zp * 0.7; float sp = front * trunk * step(ax, 0.075) * band(p.y, 1.16, 0.014) * step(0.25, fract(p.x * 40.0)); L.c = mix(L.c, vec3(0.9), sp);
} else if (uStuff == 12) { // thobe
  L.c *= 1.0 + fine * 0.05 * near1; L.r = 0.68; float pl = front * band(ax, 0.016, 0.0012) * step(1.1, p.y); L.c *= 1.0 - pl * 0.22; L.h -= pl * 0.001; float b = front * dotAt(vec2(p.x, mod(p.y, 0.07)), vec2(0.0, 0.035), 0.005) * step(1.12, p.y); L.c = mix(L.c, L.c * 0.72, b); L.h += b * 0.001; float pk = front * step(0.06, p.x) * step(p.x, 0.12) * band(p.y, 1.22, 0.0014); L.c *= 1.0 - pk * 0.3;
} else if (uStuff == 13) { // kurta
  L.c *= 1.0 + (weave(p, 900.0) * 0.06) * near1; L.r = 0.75; float nk = front * step(1.16, p.y) * step(ax, 0.034); float hm = step(p.y, 0.6); float cf = arm * step(0.42, al); float em = max(nk, max(hm * (1.0 - arm), cf)); vec2 e = fract(vec2(p.x + p.z, arm > 0.5 ? al : p.y) * 55.0) - 0.5; float mt = step2(0.0, 0.28 - abs(e.x) - abs(e.y)); L.c = mix(L.c, vec3(0.83, 0.62, 0.22), em * mt * near3 * 0.85); L.r = mix(L.r, 0.4, em * mt); L.c *= 1.0 - (front * band(ax, 0.034, 0.0016) * step(1.16, p.y) + band(p.y, 0.6, 0.002) * (1.0 - arm)) * 0.4;
} else if (uStuff == 14) { // City Patrol
  vec3 lime = vec3(0.62, 0.85, 0.1), teal = vec3(0.02, 0.22, 0.24); float top = max(trunk * step2(1.2, p.y), arm * step(al, 0.2)); L.c = mix(lime, teal, top); float ob = max(trunk * band(p.y, 1.19, 0.016), arm * band(al, 0.21, 0.014)); L.c = mix(L.c, vec3(0.95, 0.35, 0.04), ob); float tape = max(trunk * band(p.y, 0.96, 0.024), arm * band(al, 0.36, 0.022)); L.c = mix(L.c, vec3(0.75, 0.78, 0.78), tape); L.r = mix(0.6, 0.3, tape); float zp = front * trunk * band(p.x, 0.0, 0.004); L.c *= 1.0 - zp * 0.7; float bd = front * trunk * step(0.06, p.x) * step(p.x, 0.125) * band(p.y, 1.27, 0.014); L.c = mix(L.c, vec3(0.9, 0.85, 0.5), bd); float rd = front * trunk * step(-0.12, p.x) * step(p.x, -0.075) * step(1.2, p.y) * step(p.y, 1.3); L.c = mix(L.c, vec3(0.03), rd); L.h += rd * 0.004; L.c *= 1.0 + fine * 0.08 * near1;
} else if (uStuff == 15) { // stained overall
  L.c = vec3(0.86, 0.84, 0.76); float st = smoothstep(0.55, 0.75, n3(p * 9.0 + 4.0)); L.c = mix(L.c, vec3(0.3, 0.42, 0.18), st * 0.6); L.c = mix(L.c, vec3(0.5, 0.2, 0.1), smoothstep(0.62, 0.8, n3(p * 14.0)) * 0.5); float zp = front * trunk * band(p.x, 0.0, 0.004); L.c *= 1.0 - zp * 0.5; L.r = 0.8;
} else if (uStuff == 20) { // jeans
  float tw = weave(p + vec3(p.y * 0.5, 0.0, 0.0), 1900.0); L.c *= 1.0 + (fine * 0.35 + tw * 0.12) * near1; float lx = ax - 0.092; float fade = front * smoothstep(0.07, 0.0, abs(lx)) * smoothstep(0.4, 0.6, p.y) * smoothstep(0.82, 0.68, p.y); float wh = sin(p.y * 260.0 + n3(p * 40.0) * 5.0) * smoothstep(0.1, 0.0, abs(p.y - 0.8)) * front; L.c = mix(L.c, L.c * 1.55 + 0.05, fade * 0.45 + wh * 0.1 * near2); L.r = 0.92; vec3 thread = vec3(0.62, 0.4, 0.16);
  float s = front * step(p.y, 0.98) * step(0.86, p.y) * band(p.x, 0.02 + smoothstep(0.9, 0.86, p.y) * -0.02, 0.0011) * stitch(p.y, 180.0); s = max(s, band(p.y, 0.965, 0.0011) * stitch(p.x + p.z, 180.0)); s = max(s, front * step(0.89, p.y) * band(length(vec2(ax - 0.15, p.y - 0.96)), 0.075, 0.0012)); s = max(s, band(p.z, 0.004, 0.0011) * step(0.12, ax) * stitch(p.y, 180.0)); s = max(s, band(p.y, 0.1, 0.0011)); L.c = mix(L.c, thread, s * near2);
  float sm = max(band(p.z, 0.0, 0.0014) * step(0.12, ax), front * band(p.x, 0.0, 0.0016) * step(0.8, p.y)); L.c *= 1.0 - sm * 0.4; L.h -= sm * 0.0012; float bp = (1.0 - front) * max(band(ax, 0.045, 0.0012) , band(ax, 0.125, 0.0012)) * step(0.83, p.y) * step(p.y, 0.95); L.c = mix(L.c, thread, bp * near2 * 0.8); float bt = front * dotAt(p.xy, vec2(0.0, 0.975), 0.008); L.c = mix(L.c, vec3(0.55, 0.42, 0.25), bt); L.m = bt; L.r = mix(L.r, 0.3, bt);
} else if (uStuff == 21 || uStuff == 24) { // trousers
  L.c *= 1.0 + (weave(p, 1500.0) * 0.06 + fine * 0.08) * near1; L.r = 0.8; float cr = front * band(ax, 0.094, 0.0026) * step(p.y, 0.78) * step(0.12, p.y); L.h += cr * 0.003; L.c *= 1.0 + cr * 0.1; float belt = band(p.y, 0.975, 0.016); L.c = mix(L.c, vec3(0.06, 0.04, 0.03), belt); L.r = mix(L.r, 0.4, belt); float bk = front * step(ax, 0.02) * belt * (1.0 - step(ax, 0.014) * step(abs(p.y - 0.975), 0.009)); L.c = mix(L.c, vec3(0.7, 0.66, 0.55), bk); L.m = bk;
  if (uStuff == 24) { L.c = mix(L.c, vec3(0.03, 0.06, 0.08), 0.92); float st = band(p.z, 0.0, 0.014) * step(0.1, ax); L.c = mix(L.c, vec3(0.62, 0.85, 0.1), st); }
} else if (uStuff == 22) { L.c *= 1.0 + fine * 0.14 * near1; float s = band(p.y, 0.485, 0.0012); L.c *= 1.0 - s * 0.3; float pk = front * band(length(vec2(ax - 0.16, p.y - 0.95)), 0.08, 0.0013) * step(0.88, p.y); L.c *= 1.0 - pk * 0.4; L.r = 0.9;
} else if (uStuff == 23) { float f = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))); L.c = mix(mix(uTint, uSkin, 0.16), uTint * 0.7, f); L.r = 0.6; L.h += weave(p, 1600.0) * 0.0001 * near1;
} else if (uStuff == 25) { L.c = vec3(0.07, 0.09, 0.14) * (1.0 + fine * 0.2 * near1); float tape = band(p.y, 0.26, 0.022) + band(p.y, 0.34, 0.0); L.c = mix(L.c, vec3(0.74, 0.76, 0.76), clamp(tape, 0.0, 1.0)); L.r = mix(0.85, 0.35, clamp(tape, 0.0, 1.0));
} else if (uStuff == 30 || uStuff == 31) { // skin
  vec3 q = p - vec3(0.0, 1.472, 0.0); float ml = 1.0 - smoothstep(0.25, 0.75, dot(uSkin, vec3(0.333)));
  L.c = uSkin * (1.0 + (n3(p * 130.0) - 0.5) * 0.07 + (n3(p * 45.0 + uSeed) - 0.5) * 0.07); float pore = n3(p * 1500.0) - 0.5; L.h += pore * 0.00022 * seen(0.0011); L.r = 0.52 + (n3(p * 60.0) - 0.5) * 0.14;
  if (uStuff == 30) {
    float ex = (ax - 0.0315) / 0.026; vec3 warm = mix(vec3(1.08, 0.82, 0.78), vec3(1.05, 0.86, 0.82), ml);
    float blush = exp(-pow(length(vec2(ax - 0.046, q.y - 0.082)) / 0.024, 2.0)) + 0.9 * exp(-pow(length(vec2(ax, q.y - 0.087)) / 0.016, 2.0)) * front + 0.8 * step(0.072, ax) * smoothstep(0.03, 0.0, abs(q.y - 0.108)); L.c *= mix(vec3(1.0), warm, clamp(blush, 0.0, 1.0) * 0.75);
    float lip = front * step(q.z, -0.076); float lw = 0.0235; float u = ax / lw; float up = 0.0515 + 0.0078 * (1.0 - u * u) - 0.0016 * exp(-pow(u / 0.16, 2.0)); float dn = 0.0505 - 0.0092 * (1.0 - u * u); float inl = lip * step(u, 1.0) * smoothstep(0.0012, -0.0012, q.y - up) * smoothstep(0.0012, -0.0012, dn - q.y); vec3 lc = mix(uSkin * vec3(0.92, 0.6, 0.58), uSkin * vec3(0.92, 0.7, 0.72), ml); lc = mix(lc, uTint2, fract(uSeed * 11.3) < 0.3 ? 0.35 : 0.0); L.c = mix(L.c, lc, inl * 0.9); L.r = mix(L.r, 0.36, inl); L.h += inl * sin(q.x * 2600.0) * 0.00008 * seen(0.0011); float seam = lip * step(u, 1.02) * band(q.y, 0.051 - 0.0006 * u * u, 0.0007); L.c *= 1.0 - seam * 0.55;
    float brow = front * step(q.z, -0.05); float bt = clamp(ex * 0.5 + 0.5, 0.0, 1.0); float by = 0.1424 + 0.0034 * sin((bt * 0.72 + 0.2) * 3.0) - 0.0024 * bt * bt; float bw = 0.0034 * smoothstep(1.25, 0.6, abs(ex)) * (0.75 + fract(uSeed * 5.3) * 0.6); float hairs = 0.55 + 0.45 * sin((q.x * sign(q.x) * 1.4 + q.y * 1.2) * 2200.0) * seen(0.0012); float br = brow * step(abs(ex), 1.2) * smoothstep(bw + 0.0012, bw - 0.0006, abs(q.y - by)); L.c = mix(L.c, uTint2 * 0.55, br * hairs * 0.92);
    float ring = length(vec2((ax - 0.0315) / 1.15, (q.y - 0.1215) / 0.62)); float under = brow * smoothstep(0.017, 0.008, ring); L.c *= mix(vec3(1.0), vec3(0.86, 0.76, 0.76), under * 0.45); float lash = brow * band(length(vec2((ax - 0.0315) / 0.0152, (q.y - 0.1213) / 0.0066)), 1.0, 0.11) * step(0.1205, q.y); L.c *= 1.0 - lash * 0.75;
    float st = fract(uSeed * 3.9); float zone = smoothstep(0.075, 0.055, q.y) * smoothstep(-0.06, -0.02, q.y) * step(q.z, 0.03) * (1.0 - inl); L.c = mix(L.c, mix(L.c, uTint2 * 0.6, 0.35) * (1.0 + (n3(p * 1400.0) - 0.5) * 0.35 * seen(0.0012)), zone * uFill2 * 0.75);
    float old = uOld; L.h += old * (sin(q.y * 620.0 + n3(p * 40.0) * 4.0) * 0.0003 * step(0.155, q.y) + n3(p * vec3(90.0, 300.0, 90.0)) * 0.0004); L.c *= 1.0 - old * 0.12 * exp(-pow((length(vec2(ax - 0.026, q.y - 0.066)) - 0.02) / 0.0025, 2.0)) * step(0.02, ax);
    float fr = step(0.72, n3(p * 520.0)) * step(0.75, fract(uSeed * 7.7)) * exp(-pow(length(vec2(ax - 0.02, q.y - 0.09)) / 0.04, 2.0)) * (1.0 - ml) * seen(0.0014); L.c *= 1.0 - fr * 0.25;
  }
} else if (uStuff == 32) { // eye
  vec3 q = p - vec3(0.0, 1.472, 0.0); vec2 e = vec2(ax - 0.0315 + 0.0006, q.y - 0.122); float d = length(e); float a = atan(e.y, e.x); vec3 iris = uTint * (0.75 + 0.5 * n3(vec3(a * 9.0, d * 900.0, uSeed))); float fw = max(fwidth(d), 0.0001); L.c = vec3(0.84, 0.82, 0.79) - vec3(0.02, 0.1, 0.1) * smoothstep(0.007, 0.0125, abs(e.x)); L.c = mix(L.c, iris, smoothstep(0.0058 + fw, 0.0058 - fw, d)); L.c = mix(L.c, uTint * 0.2, band(d, 0.0056, 0.0005)); L.c = mix(L.c, vec3(0.01), smoothstep(0.0025 + fw, 0.0025 - fw, d)); L.r = 0.06; L.c *= 0.75 + 0.25 * smoothstep(0.0062, 0.001, e.y);
} else if (uStuff == 40) { // hair
  vec3 q = p - vec3(0.0, 1.472, 0.0); float a = atan(q.x, q.z + 0.005); float str = n3(vec3(a * 46.0, q.y * 34.0 + q.z * 20.0, uSeed)) * 0.6 + n3(vec3(a * 150.0, q.y * 60.0, uSeed + 4.0)) * 0.4; L.c = uTint * (0.62 + str * 0.75); L.h += str * 0.0034; L.r = 0.52; float tip = smoothstep(0.1, -0.2, q.y); L.c *= 1.0 + tip * 0.18; L.c *= 0.75 + 0.25 * smoothstep(0.0, 0.2, q.y + 0.1);
} else if (uStuff == 41) { float t = atan(p.x, p.z) * 46.0; float row = p.y * 260.0; float v = abs(fract(t) - 0.5); L.h += (sin(t * 6.283) * 0.5 + sin(row * 6.283 + v * 5.0) * 0.5) * 0.0009 * near2; L.c *= 1.0 + sin(row * 6.283 + v * 5.0) * 0.08 * near2; L.r = 0.97;
} else if (uStuff == 42) { vec2 w = vec2(atan(p.x, p.z) * 30.0, length(p.xz) * 160.0 + p.y * 160.0); float s = sin(w.x * 6.283) * sin(w.y * 6.283); L.c = vec3(0.78, 0.64, 0.4) * (1.0 + s * 0.16 * near2 + soft * 0.2); L.h += s * 0.0006 * near2; float bd = band(p.y, 1.472 + 0.188, 0.012) * step(length(p.xz), 0.128); L.c = mix(L.c, uTint2 * 0.8, bd); L.r = 0.9;
} else if (uStuff == 43) { L.r = 0.22; L.c *= 1.0 + soft * 0.03; float sc = step(0.985, n3(p * vec3(300.0, 900.0, 300.0))); L.c *= 1.0 - sc * 0.2;
} else if (uStuff == 44) { vec2 w = (abs(vBn.y) > 0.6 ? p.xz : p.xy) * 190.0; float hb = step(0.5, fract(w.x + abs(fract(w.y * 0.5) - 0.5) * 2.0)); L.c *= 0.82 + 0.3 * hb * near3 + fine * 0.2 * near1; L.c = mix(L.c, uTint * vec3(1.3, 0.9, 0.7), step(0.86, n3(p * 260.0)) * 0.5); L.r = 0.97;
} else if (uStuff == 45) { L.c *= 1.0 + weave(p, 1300.0) * 0.05 * near1 + soft * 0.08; L.r = 0.74; L.h += (n3(p * vec3(30.0, 70.0, 30.0)) - 0.5) * 0.0016; vec3 q = p - vec3(0.0, 1.472, 0.0); if (fract(uSeed * 4.3) < 0.4) { float s = band(mod(q.y * 0.8 + q.x * 0.6, 0.05), 0.025, 0.004); L.c = mix(L.c, L.c * 1.7 + 0.06, s * 0.6); }
} else if (uStuff == 46) { vec3 q = p - vec3(0.0, 1.472, 0.0); float a = atan(q.x, q.z - 0.01); float s = band(abs(fract(a * 0.9549) - 0.5), 0.5, 0.012) * step(0.18, q.y); L.c *= 1.0 - s * 0.3; L.h -= s * 0.001; L.c *= 1.0 + weave(p, 1200.0) * 0.06 * near1; L.r = 0.9; float bd = front * dotAt(vec2(q.x, q.y), vec2(0.0, 0.212), 0.022); L.c = mix(L.c, vec3(0.86, 0.82, 0.74), bd * step(0.4, fract(uSeed * 6.9))); float pk = step(q.z, -0.11); L.h += pk * sin(length(q.xz) * 900.0) * 0.0003 * near2;
} else if (uStuff == 47) { vec3 q = p - vec3(0.0, 1.472, 0.0); L.c = vec3(0.02, 0.2, 0.22); float bnd = band(q.y, 0.185, 0.014); float ch = step(0.5, fract(atan(q.x, q.z) * 5.0)); L.c = mix(L.c, mix(vec3(0.62, 0.85, 0.1), vec3(0.9), ch), bnd * step(-0.11, q.z)); float pk = step(q.z, -0.1) * step(q.y, 0.178); L.c = mix(L.c, vec3(0.02), pk); L.r = mix(0.8, 0.25, pk);
} else if (uStuff == 48) { L.c *= 1.0 + fine * 0.14 * near1; L.r = 0.95; L.h += fine * 0.0005 * near1; vec3 q = p - vec3(0.0, 1.472, 0.0); float ins = smoothstep(0.112, 0.1, length(q - vec3(0.0, 0.12, 0.0))); L.c *= 1.0 - ins * 0.5; float sm = band(q.x, 0.0, 0.0018) * step(0.16, q.y); L.c *= 1.0 - sm * 0.4;
} else if (uStuff == 50) { // trainers
  float sole = step(p.y, 0.029 + 0.01 * smoothstep(0.0, 0.08, p.z)); vec3 up = uTint; float lx = ax - 0.094; float tongue = front * step(abs(lx), 0.024) * step(p.z, -0.005) * step(-0.095, p.z) * step(0.055, p.y); L.c = mix(up, up * 0.8, tongue); float lace = tongue * band(fract(p.z * 62.0), 0.5, 0.2); L.c = mix(L.c, vec3(0.9), lace); L.h += lace * 0.0016; float sw = step(0.032, abs(lx)) * band(p.y - 0.055 + p.z * 0.22, 0.0, 0.007) * step(p.z, 0.04) * step(-0.1, p.z); L.c = mix(L.c, uTint2, sw); L.c *= 1.0 + weave(p, 900.0) * 0.06 * near1; float toe = step(p.z, -0.128); L.c = mix(L.c, L.c * 0.86, toe); L.c = mix(L.c, vec3(0.84, 0.83, 0.8), sole); L.h += sole * step(0.5, fract((p.z + p.x) * 90.0)) * step(p.y, 0.012) * 0.001; L.c *= 1.0 - sole * 0.3 * step(p.y, 0.012); L.r = mix(0.75, 0.6, sole);
} else if (uStuff == 51) { float sole = step(p.y, 0.018); float lx = ax - 0.094; L.c = mix(L.c, vec3(0.02, 0.018, 0.016), sole); float cap = band(p.z, -0.12, 0.0016) * step(0.02, p.y); L.c *= 1.0 - cap * 0.5; L.h -= cap * 0.001; float lace = front * step(abs(lx), 0.016) * step(p.z, -0.015) * step(-0.08, p.z) * step(0.05, p.y) * band(fract(p.z * 60.0), 0.5, 0.16); L.c = mix(L.c, L.c * 0.4, lace); L.h += lace * 0.001; float cre = n3(p * vec3(60.0, 60.0, 160.0)) - 0.5; L.h += cre * 0.0008 * step(p.z, -0.05); L.r = mix(0.3, 0.8, sole) + soft * 0.1;
} else if (uStuff == 60) { L.c *= 1.0 + weave(p, 700.0) * 0.1 * near1; L.r = 0.85; float b = step(0.1, p.z); float z1 = b * max(band(p.y, 1.16, 0.004), band(p.y, 1.28 - ax * ax * 2.0, 0.004)); L.c = mix(L.c, vec3(0.08), z1); float tape = b * band(p.y, 0.98, 0.012); L.c = mix(L.c, vec3(0.7, 0.72, 0.72), tape); L.c *= mix(1.0, 0.45, 1.0 - b);
  if (uTint2.r > 0.5) { float lg = step(0.4, p.z) * dotAt(p.xy, vec2(0.0, 1.13), 0.11); L.c = mix(L.c, vec3(0.95), lg); float mk = step(0.4, p.z) * dotAt(p.xy, vec2(0.0, 1.13), 0.085) * step(0.0, sin(p.y * 90.0)); L.c = mix(L.c, uTint, mk); }
} else if (uStuff == 61) { L.r = 0.3; L.m = 0.6; }
else if (uStuff == 62) { float fr = n3(p * vec3(240.0, 120.0, 160.0)); L.c = mix(vec3(0.2, 0.11, 0.05), vec3(0.42, 0.26, 0.13), fr) ; L.c = mix(L.c, vec3(0.08, 0.05, 0.03), step(0.05, p.y - 0.3 + p.z * 0.4) * step(-0.2, p.z) * 0.7 * smoothstep(0.35, 0.65, n3(p * 12.0))); float ey = dotAt(vec2(ax, p.y), vec2(0.03, 0.442), 0.0085) * step(p.z, -0.29); L.c = mix(L.c, vec3(0.01), ey); float ns = step(p.z, -0.374); L.c = mix(L.c, vec3(0.015), ns); L.r = mix(0.9, 0.12, max(ey, ns)); L.h += fr * 0.004; float col = band(dot(p.yz, vec2(0.75, -0.66)), 0.405, 0.008) * step(p.z, -0.15); L.c = mix(L.c, vec3(0.6, 0.06, 0.06), col); }
else if (uStuff == 63) { L.c = vec3(0.8, 0.75, 0.64) * (1.0 + weave(p, 520.0) * 0.1 * near1); float pr = step(ax, 1.0) * dotAt(p.zy, vec2(0.0, -0.34), 0.085) * (1.0 - dotAt(p.zy, vec2(0.0, -0.34), 0.07)); pr = max(pr, step(abs(p.z), 0.06) * (band(p.y, -0.32, 0.008) + band(p.y, -0.345, 0.008) + band(p.y, -0.37, 0.008)) * step(0.3, fract(p.z * 60.0 + floor(p.y * 40.0) * 0.37))); L.c = mix(L.c, uTint, clamp(pr, 0.0, 1.0) * 0.85); L.r = 0.95; }
else if (uStuff == 64) { float cr = n3(p * 60.0) - 0.5; L.c = uTint * (1.0 + cr * 0.2); L.h += cr * 0.004; float lg = dotAt(p.zy, vec2(0.0, -0.36), 0.06); L.c = mix(L.c, uTint2, lg); L.r = 0.8; }
else if (uStuff == 65) { L.c = uTint * (1.0 + soft * 0.3); L.h += (n3(p * 500.0) - 0.5) * 0.0005; float st = band(abs(p.z), 0.185, 0.0015) * step(0.3, fract(p.y * 120.0)); L.c = mix(L.c, L.c * 2.0, st); float ls = step(abs(p.z), 0.02) * step(-0.17, p.y) * step(p.y, -0.09); L.c = mix(L.c, vec3(0.6, 0.48, 0.25), ls); L.m = ls; L.r = 0.35; }
if (uStuff == 41 || uStuff == 42 || uStuff == 43 || uStuff == 44 || uStuff == 46 || uStuff == 47) { vec3 q = p - vec3(0.0, 1.472, 0.0); float under = step(q.y, uStuff == 41 ? 0.146 - q.z * 0.28 : uStuff == 43 ? 0.158 : 0.152 - q.z * 0.1); if (length(q.xz) > 0.135) under = 0.0; float str = n3(vec3(atan(q.x, q.z) * 46.0, q.y * 34.0, uSeed)); L.c = mix(L.c, uTint2 * (0.6 + str * 0.7), under); L.r = mix(L.r, 0.6, under); }
L.c *= mix(0.55, 1.0, vOpen);
diffuseColor.rgb = L.c * diffuse;
`;

/** GFX-MAP, step 189: what a screen gives: how far off it is (squared), how much this faces it, how much this is before it. */
export const SCREEN_LIGHT = `${PED_MODEL.screenLight.level.toFixed(4)} * (${PED_MODEL.screenLight.round.toFixed(2)} + ${(1 - PED_MODEL.screenLight.round).toFixed(2)} * face) * max(0.0, ahead) / (far2 + 0.06)`;
/** The phone somebody holds: where it is and how bright (0: none), which way its screen looks, its colour. */
export interface HeldLight {
  uScreen: { value: THREE.Vector4 };
  uScreenWay: { value: THREE.Vector3 };
  uScreenTint: { value: THREE.Color };
}
export const heldLight = (): HeldLight => ({ uScreen: { value: new THREE.Vector4(0, 0, 0, 0) }, uScreenWay: { value: new THREE.Vector3(0, 0, 1) }, uScreenTint: { value: new THREE.Color(1, 1, 1) } });
/** `at`: the phone, its screen towards its +z. */
export function holdScreen(l: HeldLight, at: THREE.Matrix4, color: THREE.Color, level: number): void {
  const e = at.elements;
  l.uScreen.value.set(e[12]!, e[13]!, e[14]!, level);
  l.uScreenWay.value.set(e[8]!, e[9]!, e[10]!).normalize();
  l.uScreenTint.value.set(0xe8f0ff).lerp(color, PED_MODEL.screenLight.tint);
}

export interface Dye {
  stuff: Stuff;
  tint: number;
  tint2?: number;
  skin?: number;
  seed?: number;
  stubble?: number;
  old?: number;
  fill?: number;
  still?: boolean;
}

/** The stock shader, taught to dress a body. `whole`: every part of somebody at once, each vertex saying which (`aPart`). */
function dress(s: { vertexShader: string; fragmentShader: string }, whole: boolean): void {
  let pars = PARS.replace('uniform float uFill;', `uniform float uFill;\nuniform float uFill2;\nuniform float uOld;\nuniform float uGone;\nuniform vec4 uScreen;\nuniform vec3 uScreenWay;\nuniform vec3 uScreenTint;\n${DISSOLVE_HASH}`);
  if (whole) {
    for (const line of ['uniform int uStuff;', 'uniform vec3 uTint;', 'uniform vec3 uTint2;', 'uniform float uFill2;', 'uniform float uOld;']) pars = pars.replace(`${line}\n`, '');
    pars = `flat varying int vPart;
uniform int uStuffs[${SLOTS}];
uniform vec3 uTints[${SLOTS}];
uniform vec3 uTint2s[${SLOTS}];
uniform float uFill2s[${SLOTS}];
uniform float uOlds[${SLOTS}];
#define uStuff uStuffs[vPart]
#define uTint uTints[vPart]
#define uTint2 uTint2s[vPart]
#define uFill2 uFill2s[vPart]
#define uOld uOlds[vPart]
${pars}`;
  }
  s.vertexShader = s.vertexShader
    .replace('#include <common>', `#include <common>\nattribute float aOpen;\nvarying vec3 vB;\nvarying vec3 vBn;\nvarying float vOpen;${whole ? `\nattribute float aPart;\nflat varying int vPart;\nuniform float uHide[${SLOTS}];` : ''}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\nvB = position;\nvBn = normal;\nvOpen = aOpen;${whole ? '\nvPart = int(aPart + 0.5);' : ''}`);
  // A part that is put away (the hand that is not the one in use) is sent off the screen.
  if (whole) s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nif (uHide[vPart] > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', `#include <common>\n${pars}`)
    // Somebody coming or going (`Person.there`): a pixel at a time, as the town does.
    .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uGone > 0.0 && dissolveHash() < uGone) discard;')
    .replace('#include <color_fragment>', MAIN)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(L.r, 0.04, 1.0);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = L.m;')
    .replace('#include <normal_fragment_maps>', 'normal = bump(normal, L.h, gl_FrontFacing ? 1.0 : -1.0);')
    // Skin lets a little red light round the edge of a shadow; people indoors are lit by the shop.
    .replace('#include <opaque_fragment>', `if (uStuff == 30 || uStuff == 31) { float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.5); outgoingLight += diffuseColor.rgb * vec3(0.16, 0.05, 0.03) * (0.35 + rim * 0.7) * max(0.25, dot(outgoingLight, vec3(0.5))); }
if (uStuff == 40) { float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += diffuseColor.rgb * rim * 0.5 * dot(outgoingLight, vec3(0.6)); }
outgoingLight += diffuseColor.rgb * uFill;
if (uScreen.w > 0.0) {
  vec3 to = (viewMatrix * vec4(uScreen.xyz, 1.0)).xyz + vViewPosition;
  float far2 = dot(to, to);
  to /= sqrt(far2 + 0.00001);
  float face = max(0.0, dot(normal, to));
  float ahead = -dot((viewMatrix * vec4(uScreenWay, 0.0)).xyz, to);
  outgoingLight += diffuseColor.rgb * uScreenTint * (uScreen.w * ${SCREEN_LIGHT});
}
#include <opaque_fragment>`);
}

/** One garment's material. They share a program; only the uniforms differ. */
export function dyed(d: Dye): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.FrontSide, envMapIntensity: 0.4 });
  const u = {
    uStuff: { value: STUFF[d.stuff] as number },
    uTint: { value: new THREE.Color(d.tint) },
    uTint2: { value: new THREE.Color(d.tint2 ?? 0x888888) },
    uSkin: { value: new THREE.Color(d.skin ?? 0xd0a080) },
    uSeed: { value: d.seed ?? 0 },
    uFill: { value: d.fill ?? 0 },
    uFill2: { value: d.stubble ?? 0 },
    uOld: { value: d.old ?? 0 },
    uGone: { value: 0 },
    ...heldLight(),
  };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    dress(s, false);
  };
  m.customProgramCacheKey = () => (d.still ? 'people-still' : 'people');
  // Whoever is indoors is lit by the shop.
  return d.fill ? m : lampLit(m);
}

/** Detail level (0 finest) for somebody `d` metres off who is at level `now`: the level they have is kept `keep` past its line. */
export function levelFor(d: number, now: number, c: { near: number; mid: number; keep: number }): number {
  return d < (now === 0 ? c.near + c.keep : c.near) ? 0 : d < (now <= 1 ? c.mid + c.keep : c.mid) ? 1 : 2;
}

/** The same for somebody who stands about (a shopkeeper, a customer), who is never at the finest: `GFX.keepers.near`. */
export const standingLevel = (d: number, now: number): 1 | 2 => (d < GFX.keepers.near + (now === 1 ? GFX.people.keep : 0) ? 1 : 2);

/** How many parts one material can dress (nobody is made of more than fifteen). */
export const SLOTS = 16;

/**
 * GFX-MAP: one material for the whole of somebody, so that they are one draw and not ten. The dyes are held in lists, by the
 * part's place in `dyes`; skin, seed and fill are the same all over a person and are said once (the first to give them).
 */
export function dyedWhole(dyes: readonly Dye[]): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ side: THREE.FrontSide, envMapIntensity: 0.4 });
  const list = <T>(of: (d: Dye | undefined) => T): T[] => Array.from({ length: SLOTS }, (_, i) => of(dyes[i]));
  const u = {
    uStuffs: { value: list((d) => (d ? (STUFF[d.stuff] as number) : 0)) },
    uTints: { value: list((d) => new THREE.Color(d?.tint ?? 0)) },
    uTint2s: { value: list((d) => new THREE.Color(d?.tint2 ?? 0x888888)) },
    uFill2s: { value: list((d) => d?.stubble ?? 0) },
    uOlds: { value: list((d) => d?.old ?? 0) },
    uHide: { value: list(() => 0) },
    uGone: { value: 0 },
    ...heldLight(),
    uSkin: { value: new THREE.Color(dyes.find((d) => d.skin !== undefined)?.skin ?? 0xd0a080) },
    uSeed: { value: dyes.find((d) => d.seed !== undefined)?.seed ?? 0 },
    uFill: { value: dyes.find((d) => d.fill)?.fill ?? 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    dress(s, true);
  };
  m.customProgramCacheKey = () => 'people-whole';
  return u.uFill.value ? m : lampLit(m);
}

/**
 * The parts of somebody as one geometry, with `aPart` (the part's place in the list) on every vertex. The parts are shared
 * and are not touched. Null if they cannot be joined: too many for the material, none, or not all indexed alike.
 */
export function wholeOf(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry | null {
  if (!parts.length || parts.length > SLOTS) return null;
  const indexed = parts[0]!.index !== null;
  const names = Object.keys(parts[0]!.attributes);
  let verts = 0;
  let tris = 0;
  for (const g of parts) {
    if ((g.index !== null) !== indexed || names.some((n) => !g.getAttribute(n)) || Object.keys(g.attributes).length !== names.length) return null;
    verts += g.getAttribute('position').count;
    tris += g.index ? g.index.count : 0;
  }
  const out = new THREE.BufferGeometry();
  for (const n of names) {
    const first = parts[0]!.getAttribute(n) as THREE.BufferAttribute;
    const array = new (first.array.constructor as new (n: number) => THREE.TypedArray)(verts * first.itemSize);
    let at = 0;
    for (const g of parts) {
      const a = g.getAttribute(n) as THREE.BufferAttribute;
      if (a.itemSize !== first.itemSize || a.array.constructor !== first.array.constructor) return null;
      array.set(a.array, at);
      at += a.array.length;
    }
    out.setAttribute(n, new THREE.BufferAttribute(array, first.itemSize, first.normalized));
  }
  const which = new Float32Array(verts);
  const index = indexed ? new Uint32Array(tris) : null;
  let v = 0;
  let i = 0;
  parts.forEach((g, k) => {
    const n = g.getAttribute('position').count;
    which.fill(k, v, v + n);
    if (index) {
      const src = g.index!.array;
      for (let j = 0; j < src.length; j++) index[i++] = src[j]! + v;
    }
    v += n;
  });
  out.setAttribute('aPart', new THREE.BufferAttribute(which, 1));
  if (index) out.setIndex(new THREE.BufferAttribute(index, 1));
  return out;
}
