import * as THREE from 'three';
import { SCREEN } from '../config';
import type { Rng } from '../core/rng';
import type { Kit } from './kit';
import type { Room } from './taproom';

/**
 * GFX-MAP, step 414: the great screens at Tottenham Court Road. One moving picture over all the fronts, drawn by the graphics
 * card; the words lie on a sheet painted once. Of nobody and no real thing: a globe, a pile of parcels, a chair that puts
 * itself together, sparks from a stick, a telephone in half a mask, a shirt.
 */
interface Ad {
  readonly words: readonly [string, string];
  /** What it throws on the pavement (linear). */
  readonly glow: readonly [number, number, number];
}
export const ADS: readonly Ad[] = [
  { words: ['CIVIC ONE', 'LIVE · PAVEMENT REPORTS AS THEY HAPPEN'], glow: [0.16, 0.3, 0.85] },
  { words: ['THE GREAT PILE', 'EVERYTHING. ALSO, MORE.'], glow: [0.95, 0.16, 0.1] },
  { words: ['FURNITURE', 'STEP 1 OF 312'], glow: [0.2, 0.62, 0.26] },
  { words: ['ASH & TWIGG', 'STICKS. SINCE TUESDAY.'], glow: [0.62, 0.3, 0.42] },
  { words: ['PHONE OF THE OPERA', 'HE IS INSIDE YOUR POCKET'], glow: [0.6, 0.16, 0.12] },
  { words: ['CLEARROOM', 'NOW WITH EVEN LESS'], glow: [0.95, 0.95, 0.95] },
];
const TICKER = 'PATROL "AWARE OF REPORTS"  ·  NATION ASKED TO CHECK ITS POCKETS  ·  PIGEON OPENS TO MIXED REVIEWS  ·  ';

/** Which is on at `t` s, and how far through it is (0..1). */
export function showing(t: number): { ad: number; far: number } {
  const at = t / SCREEN.each;
  return { ad: Math.floor(at) % ADS.length, far: at - Math.floor(at) };
}

/** Its light on the street: goes over to the next one's while the picture does. */
export function screenGlow(t: number): [number, number, number] {
  const { ad, far } = showing(t);
  const last = ADS[(ad + ADS.length - 1) % ADS.length]!.glow;
  const s = Math.min(1, (far * SCREEN.each) / SCREEN.change);
  const k = s * s * (3 - 2 * s);
  return ADS[ad]!.glow.map((v, i) => last[i]! + (v - last[i]!) * k) as [number, number, number];
}

/** Metres along the whole wall from its middle, `u` (0..1) of the way along its `n`th front. */
export const across = (n: number, u: number): number => (n - 1 + u - 0.5) * SCREEN.front;

/** The part of it on the `n`th front: from x0 to x1, y0 to y1, z out; and its light on the paving. */
export function greatScreen(k: Kit, n: number, x0: number, x1: number, y0: number, y1: number, z: number): void {
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  const [uv, p] = [g.getAttribute('uv'), g.getAttribute('position')];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, across(n, uv.getX(i)), p.getY(i) - y0);
  k.add('sig:screen', g);
  const { out, up } = SCREEN.spill;
  k.add('screenSpill', new THREE.PlaneGeometry(x1 - x0, out, 6, 10).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, up, out / 2), 0xffffff, (v) => (1 - v.z / out) ** 1.6);
}

/** One laid flat over the doors, from z0 to z1: the foot of the same picture, over the news. */
export function ceilingScreen(k: Kit, n: number, x0: number, x1: number, y: number, z0: number, z1: number): void {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  const [uv, p] = [g.getAttribute('uv'), g.getAttribute('position')];
  for (let i = 0; i < uv.count; i++) uv.setXY(i, across(n, (p.getX(i) - x0) / (x1 - x0)), 2 + p.getZ(i));
  k.add('sig:screen', g);
}

/** Step 415: a set tuned to the same, with only the middle of the picture: its foot at y, its face at z. */
export function television(k: Kit, x: number, y: number, z: number, w: number, h: number): void {
  k.box('shop', x, y - 0.02, z, w + 0.04, h + 0.04, 0.03, 0x111214);
  const g = new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z + 0.017);
  const uv = g.getAttribute('uv');
  const [x0, y0, x1, y1] = SCREEN.set;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, x0 + uv.getX(i) * (x1 - x0), y0 + uv.getY(i) * (y1 - y0));
  k.add('sig:screen', g);
}

