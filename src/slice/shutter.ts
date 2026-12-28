import * as THREE from 'three';
import { GFX, SHUTTERS } from '../config';
import { Cells } from '../map/cells';
import { hash01 } from '../map/geom2d';
import { lookOf } from './dining';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 411: the roller shutters of shops that keep day hours. A sheet hangs before the whole shopfront always;
 * how much of it is down is one number for the town (`uDown`, by the clock), and by day the material is not drawn at all.
 * `uv`: metres along (from `GRILLE` up: a grille, that the lit shop shows through), and metres below the roll.
 */
const GRILLE = 1000;
/** Step 465: how far a point of a grille is from the middle of the nearest bar, as part of a diamond, in the shader's words. */
export const toBar = [' + ', ' - '].map((s) => `abs(fract(vShut.x / ${SHUTTERS.lattice.wide.toFixed(3)}${s}up / ${SHUTTERS.lattice.tall.toFixed(3)}) - 0.5)`).reduce((a, b) => `min(${a}, ${b})`);
/**
 * Step 469: what a sign painter has put on a solid one, as how far a point is outside it (m), from its middle: a crown, a
 * telephone with one on it, a padlock, or a pair of eyes that are shut too. The same either way round, since a front may be seen so.
 */
const MURALS = /* glsl */ `
float muralBox(vec2 p, vec2 b) { vec2 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
float muralCrown(vec2 p) {
  float x = abs(p.x);
  float top = x < 0.34 ? mix(0.5, 0.06, x / 0.34) : mix(0.06, 0.44, (x - 0.34) / 0.38);
  float d = max(max((p.y - top) * 0.62, -0.42 - p.y), x - 0.52 - 0.23 * (p.y + 0.42));
  d = max(d, 0.02 - abs(p.y + 0.24));
  return min(d, min(length(p - vec2(0.0, 0.6)) - 0.08, length(vec2(x, p.y) - vec2(0.75, 0.54)) - 0.08));
}
float mural(float kind, vec2 p) {
  if (kind < 1.5) return muralCrown(p / 1.15) * 1.15;
  if (kind < 2.5) return min(abs(muralBox(p, vec2(0.42, 0.82)) - 0.06) - 0.035, min(muralCrown(p / 0.48) * 0.48, muralBox(p - vec2(0.0, 0.72), vec2(0.1, 0.012))));
  if (kind < 3.5) {
    float body = muralBox(p + vec2(0.0, 0.3), vec2(0.46, 0.36)) - 0.05;
    float hole = min(length(p + vec2(0.0, 0.2)) - 0.1, muralBox(p + vec2(0.0, 0.4), vec2(0.035, 0.16)));
    vec2 q = vec2(abs(p.x), p.y - 0.34);
    float bow = q.y > 0.0 ? abs(length(q) - 0.33) - 0.065 : max(abs(q.x - 0.33) - 0.065, -0.3 - q.y);
    return min(max(body, -hole), bow);
  }
  vec2 q = vec2(abs(p.x) - 0.74, p.y - 0.3);
  float d = max(abs(length(q) - 0.5) - 0.045, q.y + 0.12);
  for (int i = -2; i <= 2; i++) {
    float a = float(i) * 0.42;
    vec2 way = vec2(sin(a), -cos(a));
    float t = clamp(dot(q, way), 0.5, 0.74);
    d = min(d, length(q - way * t) - 0.032);
  }
  return d;
}`;
/** Step 627: what the years have done to a solid one: dull patches, a slat here and there that was changed, and where bills were torn off. */
const WEAR = /* glsl */ `
float wearHash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float wearNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wearHash(i), wearHash(i + vec2(1.0, 0.0)), f.x), mix(wearHash(i + vec2(0.0, 1.0)), wearHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** What is left of a bill, 0 to 1. */
float wearBill(vec2 p) {
  float cell = floor(p.x / 1.7);
  if (wearHash(vec2(cell, 3.0)) > 0.45) return 0.0;
  vec2 q = vec2(p.x - (cell + 0.35 + 0.3 * wearHash(vec2(cell, 4.0))) * 1.7, p.y - 1.35 - 0.35 * wearHash(vec2(cell, 5.0)));
  vec2 e = vec2(0.21, 0.3) - abs(q);
  float torn = wearNoise(p * 9.0) * 0.6 + wearNoise(p * 31.0) * 0.4;
  return step(0.0, min(e.x, e.y)) * step(0.46, torn);
}`;
/** How far they come down (m): more than any shopfront's glass is high, so that none is left short. */
const DROP = 3.2;

/** 0 rolled up, 1 down. */
export function shutterDown(hours: number): number {
  const [shut, open] = SHUTTERS.hours;
  const part = (x: number): number => Math.min(1, Math.max(0, x / SHUTTERS.takes));
  return hours >= open && hours < shut + SHUTTERS.takes ? Math.max(1 - part(hours - open), part(hours - shut)) : 1;
}