/** One on a bracket in the far corner of a room, up by the ceiling and turned to it, where such places have one. */
export function cornerSet(k: Kit, q: Room, goods: string): void {
  if (q.depth < 2.2 || q.x1 - q.x0 < 3.4 || ((q.look * 7) % 10) / 10 >= (SCREEN.sets[goods] ?? 0)) return;
  const side = q.open?.[1] ? -1 : 1;
  if (side < 0 && q.open?.[0]) return;
  k.move(side > 0 ? q.x1 - 0.42 : q.x0 + 0.42, 2.02, -q.depth + 0.4, () => {
    television(k, 0, 0, 0, 0.98, 0.58);
    k.rod('shop', [0, 0.3, -0.02], [0, 0.36, -0.36], 0.018, 0x1c1c1e, 5);
  }, -side * 0.6, 0.12);
}

/** The hall behind the glass, `deep` m to its back: the whole picture again, small, on its end wall, and people before it. */
export function screenHall(k: Kit, w: number, deep: number, r: Rng): void {
  const [x0, x1, y0, y1, z] = [0.5, w - 0.5, 0.35, 3.05, -deep + 0.06];
  const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate(w / 2, (y0 + y1) / 2, z);
  const uv = g.getAttribute('uv');
  const tall = 9.6;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, ((uv.getX(i) - 0.5) * tall * (x1 - x0)) / (y1 - y0), uv.getY(i) * tall);
  k.add('sig:screen', g);
  if (deep < 1.6) return;
  // Looking at it, their backs to the street.
  for (let x = 1.1 + r.next(); x < w - 0.8; x += 1 + r.next() * 1.8) if (Math.abs(x - w / 2) > 0.8) k.somebody(x, 0.02, -deep * (0.4 + 0.25 * r.next()), Math.PI + (r.next() - 0.5) * 0.7, SCREEN.coats[r.int(SCREEN.coats.length)]!);
}

const time = { value: 0 };
/** Seconds since the page began. */
export function playScreens(t: number): void {
  time.value = t % (SCREEN.each * ADS.length);
}
export const playing = (): number => time.value;