/** This shop's, if it has one: the same for every piece of it, and for every shop of its name. */
/** `shuts` (step 489): said outright, for a shop built by hand. */
export function shutterOf(s: { id: string; sign: string; shuts?: 'solid' | 'grille' }): { kind: 'solid' | 'grille'; color: number } | null {
  if (!s.shuts && !SHUTTERS.types.includes(s.id.replace(/^t_/, ''))) return null;
  const look = Math.imul(lookOf(s.sign) ^ 0x5bd1e995, 0x9e3779b1) >>> 0;
  const lot = (look % 1000) / 1000;
  if (!s.shuts && lot >= SHUTTERS.share) return null;
  return { kind: s.shuts ?? (lot < SHUTTERS.share * SHUTTERS.grille ? 'grille' : 'solid'), color: SHUTTERS.colors[(look >>> 12) % SHUTTERS.colors.length]! };
}

type Shop = readonly [number, number, number, number, string | null, string | null, ...unknown[]];
type Shops = readonly Shop[];

/** As far off as anybody asks (m). */
const REACH = Math.max(SHUTTERS.tables, GFX.chalk.shop);
const sorted = new WeakMap<Shops, Cells<Shop>>();
/** The map's shops by where they are, sorted once. */
function shopsBy(shops: Shops): Cells<Shop> {
  let c = sorted.get(shops);
  if (!c) {
    sorted.set(shops, (c = new Cells<Shop>(16)));
    for (const s of shops) c.add(s, Math.min(s[0], s[2]) - REACH, Math.min(s[1], s[3]) - REACH, Math.max(s[0], s[2]) + REACH, Math.max(s[1], s[3]) + REACH);
  }
  return c;
}

/** Does the shop nearest to (x, z), within `reach` (m), shut for the night? (`shops`: the map's rows, ax, az, bx, bz, type, name.) */
export function shutsBy(shops: Shops, x: number, z: number, reach: number = SHUTTERS.tables): boolean {
  let best = reach;
  let day = false;
  for (const [ax, az, bx, bz, type, name] of reach > REACH ? shops : shopsBy(shops).at(x, z)) {
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) [best, day] = [d, shutterOf({ id: `t_${type}`, sign: `sg:${name}` }) !== null];
  }
  return day;
}

/** Step 424: those at the pavement tables of a shop that shuts, marked as leaving with it. */
export function leaving<T extends { at: number[]; out?: boolean; day?: boolean }>(people: readonly T[], shops: Shops): T[] {
  return people.map((q) => (shutsBy(shops, q.at[12]!, q.at[14]!) ? { ...q, day: true } : q));
}

/** Past this they are down: whoever was in goes home, and what stood outside is in (step 539). */
export const isShut = (hours: number): boolean => shutterDown(hours) > 0.6;

/** The sheet for the glass from `x0` to `x1`, under a roll at `top`. */
export function shutter(k: Kit, x0: number, x1: number, top: number, s: { id: string; sign: string; shuts?: 'solid' | 'grille' }): void {
  const it = shutterOf(s);
  if (!it) return;
  const M = SHUTTERS.murals;
  const lot = hash01(lookOf(s.sign) % 4096, 4690) / M.share;
  // What is painted on it is told by the hundreds, and is about the middle.
  const o = it.kind === 'grille' ? GRILLE : lot < 1 && x1 - x0 >= M.least ? 100 * (1 + Math.floor(lot * M.kinds)) - (x1 - x0) / 2 : /* (Step 627: so that each is worn in its own places.) */ hash01(lookOf(s.sign) % 4096, 6270) * 76 - 45;
  const [y, z] = [SHUTTERS.foot, SHUTTERS.off];
  k.poly('shutter', [[x0, y, z], [x1, y, z], [x1, top, z], [x0, top, z]], it.color, [[o, top - y], [o + x1 - x0, top - y], [o + x1 - x0, 0], [o, 0]]);
  // Step 466: what is seen through a grille, with the lamps off.
  if (it.kind === 'grille') k.poly('lightsOut', [[x0, y, z - 0.04], [x1, y, z - 0.04], [x1, top, z - 0.04], [x0, top, z - 0.04]], 0xffffff);
}