function words(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  [c.width, c.height] = [2048, 1024];
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  const line = (s: string, x: number, y: number, size: number, most: number): void => {
    g.font = `bold ${size}px ${SCREEN.face}`;
    g.fillText(s, x, y, most);
  };
  ADS.forEach(({ words: [head, sub] }, i) => {
    const [x, y] = [(i % 2) * 1024 + 512, Math.floor(i / 2) * 256];
    line(head, x, y + 96, 128, 980);
    line(sub, x, y + 200, 48, 980);
  });
  // The ticker, as long as the sheet is wide, so that it runs round.
  g.font = `bold 46px ${SCREEN.face}`;
  g.textAlign = 'left';
  g.save();
  g.translate(0, 800);
  g.scale(2048 / (Number(g.measureText(TICKER).width) || 2048), 1);
  g.fillText(TICKER, 0, 0);
  g.restore();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const PARS = /* glsl */ `
uniform float uScreen;
uniform sampler2D uWords;
varying vec2 vWall;
float scH(float n) { return fract(sin(n * 91.345) * 47453.5453); }
float scBox(vec2 p, vec2 b, float r) { vec2 d = abs(p) - b + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float scIn(float d) { return 1.0 - smoothstep(-0.03, 0.03, d); }
mat2 scR(float a) { return mat2(cos(a), sin(a), -sin(a), cos(a)); }
vec3 scGlobe(vec2 p, float s) {
  vec3 col = mix(vec3(0.02, 0.05, 0.16), vec3(0.07, 0.16, 0.4), p.y / 13.0);
  vec2 q = p - vec2(0.0, 4.9);
  float r = length(q);
  float ring = fract(r * 0.22 - s * 0.35);
  col += vec3(0.12, 0.3, 0.7) * smoothstep(0.88, 1.0, ring) * exp(-r * 0.09);
  if (r < 3.1) {
    vec3 n = vec3(q, sqrt(9.61 - r * r)) / 3.1;
    n.yz = scR(0.35) * n.yz;
    vec2 at = vec2(atan(n.x, n.z) + s * 0.4, asin(clamp(n.y, -1.0, 1.0)));
    float land = sin(at.x * 2.0 + sin(at.y * 3.0) * 1.3) * cos(at.y * 2.6 + sin(at.x * 3.0) * 0.8) + 0.35 * sin(at.x * 7.0 + at.y * 5.0);
    vec2 grid = abs(fract(at * 3.8197) - 0.5);
    col = mix(vec3(0.04, 0.16, 0.45), vec3(0.75, 0.84, 0.95), smoothstep(-0.02, 0.05, land));
    col = mix(col, vec3(0.45, 0.7, 1.0), 0.45 * smoothstep(0.46, 0.5, max(grid.x, grid.y)));
    float beat = fract(s * 0.8 + scH(floor(at.x * 1.5)));
    vec2 pin = (fract(at * 1.5) - 0.5) / 1.5;
    col = mix(col, vec3(1.0, 0.12, 0.1), step(length(pin), 0.05) + (1.0 - beat) * step(abs(length(pin) - beat * 0.25), 0.012));
    float ndl = dot(normalize(vec3(-0.5, 0.6, 0.65)), vec3(q, sqrt(9.61 - r * r)) / 3.1);
    col *= 0.35 + 0.85 * max(0.0, ndl);
    col += vec3(0.2, 0.45, 1.0) * pow(r / 3.1, 6.0) * 0.6;
  }
  return col;
}
vec3 scPile(vec2 p, float s, float f) {
  vec3 col = mix(vec3(0.42, 0.03, 0.03), vec3(0.86, 0.1, 0.08), smoothstep(0.0, 11.0, p.y + sin(p.x * 0.35 + s * 0.3)));
  vec2 c = vec2(1.15, 0.92);
  float i = floor(p.x / c.x);
  float mid = (i + 0.5) * c.x;
  float most = 1.0 + 6.5 * exp(-mid * mid / 22.0) + 1.5 * scH(i + 3.0);
  float had = most * smoothstep(0.0, 0.85, f);
  float down = floor(had);
  float j = floor((p.y - 1.8) / c.y);
  // The next comes from above, faster and faster, and lands on the last.
  float fall = (1.0 - pow(fract(had), 2.0)) * 9.0;
  float y = p.y - 1.8 - down * c.y - fall;
  vec2 q = vec2(fract(p.x / c.x) - 0.5, fract((p.y - 1.8) / c.y) - 0.5) * c;
  float id = i * 17.0 + j;
  bool on = j >= 0.0 && j < down;
  if (!on && y > 0.0 && y < c.y && f < 0.85 && p.y > 1.8) { q.y = y - c.y * 0.5; id = i * 17.0 + down; on = true; }
  if (on) {
    float d = scBox(q, vec2(0.55, 0.44), 0.05);
    float h = scH(id);
    vec3 box = h < 0.35 ? vec3(0.76, 0.55, 0.33) : h < 0.55 ? vec3(0.95, 0.9, 0.8) : h < 0.75 ? vec3(0.93, 0.7, 0.2) : h < 0.9 ? vec3(0.13, 0.27, 0.5) : vec3(0.1, 0.42, 0.33);
    vec3 band = h < 0.35 ? vec3(0.55, 0.38, 0.22) : vec3(0.8, 0.12, 0.1);
    box = mix(box, band, step(abs(q.x + (h - 0.5) * 0.3), 0.07));
    if (h > 0.55) box = mix(box, band, step(abs(q.y), 0.06));
    box *= 0.72 + 0.4 * (q.y / 0.92 + 0.5) - 0.18 * smoothstep(0.35, 0.55, q.x);
    col = mix(col * 0.55, box, scIn(d));
  }
  return col;
}
vec3 scChair(vec2 p, float s, float f) {
  vec3 col = mix(vec3(0.07, 0.17, 0.09), vec3(0.2, 0.42, 0.22), smoothstep(12.0, 0.0, length(p - vec2(0.0, 5.0))));
  vec2 sq = abs(fract(p * 0.5) - 0.5);
  col += 0.035 * smoothstep(0.48, 0.5, max(sq.x, sq.y));
  float open_ = 1.0 - smoothstep(0.12, 0.55, f) + smoothstep(0.86, 1.0, f);
  // Seat, back slats, legs: each from its own corner of the wall.
  for (int n = 0; n < 8; n++) {
    float k = float(n);
    vec4 b = n == 0 ? vec4(0.0, 4.35, 1.95, 0.32) : n < 4 ? vec4(0.0, 6.35 + (k - 1.0) * 0.72, 1.1, 0.2) : n < 6 ? vec4((k - 4.5) * 2.3, 6.3, 0.14, 1.75) : vec4((k - 6.5) * 3.1, 3.0, 0.2, 1.15);
    float a = k * 0.785 + 0.4;
    float way = open_ * (0.7 + 0.3 * sin(s * 0.7 + k));
    vec2 q = p - b.xy - vec2(cos(a) * 9.0, sin(a) * 3.0) * way;
    q = scR(way * (2.0 + scH(k) * 3.0) * (scH(k + 9.0) < 0.5 ? -1.0 : 1.0)) * q;
    float d = scBox(q, b.zw, 0.05);
    vec3 wood = mix(vec3(0.86, 0.68, 0.44), vec3(0.95, 0.8, 0.57), 0.5 + 0.5 * sin((b.z > b.w ? q.y : q.x) * 40.0 + sin((b.z > b.w ? q.x : q.y) * 3.0) * 2.0));
    wood *= 0.86 + 0.14 * step(0.0, b.z > b.w ? q.y : -q.x);
    col = mix(col, col * 0.5, scIn(scBox(q + vec2(-0.12, 0.14), b.zw, 0.05)) * 0.7);
    col = mix(col, wood, scIn(d));
    col = mix(col, vec3(0.2, 0.2, 0.22), scIn(length(vec2(abs(q.x) - b.z + 0.13, abs(q.y) - b.w + 0.13)) - 0.05));
  }
  return col;
}
vec3 scSticks(vec2 p, float s) {
  vec3 col = mix(vec3(0.05, 0.01, 0.07), vec3(0.26, 0.08, 0.24), smoothstep(10.0, 0.0, length(p - vec2(0.0, 5.0))));
  float star = scH(floor(p.x * 3.0) + floor(p.y * 3.0) * 57.0);
  col += vec3(0.8, 0.7, 0.9) * step(0.965, star) * smoothstep(0.2, 0.0, length(fract(p * 3.0) - 0.5)) * (0.5 + 0.5 * sin(s * 3.0 + star * 900.0));
  float a = sin(s * 1.3) * 0.5;
  vec2 tip = vec2(sin(s * 1.3) * 2.2, 5.6 + cos(s * 2.6) * 0.9);
  vec2 q = scR(-0.5 + a) * (p - tip);
  float rod = scBox(q + vec2(0.0, 1.9), vec2(0.055 + 0.05 * clamp(-q.y / 3.8, 0.0, 1.0), 1.9), 0.04);
  col = mix(col, mix(vec3(0.5, 0.3, 0.16), vec3(0.8, 0.55, 0.3), step(q.x, 0.0)), scIn(rod));
  for (int n = 0; n < 26; n++) {
    float k = float(n);
    float age = fract(s * 0.45 + k / 26.0);
    float then = s - age / 0.45;
    vec2 from = vec2(sin(then * 1.3) * 2.2, 5.6 + cos(then * 2.6) * 0.9);
    float w = scH(k + floor(s * 0.45 + k / 26.0)) * 6.283;
    vec2 at = from + vec2(cos(w), sin(w)) * age * 5.5 * (0.35 + scH(k * 3.0)) - vec2(0.0, age * age * 2.6);
    float d = length(p - at);
    col += mix(vec3(1.0, 0.85, 0.5), vec3(1.0, 0.35, 0.15), age) * (1.0 - age) * (0.02 / (d * d + 0.012));
  }
  float d = length(p - tip);
  return min(col + vec3(1.0, 0.85, 0.55) * 0.22 / (d * d + 0.1), vec3(1.0));
}
vec3 scOpera(vec2 p, float s, float f) {
  float gap = 2.6 + 1.9 * smoothstep(0.05, 0.4, f) - 4.0 * smoothstep(0.9, 1.0, f);
  float beam = smoothstep(2.6 + 0.12 * p.y, 0.5, abs(p.x - (p.y - 3.0) * 0.12 * sin(s * 0.5)));
  vec3 col = vec3(0.02, 0.015, 0.02) + vec3(0.55, 0.46, 0.33) * beam * smoothstep(-2.0, 12.0, p.y);
  vec2 q = scR(sin(s * 0.9) * 0.1) * (p - vec2(0.0, 5.0 + sin(s * 1.4) * 0.12));
  float body = scBox(q, vec2(1.35, 2.6), 0.28);
  col = mix(col, vec3(0.78, 0.6, 0.27), scIn(body));
  col = mix(col, mix(vec3(0.02, 0.03, 0.05), vec3(0.16, 0.2, 0.28), smoothstep(-2.0, 3.0, q.y + q.x)), scIn(scBox(q, vec2(1.23, 2.47), 0.2)));
  // Half a mask, on the right side of its face; the other eye is its own.
  vec2 m = q - vec2(0.42, 0.35);
  float mask = max(length(m * vec2(1.0, 0.72)) - 1.12, -(q.x + 0.05));
  mask = max(mask, -(length((q - vec2(0.02, -0.95)) * vec2(1.0, 1.3)) - 0.52));
  float eye = length((q - vec2(0.62, 0.5)) * vec2(1.0, 1.9)) - 0.33;
  float brow = smoothstep(0.1, 0.0, abs(length((q - vec2(0.62, 0.25)) * vec2(1.0, 1.0)) - 0.72)) * step(0.5, q.y);
  col = mix(col, vec3(0.95, 0.93, 0.88) * (0.72 + 0.3 * smoothstep(1.3, 0.0, length(m - vec2(0.1, 0.5)))) - 0.12 * brow, scIn(max(mask, -eye)) * step(body, -0.12));
  float blink = step(0.06, fract(s * 0.27));
  col += vec3(0.4, 0.8, 1.0) * smoothstep(0.2, 0.0, length((q - vec2(-0.5, 0.5)) * vec2(1.0, 1.0 + 9.0 * (1.0 - blink))) - 0.05);
  col += vec3(0.4, 0.8, 1.0) * 0.8 * smoothstep(0.17, 0.0, length((q - vec2(0.62, 0.5)) * vec2(1.0, 1.0 + 9.0 * (1.0 - blink))) - 0.04);
  float e = abs(p.x) - gap;
  if (e > 0.0) {
    float fold = sin(p.x * 4.2 + sin(p.y * 0.5 + s * 0.8) * 0.5) * 0.5 + 0.5;
    col = mix(vec3(0.16, 0.01, 0.02), vec3(0.66, 0.06, 0.07), fold * fold) * (0.55 + 0.45 * smoothstep(0.0, 9.0, p.y));
    col = mix(col, vec3(0.85, 0.62, 0.25), smoothstep(0.12, 0.05, abs(e - 0.1)));
    col *= smoothstep(-0.2, 0.5, e) * 0.4 + 0.6;
  }
  return col;
}
vec3 scShirt(vec2 p, float s) {
  vec3 col = vec3(0.93, 0.93, 0.92) - 0.1 * smoothstep(3.0, 13.0, length(p - vec2(-1.0, 6.0)));
  vec2 hook = vec2(0.0, 8.3);
  vec2 q = scR(sin(s * 0.8) * 0.045) * (p - hook);
  vec2 sh = q + vec2(-0.35, 0.3);
  for (int n = 0; n < 2; n++) {
    vec2 u = n == 0 ? sh : q;
    vec2 v = vec2(abs(u.x), u.y);
    float tee = scBox(v + vec2(0.0, 3.4), vec2(1.35 - 0.05 * u.y * 0.2, 2.1), 0.12);
    tee = min(tee, scBox(scR(0.62) * (v - vec2(1.62, -2.0)), vec2(0.85, 0.5), 0.1));
    tee = max(tee, 0.55 - length((v + vec2(0.0, 1.18)) * vec2(1.0, 1.2)));
    float rail = min(scBox(scR(0.32) * (v - vec2(0.7, -1.02)), vec2(0.75, 0.045), 0.04), scBox(v + vec2(0.0, 0.5), vec2(0.03, 0.5), 0.02));
    if (n == 0) col -= 0.12 * (1.0 - smoothstep(-0.35, 0.35, min(tee, rail)));
    else {
      col = mix(col, vec3(0.35), scIn(rail));
      float fold = 0.035 * sin(u.x * 5.0 + u.y * 1.1) + 0.03 * sin(u.x * 11.0 - u.y * 2.0);
      col = mix(col, vec3(0.7, 0.71, 0.71) + fold - 0.08 * smoothstep(0.6, 1.4, u.x), scIn(tee));
    }
  }
  return mix(col, vec3(0.3), scIn(abs(p.y - 8.3) - 0.03));
}
vec3 scShow(float ad, vec2 p, float s, float f) {
  if (ad < 0.5) return scGlobe(p, s);
  if (ad < 1.5) return scPile(p, s, f);
  if (ad < 2.5) return scChair(p, s, f);
  if (ad < 3.5) return scSticks(p, s);
  if (ad < 4.5) return scOpera(p, s, f);
  return scShirt(p, s);
}`;

const MAIN = /* glsl */ `
{
  vec2 wide = fwidth(vWall / LED);
  float grain = 1.0 - smoothstep(0.25, 0.6, max(wide.x, wide.y));
  vec2 led = fract(vWall / LED) - 0.5;
  vec2 p = mix(vWall, (floor(vWall / LED) + 0.5) * LED, step(0.001, grain));
  float at = uScreen / EACH;
  // One goes over to the next square by square.
  float turn = fract(at) * EACH / CHANGE;
  vec2 sq = floor(p / 0.7);
  bool old = turn < 1.0 && scH(sq.x * 13.0 + sq.y * 71.0) * 0.6 + 0.4 * clamp(sq.x / 36.0 + 0.5, 0.0, 1.0) > turn;
  float ad = mod(floor(at) - (old ? 1.0 : 0.0) + ADS, ADS);
  float f = old ? 0.9999 : fract(at);
  float s = f * EACH;
  vec3 col = scShow(ad, p, s, f);
  // Its name to each side of the middle; it comes up as it starts.
  float in_ = smoothstep(0.08, 0.16, f);
  vec2 w = (vec2(abs(p.x) - FRONT, p.y - 6.3 + (1.0 - in_) * 0.7) / vec2(FRONT - 0.7, (FRONT - 0.7) * 0.25)) + 0.5;
  if (p.x < 0.0) w.x = 1.0 - w.x;
  vec2 dx = dFdx(vWall) / vec2(2.0 * (FRONT - 0.7), FRONT - 0.7);
  vec2 dy = dFdy(vWall) / vec2(2.0 * (FRONT - 0.7), FRONT - 0.7);
  if (w.x > 0.0 && w.x < 1.0 && w.y > 0.0 && w.y < 1.0) {
    vec2 uv = vec2((mod(ad, 2.0) + w.x) * 0.5, 1.0 - (floor(ad * 0.5) + 1.0 - w.y) * 0.25);
    float ink = textureGrad(uWords, uv, dx, dy).r;
    float under = textureGrad(uWords, uv + vec2(-0.0022, 0.0044), dx, dy).r;
    vec3 tone = ad > 4.5 ? vec3(0.1, 0.11, 0.12) : ad > 2.5 ? vec3(0.96, 0.8, 0.45) : vec3(1.0);
    if (ad < 4.5) col *= 1.0 - 0.6 * under * in_;
    col = mix(col, tone, ink * in_);
  }
  // The news along the foot.
  if (abs(p.y - 1.05) < 0.55) {
    vec2 uv = vec2((p.x + uTape) / 34.0, 1.0 - (800.0 - (p.y - 1.05) * 58.0) / 1024.0);
    col = mix(vec3(0.7, 0.1, 0.08), vec3(1.0), textureGrad(uWords, uv, vec2(dFdx(vWall.x) / 34.0, 0.0), vec2(0.0, dFdy(vWall.y) / 34.0)).r);
  }
  col *= mix(1.0, 1.25 * smoothstep(0.62, 0.3, length(led)), grain * 0.45);
  diffuseColor.rgb *= pow(clamp(col, 0.0, 1.0), vec3(2.2)) * POWER;
}`;

/** The screen's material and the one for its light, the same way `spill` is laid. */
export function screenStuff(): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
  const sheet = { value: words() };
  const f = (n: number): string => n.toFixed(4);
  const main = MAIN.replaceAll('LED', f(SCREEN.led)).replaceAll('EACH', f(SCREEN.each)).replaceAll('CHANGE', f(SCREEN.change)).replaceAll('ADS', f(ADS.length))
    .replaceAll('FRONT', f(SCREEN.front)).replaceAll('POWER', f(SCREEN.power)).replaceAll('uTape', `(uScreen * ${f(34 / (SCREEN.each * ADS.length))})`);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uScreen = time;
    shader.uniforms.uWords = sheet;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = uv;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <map_fragment>', main);
  };
  mat.customProgramCacheKey = () => 'great-screen';
  mat.userData.own = true;
  return mat;
}