/** Their material, and how far down they are. `turned`: makes a material's cards (two across a sheet) come over as they go down (step 423). */
export function shutterStuff(): { material: THREE.MeshStandardMaterial; lightsOut: THREE.MeshBasicMaterial; set: (down: number, night: number) => void; turned: (card: THREE.Material) => void } {
  const cards: THREE.Material[] = [];
  const [uDown, uLamps] = [{ value: 0 }, { value: 0 }];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.35, envMapIntensity: 0.5, visible: false });
  material.userData.own = true;
  // What is drawn there already, times its colour.
  const lightsOut = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false, toneMapped: false, visible: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uDown, uLamps });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vShut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShut = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vShut;\nuniform float uDown;\nuniform float uLamps;' + MURALS + WEAR)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
  // Metres up from the bottom rail: the slats go down with it.
  float up = uDown * ${DROP.toFixed(2)} - vShut.y;
  if (up < 0.0) discard;
  float rail = 1.0 - step(0.07, up);
  float slat = up / ${SHUTTERS.slat.toFixed(3)};
  float fine = 1.0 - smoothstep(0.25, 0.7, fwidth(slat));
  bool open = vShut.x > ${(GRILLE - 0.5).toFixed(1)};
  if (open && rail < 0.5) {
    float w = fwidth(vShut.x / ${SHUTTERS.lattice.wide.toFixed(3)}) + fwidth(up / ${SHUTTERS.lattice.tall.toFixed(3)});
    float bar = 1.0 - smoothstep(${SHUTTERS.lattice.bar.toFixed(3)} - 0.5 * w, ${SHUTTERS.lattice.bar.toFixed(3)} + 0.5 * w, ${toBar});
    float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (mix(0.24, bar, 1.0 - smoothstep(0.2, 0.6, w)) <= max(grain, 0.02)) discard;
  }
  float kind = floor(vShut.x / 100.0 + 0.5);
  if (!open && kind > 0.5) {
    float d = mural(kind, vec2(vShut.x - kind * 100.0, up - 1.5));
    float soft = max(0.008, fwidth(d));
    // Brushed on once, some years ago.
    float worn = 0.9 - 0.25 * smoothstep(0.55, 0.95, sin(vShut.x * 31.0 + sin(up * 7.0) * 2.0) * sin(up * 13.0 + 1.7));
    diffuseColor.rgb = mix(diffuseColor.rgb, mod(kind, 2.0) > 0.5 ? vec3(0.72, 0.43, 0.09) : vec3(0.82, 0.76, 0.6), worn * (1.0 - smoothstep(-soft, soft, d)));
  }
  float bill = 0.0;
  if (!open) {
    vec2 at = vec2(vShut.x, up);
    float near = 1.0 - smoothstep(0.02, 0.12, fwidth(up));
    float dull = wearNoise(at * vec2(1.1, 0.8)) * 0.65 + wearNoise(at * vec2(4.0, 1.6) + 9.0) * 0.35;
    diffuseColor.rgb *= 0.8 + 0.36 * dull;
    // One slat in nine is newer than the rest, or older.
    float odd = wearHash(vec2(floor(slat), floor(vShut.x / 200.0)));
    diffuseColor.rgb *= odd < 0.06 ? 1.16 : odd < 0.11 ? 0.84 : 1.0;
    // Run down from the slats' ends, and scraped at the height of a crate.
    float run = smoothstep(0.62, 0.9, wearNoise(vec2(vShut.x * 13.0, up * 0.7)));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.1, 0.05), 0.35 * run * (1.0 - smoothstep(0.1, 1.5, up)));
    float scrape = smoothstep(0.8, 0.9, wearNoise(vec2(vShut.x * 2.0, up * 60.0))) * smoothstep(0.35, 0.5, up) * (1.0 - smoothstep(0.75, 0.95, up));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42), 0.5 * scrape * near);
    if (kind < 0.5) bill = wearBill(at);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.5, 0.47, 0.4), 0.75 * bill);
  }
  float groove = open ? 1.0 : 1.0 - 0.45 * fine * (1.0 - smoothstep(0.0, 0.16, fract(slat)));
  // Rain and hands: darker towards the ground, and streaked.
  float streak = sin(vShut.x * 9.1) * sin(vShut.x * 23.7 + 1.3);
  diffuseColor.rgb *= groove * (1.0 - 0.3 * rail) * (0.94 + 0.05 * streak) * mix(0.72, 1.0, smoothstep(0.0, 0.7, up));`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
  if (!open) normal = normalize(normal + (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * 0.55 * fine * (1.0 - rail) * cos(6.2832 * fract(slat)));`);
    // The lamps over the board: brightest under it, in a pool below each.
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
  totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.46) * uLamps * (0.75 + 0.25 * cos(vShut.x * 3.6)) * exp(-0.75 * vShut.y) * (open ? 0.6 : 1.0);`);
  };
  material.customProgramCacheKey = () => 'shutter';
  return {
    material,
    lightsOut,
    turned: (card) => {
      card.userData.own = true;
      card.visible = false;
      card.onBeforeCompile = (shader) => {
        shader.uniforms.uDown = uDown;
        shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uDown;').replace('#include <map_fragment>', '#include <map_fragment>\n  if (fract(vMapUv.x * 2.0) > (uDown - 0.4) * 5.0) discard;');
      };
      card.customProgramCacheKey = () => 'shutCard';
      cards.push(card);
    },
    set: (down, night) => {
      uDown.value = down;
      uLamps.value = night * SHUTTERS.lamps;
      material.visible = down > 0.001;
      // Off as the last of the sheet comes down.
      const off = Math.min(1, Math.max(0, down * 5 - 4)) * (1 - SHUTTERS.left);
      lightsOut.visible = off > 0.001;
      lightsOut.color.setRGB(1 - off * 0.96, 1 - off, 1 - off * 1.05);
      for (const c of cards) c.visible = down > 0.4;
    },
  };
}
