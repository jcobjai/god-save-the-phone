import { download, unpacked } from '../core/download';
import { giveBack, giveBackRoom } from '../core/giveBack';
import * as THREE from 'three';
import { CREATORS, GFX, LOOK, PEDS } from '../config';
import { share, threadsFor } from '../core/share';
import { BODY } from '../render/bodyKit';
import type { Outfit, Pose } from '../render/Figures';
import { TOUCH } from '../core/device';
import { spend, spendOrder } from '../slice/slim';
import type { PictureDone, PictureJob } from './pictures';
import { lampLit } from '../render/lampMap';
import { SCREEN_LIGHT, heldLight, holdScreen } from './shade';
import { JOINT } from './skeleton';
import { Worn, type Thing } from './worn';

/**
 * PEOPLE-REAL: people modelled and moved from life (Microsoft Rocketbox, MIT; `scripts/people/bake.py`). Everybody in view
 * is one draw, or two (those far enough off to throw no shadow are the other), whoever they are: the bodies share one
 * buffer, the pictures are layers of one array, and bones and dyes are rows of a texture, read where the skin is drawn.
 * What they do comes from recorded motion; the game's own poses (the point, the flinch, the camera held up) are laid over
 * it by turning the arms and legs to where `Figures` has them.
 *
 * Who wears which face comes from the outfit alone, never from how they will react (`tests/react.test.ts`).
 */

/** What somebody is doing, for those who can be drawn from recorded motion. Shares are 0 to 1. */
export type Rest = 'there' | 'lap' | 'free';

export interface Act {
  /** Over the ground (m/s), and the sim's own count of steps. */
  speed: number;
  phase: number;
  /** On the phone: talking into it, or reading it. */
  hold: 'ear' | 'screen' | null;
  /** How much of each arm, and of the legs, is where the game's own pose has it. */
  armL: number;
  armR: number;
  legs: number;
  /** Turned (rad) and bent forward (rad) beyond the recorded motion, and the head's own nod. */
  twist: number;
  lean: number;
  nod: number;
  /** Leaning to the side (rad), and the head turned beyond the shoulders. */
  roll: number;
  look: number;
  dt: number;
  /** On a machine or a chair: hips, hands and feet are exactly where the game's pose has them. */
  seat: boolean;
  /** Seated: has this hand on a bar (or a wheel) at the end of the game's arm. */
  gripL: boolean;
  /** Sitting, a hand with nothing to hold: where the pose has it, on their own thigh, or only pointed as the pose points it. */
  restL: Rest;
  restR: Rest;
  gripR: boolean;
  /** Lit from indoors by this much. */
  fill: number;
  /** Always at the finest (the player). */
  near: boolean;
  /** Seated under a roof: the room there is from the hips to it (m); whoever is taller than that is drawn smaller. 0: open sky. */
  room: number;
}

export function blankAct(): Act {
  return { speed: 0, phase: 0, hold: null, armL: 0, armR: 0, legs: 0, twist: 0, lean: 0, nod: 0, roll: 0, look: 0, dt: 0, seat: false, gripL: false, gripR: false, restL: 'there', restR: 'there', fill: 0, near: false, room: 0 };
}

/** Somebody riding or sitting: all of them is where `pose` says. */
export function seated(act: Act, pose: Pose, dt: number): Act {
  return Object.assign(act, { speed: 0, phase: 0, hold: null, armL: 1, armR: 1, legs: 1, twist: pose.twist, lean: pose.lean, nod: pose.nod - pose.lean, dt, seat: true, gripL: true, gripR: true, restL: 'there', restR: 'there', room: 0 });
}

/** Somebody on their feet with something for their hands to do. */
export function standing(act: Act, pose: Pose, speed: number, phase: number, arms: number, dt: number): Act {
  return Object.assign(act, { speed, phase, hold: null, armL: arms, armR: arms, legs: 0, twist: arms ? pose.twist : 0, lean: arms ? pose.lean : 0, nod: pose.nod, dt, seat: false });
}

/** From the hips to the top of the head (and of any headgear they came in), sitting up, in the body's own metres. */
export function sitting(p: { head: readonly number[]; rest: readonly (readonly number[])[] }): number {
  return p.head[0]! - p.rest[0]![1]!;
}

export interface CastInfo {
  id: string;
  sex: 'm' | 'f';
  hair: string;
  /** Complexion: 0 light to 2 dark. */
  tone: number;
  /** The recipes (`wardrobe.ts`) whose clothes these are. */
  wears: string[];
  /** Comes with headgear. */
  own?: boolean;
  /** False: the clothes are only ever the colour they were photographed. */
  dye?: boolean;
  old?: boolean;
}

export interface Baked {
  bones: string[];
  /** Units to a metre in the bodies. */
  places: number;
  people: (CastInfo & {
    levels: { at: number; verts: number; tris: number }[];
    mean: { top: number[]; legs: number[] };
    parents: number[];
    rest: number[][];
    /** Of the skull (m): the top, then left, front, right and back of what is above the ears; then how high and far forward the eyes are. */
    head: number[];
    /** The height of the shoulders, and the front and back of the chest. */
    chest: number[];
  })[];
  clips: { name: string; frames: number; seconds: number; stride: number; cycle: boolean; at: number }[];
}

export interface Clip {
  frames: number;
  seconds: number;
  /** Metres walked in one turn of it. */
  stride: number;
  cycle: boolean;
  /** Four numbers a bone a frame, then three a frame for where the hips are. */
  turn: Int16Array;
  root: Int16Array;
}

const TURN = 1 / 32767;
const PLACE = 1 / 8000;
/** After the bones in somebody's row: the dyes of top and legs, then who, which kit, light and hat, then what the dyes and kit are measured by, then paint over all and how
 * much of them is there, then the phone they hold: where and how bright, which way its screen looks, its colour. */
const EXTRA = 8;
const KIT = { none: 0, patrol: 1, overall: 2, balaclava: 3 } as const;

export function readClips(info: Baked, data: ArrayBuffer): Map<string, Clip> {
  const n = info.bones.length;
  return new Map(
    info.clips.map((c) => [c.name, { frames: c.frames, seconds: c.seconds, stride: c.stride, cycle: c.cycle, turn: new Int16Array(data, c.at, c.frames * n * 4), root: new Int16Array(data, c.at + c.frames * n * 8, c.frames * 3) }]),
  );
}

/** How far through `clip` (0 to 1) into `out`, or blended into what is there: by `w`, for bones from `from` whose `mask` is set. */
export function sample(clip: Clip, at: number, out: Float32Array, root: Float32Array | null, w = 1, mask: Uint8Array | null = null): void {
  const f = (at - Math.floor(at)) * (clip.cycle ? clip.frames : clip.frames - 1);
  const a = Math.min(clip.frames - 1, Math.floor(f));
  const b = clip.cycle ? (a + 1) % clip.frames : Math.min(clip.frames - 1, a + 1);
  const t = f - a;
  const n = out.length / 4;
  const q = clip.turn;
  const ka = (1 - t) * TURN;
  for (let i = 0; i < n; i++) {
    if (mask && !mask[i]) continue;
    const o = i * 4;
    const pa = (a * n + i) * 4;
    const pb = (b * n + i) * 4;
    // The seam of a cycle can come round the other way.
    const same = q[pa]! * q[pb]! + q[pa + 1]! * q[pb + 1]! + q[pa + 2]! * q[pb + 2]! + q[pa + 3]! * q[pb + 3]! < 0 ? -1 : 1;
    const kb = t * TURN * same;
    let x = q[pa]! * ka + q[pb]! * kb;
    let y = q[pa + 1]! * ka + q[pb + 1]! * kb;
    let z = q[pa + 2]! * ka + q[pb + 2]! * kb;
    let v = q[pa + 3]! * ka + q[pb + 3]! * kb;
    if (w < 1) {
      const s = (x * out[o]! + y * out[o + 1]! + z * out[o + 2]! + v * out[o + 3]! < 0 ? -1 : 1) * w;
      x = out[o]! * (1 - w) + x * s;
      y = out[o + 1]! * (1 - w) + y * s;
      z = out[o + 2]! * (1 - w) + z * s;
      v = out[o + 3]! * (1 - w) + v * s;
    }
    const l = 1 / (Math.sqrt(x * x + y * y + z * z + v * v) || 1);
    out[o] = x * l;
    out[o + 1] = y * l;
    out[o + 2] = z * l;
    out[o + 3] = v * l;
  }
  if (root) for (let k = 0; k < 3; k++) root[k] = root[k]! * (1 - w) + (clip.root[a * 3 + k]! * ka + clip.root[b * 3 + k]! * t * TURN) * (PLACE / TURN) * w;
}

const PARS = /* glsl */ `
attribute vec4 aJoint;
attribute vec4 aWeight;
attribute float aPart;
attribute vec2 aTile;
uniform sampler2D uBones;
varying vec2 vTile;
varying vec3 vBind;
flat varying float vPart;
flat varying vec4 vDye;
flat varying vec4 vWho;
flat varying vec4 vBy;
flat varying vec4 vPaint;
flat varying vec4 vScreen;
flat varying int vRow;
mat4 boneAt(float j, int row) {
  ivec2 p = ivec2(int(j + 0.5) * 3, row);
  vec4 a = texelFetch(uBones, p, 0), b = texelFetch(uBones, p + ivec2(1, 0), 0), c = texelFetch(uBones, p + ivec2(2, 0), 0);
  return mat4(a.x, b.x, c.x, 0.0, a.y, b.y, c.y, 0.0, a.z, b.z, c.z, 0.0, a.w, b.w, c.w, 1.0);
}
mat4 boneMix(int row) {
  mat4 m = boneAt(aJoint.x, row) * aWeight.x;
  if (aWeight.y > 0.0) m += boneAt(aJoint.y, row) * aWeight.y;
  if (aWeight.z > 0.0) m += boneAt(aJoint.z, row) * aWeight.z;
  if (aWeight.w > 0.0) m += boneAt(aJoint.w, row) * aWeight.w;
  return m;
}
`;
/** Everybody's number in the batch is their row. */
const PLACED = /* glsl */ `
int row = int(getIndirectIndex(gl_DrawID) + 0.5);
mat4 boned = boneMix(row);
vec3 transformed = (boned * vec4(position, 1.0)).xyz;
ivec2 more = ivec2(textureSize(uBones, 0).x - ${EXTRA}, row);
vTile = aTile;
vBind = position;
vPart = aPart;
vDye = texelFetch(uBones, more + ivec2(mod(floor(aPart / 4.0 + 0.01), 2.0) > 0.5 ? 1 : 0, 0), 0);
vWho = texelFetch(uBones, more + ivec2(2, 0), 0);
vBy = texelFetch(uBones, more + ivec2(3, 0), 0);
vPaint = texelFetch(uBones, more + ivec2(4, 0), 0);
vScreen = texelFetch(uBones, more + ivec2(5, 0), 0);
vRow = row;
`;
const FRAG = /* glsl */ `
uniform highp sampler2DArray uPicture;
uniform highp sampler2DArray uDetail;
uniform highp sampler2D uBones;
varying vec2 vTile;
varying vec3 vBind;
flat varying float vPart;
flat varying vec4 vDye;
flat varying vec4 vWho;
flat varying vec4 vBy;
flat varying vec4 vPaint;
flat varying vec4 vScreen;
flat varying int vRow;
float castHash(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float castNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(castHash(i), castHash(i + vec3(1, 0, 0)), f.x), mix(castHash(i + vec3(0, 1, 0)), castHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(castHash(i + vec3(0, 0, 1)), castHash(i + vec3(1, 0, 1)), f.x), mix(castHash(i + vec3(0, 1, 1)), castHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
/* 1 within w of e, softened to a pixel. */
float castBand(float v, float e, float w) { float a = max(fwidth(v), 0.0005); return 1.0 - smoothstep(w - a, w + a, abs(v - e)); }
`;
/**
 * The hair is a picture of strands: what is not strand is not there. Sharpened to a pixel, so it holds from far off. Under a hat
 * there is none above the brim.
 */
const HAIR = /* glsl */ `
// Coming or going, a pixel at a time.
if (vPaint.a < 1.0 && castHash(vec3(gl_FragCoord.xy, 1.0)) > vPaint.a) discard;
float bits = floor(vPart + 0.5);
float layer = mod(bits, 4.0);
bool onLegs = mod(floor(bits / 4.0), 2.0) > 0.5;
bool bare = mod(floor(bits / 8.0), 4.0) > 0.5;
vec4 detail = texture(uDetail, vec3(vTile.x, (vTile.y + layer) / 3.0, vWho.x));
float there = 1.0;
if (layer > 1.5) {
  there = clamp((detail.a - 0.4) / max(fwidth(detail.a), 0.02) + 0.5, 0.0, 1.0);
  if (vBind.y > vWho.w) there = 0.0;
}
`;
const SPLASH = CREATORS.mark.splash;
/** The tint of somebody Ned has marked. */
const MARKED = `vec3(${new THREE.Color(CREATORS.mark.tint).toArray().map((v) => v.toFixed(4)).join(', ')})`;
/** One of the uniforms' and overalls' colours, for the shader. */
const paint = (c: keyof typeof GFX.cast.paint): string => `vec3(${GFX.cast.paint[c].map((v) => v.toFixed(4)).join(', ')})`;

/** What nobody was photographed in: the Patrol's uniform, a stained overall, a balaclava. By where each point is on the body as modelled. */
const KITS = /* glsl */ `
int kit = int(vWho.y + 0.5);
float rough = -1.0;
if (kit > 0) {
  const vec3 GREY = vec3(0.2126, 0.7152, 0.0722);
  float up = vBind.y - vBy.z;
  float ax = abs(vBind.x);
  float folds = clamp(pow(max(dot(picture, GREY), 0.001) / max(onLegs ? vBy.y : vBy.x, 0.004), 0.45), 0.5, 1.35);
  // Down the arm from the shoulder, and whether this is the arm.
  float along = dot(vec2(ax - 0.17, up), vec2(0.7, -0.714));
  float arm = smoothstep(0.2, 0.24, ax) * step(0.0, along);
  if (kit == ${KIT.patrol} && layer < 0.5 && !bare) {
    vec3 lime = ${paint('lime')}, teal = ${paint('teal')}, orange = ${paint('orange')}, tape = ${paint('tape')};
    vec3 c;
    if (onLegs) {
      c = mix(teal * 0.55, lime, castBand(vBind.z, 0.0, 0.013) * step(0.12, ax));
    } else {
      float yoke = mix(smoothstep(-0.135, -0.13, up), 1.0 - smoothstep(0.17, 0.175, along), arm);
      c = mix(lime, teal, yoke);
      c = mix(c, orange, mix(castBand(up, -0.145, 0.013), castBand(along, 0.185, 0.012), arm));
      float t = mix(castBand(up, -0.33, 0.025), castBand(along, 0.37, 0.022), arm);
      c = mix(c, tape, t);
      rough = mix(0.8, 0.35, t);
      // A tie stays a tie.
      float dark = dot(picture, GREY) / max(vBy.x, 0.004);
      c = mix(c, teal * 1.6, step(dark, 0.42) * step(ax, 0.055) * step(vBind.z, 0.0) * step(up, 0.05) * step(-0.36, up));
      c *= 1.0 - castBand(vBind.x, 0.0, 0.004) * step(vBind.z, 0.0) * (1.0 - arm) * 0.7;
      c = mix(c, ${paint('badge')}, step(vBind.z, 0.0) * (1.0 - arm) * step(0.06, vBind.x) * step(vBind.x, 0.13) * castBand(up, -0.09, 0.014));
    }
    picture = c * folds;
  } else if (kit == ${KIT.patrol} && layer > 0.5 && layer < 1.5 && vBind.y > vBy.w + 0.055 && dot(picture, GREY) < 0.05) {
    // The cap.
    picture = ${paint('teal')} * (0.6 + 8.0 * dot(picture, GREY));
  } else if (kit == ${KIT.overall} && layer < 0.5 && !bare) {
    vec3 c = ${paint('overall')};
    // Washed-out grime, then splashes and runs of dye, most of it down the front.
    c *= 1.0 - 0.28 * smoothstep(0.35, 0.8, castNoise(vBind * 7.0 + 4.0));
    float front = 0.045 * step(vBind.z, 0.0);
    float spots = max(smoothstep(0.80 - front, 0.83 - front, castNoise(vBind * 34.0)), smoothstep(0.80 - front, 0.83 - front, castNoise(vBind * vec3(46.0, 9.0, 46.0) + 9.0)));
    vec3 dyes = castNoise(vBind * 5.0 + 2.0) > 0.52 ? ${paint('dyeRed')} : ${paint('dyeGreen')};
    c = mix(c, dyes, spots * 0.85);
    picture = c * folds;
  } else if (kit == ${KIT.balaclava} && layer > 0.5 && layer < 1.5) {
    // Knitted, but for the eyes.
    vec2 e = vec2(vBind.x / 0.062, (vBind.y - vBy.w) / 0.021);
    float hole = (1.0 - smoothstep(0.9, 1.0, dot(e * e, e * e))) * step(vBind.z, 0.0);
    float rib = 0.82 + 0.18 * sin(vBind.x * 900.0) * clamp(0.0012 / max(fwidth(vBind.x), 1e-6) - 0.3, 0.0, 1.0);
    picture = mix(${paint('knit')} * rib, min(picture * ${paint('skin')}, vec3(0.7)), hole);
    rough = mix(0.95, -1.0, step(0.5, hole));
  } else if (kit == ${KIT.balaclava} && mod(floor(bits / 8.0), 2.0) > 0.5) {
    // Gloves.
    picture = ${paint('glove')} * folds;
    rough = 0.55;
  }
}
`;

function patch(material: THREE.Material, uniforms: Record<string, THREE.IUniform>, colour: boolean): void {
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    // After the batch's own functions.
    s.vertexShader = s.vertexShader.replace('#include <batching_pars_vertex>', `#include <batching_pars_vertex>\n${PARS}`);
    if (colour) {
      const R = GFX.cast.rough;
      s.vertexShader = s.vertexShader
        .replace('#include <beginnormal_vertex>', `${PLACED}\nvec3 objectNormal = mat3(boned) * normal;\nobjectNormal /= max(length(objectNormal), 0.001);`)
        .replace('#include <begin_vertex>', '');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\n${FRAG}`)
        .replace('#include <color_fragment>', /* glsl */ `
          ${HAIR}
          vec2 tile = layer < 0.5 ? vec2(vTile.x, vTile.y / 1.5) : vec2(vTile.x * 0.5 + (layer > 1.5 ? 0.5 : 0.0), (1.0 + vTile.y * 0.5) / 1.5);
          vec3 picture = texture(uPicture, vec3(tile, vWho.x)).rgb;
          // Packing leaves the mark a little short of whole, which lets a white shirt show through its dye.
          float cloth = smoothstep(0.15, 0.75, layer < 0.5 ? detail.r : 0.0);
          const vec3 LUM = vec3(0.2126, 0.7152, 0.0722);
          // Dyed: the cloth's own folds and weave, in another colour.
          vec3 dyed = vDye.rgb * min(pow(max(dot(picture, LUM), 0.0005) / max(onLegs ? vBy.y : vBy.x, 0.004), 0.6), 1.5);
          picture = mix(picture, min(dyed, vec3(0.9)), cloth * vDye.a);
          ${KITS}
          // Marked: paint over the lot, dark cloth too, with the folds still to be seen (white: no paint).
          float marked = 1.0 - min(vPaint.r, min(vPaint.g, vPaint.b));
          // Ned's dye lands as it was thrown: splashes, runs down from them, and specks; a disguise covers evenly.
          if (distance(vPaint.rgb, ${MARKED}) < 0.02) {
            float thrown = 0.62 * castNoise(vBind * ${SPLASH.big.toFixed(1)} + 3.0) + 0.38 * castNoise(vBind * ${SPLASH.small.toFixed(1)}) + 0.05 * step(vBind.z, 0.0);
            float runs = castNoise(vBind * vec3(${SPLASH.runs[0].toFixed(1)}, ${SPLASH.runs[1].toFixed(1)}, ${SPLASH.runs[0].toFixed(1)}) + 7.0) - ${SPLASH.runsLess.toFixed(2)};
            float specks = castNoise(vBind * ${SPLASH.specks.toFixed(1)}) - ${SPLASH.specksLess.toFixed(2)};
            float wet = max(thrown, max(runs, specks));
            marked = smoothstep(${SPLASH.from.toFixed(2)}, ${(SPLASH.from + 0.03).toFixed(2)}, wet);
            vec3 dye = ${paint('dyeThrown')} * (0.75 + 0.5 * thrown) * (0.6 + 0.4 * sqrt(clamp(dot(picture, LUM), 0.0, 1.0)));
            diffuseColor.rgb = mix(picture, dye, marked * 0.94);
            if (marked > 0.5) rough = ${SPLASH.rough.toFixed(2)};
          } else diffuseColor.rgb = mix(picture, vPaint.rgb * (0.45 + 0.55 * sqrt(clamp(dot(picture, LUM), 0.0, 1.0))), marked * 0.85);
          diffuseColor.a = there * (1.0 - smoothstep(${LOOK.figureFade.from.toFixed(1)}, ${LOOK.figureFade.to.toFixed(1)}, 1.0 / gl_FragCoord.w));
          if (diffuseColor.a < 0.02) discard;
        `)
        .replace('#include <roughnessmap_fragment>', `float roughnessFactor = rough > 0.0 ? rough : layer > 1.5 ? ${R.hair.toFixed(2)} : layer > 0.5 ? ${R.skin.toFixed(2)} : ${R.cloth.toFixed(2)};`)
        .replace('#include <normal_fragment_maps>', /* glsl */ `
          if (layer < 1.5) {
            vec3 m = vec3(detail.a * 2.0 - 1.0, detail.g * 2.0 - 1.0, 0.0);
            m.z = sqrt(max(0.0, 1.0 - dot(m.xy, m.xy)));
            vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
            vec2 st0 = dFdx(vTile), st1 = dFdy(vTile);
            vec3 q1p = cross(q1, normal), q0p = cross(normal, q0);
            vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
            float det = max(dot(T, T), dot(B, B));
            float k = det < 1e-20 ? 0.0 : inversesqrt(det) * faceDirection;
            vec3 bent = T * (m.x * k) + B * (m.y * k) + normal * m.z;
            normal = dot(bent, bent) > 1e-6 ? normalize(bent) : normal;
          }
        `)
        .replace('#include <opaque_fragment>', /* glsl */ `
          outgoingLight += diffuseColor.rgb * vWho.z;
          if (vScreen.w > 0.0) {
            int wide = textureSize(uBones, 0).x;
            vec3 to = (viewMatrix * vec4(vScreen.xyz, 1.0)).xyz + vViewPosition;
            float far2 = dot(to, to);
            to /= sqrt(far2 + 0.00001);
            float face = max(0.0, dot(normal, to));
            float ahead = -dot((viewMatrix * vec4(texelFetch(uBones, ivec2(wide - 2, vRow), 0).xyz, 0.0)).xyz, to);
            outgoingLight += diffuseColor.rgb * texelFetch(uBones, ivec2(wide - 1, vRow), 0).rgb * (vScreen.w * ${SCREEN_LIGHT});
          }
          #include <opaque_fragment>`);
    } else {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', PLACED);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG}`).replace('#include <map_fragment>', `${HAIR}\nif (there < 0.5) discard;`);
    }
  };
  material.customProgramCacheKey = () => `cast-${colour}`;
  if (!colour) return;
  // GFX-MAP, step 129: the street lamps' light, but not on whoever is in a shop.
  lampLit(material);
  const lit = material.onBeforeCompile;
  material.onBeforeCompile = (s, renderer) => {
    lit.call(material, s, renderer);
    s.vertexShader = s.vertexShader.replace('vLampLit = lampOnto(', 'vLampLit = step(vWho.z, 0.001) * lampOnto(');
  };
}

/** Somebody's body at one distance, out of `bodies.bin`. */
function bodyOf(data: ArrayBuffer, l: Baked['people'][number]['levels'][number], places: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const n = l.verts;
  let at = l.at;
  const take = (bytes: number): number => {
    const from = at;
    at += Math.ceil(bytes / 4) * 4;
    return from;
  };
  const p = new Int16Array(data, take(n * 6), n * 3);
  const four = new Int8Array(data, take(n * 4), n * 4);
  const normal = new Int8Array(n * 3);
  const part = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) normal[i * 3 + k] = four[i * 4 + k]!;
    part[i] = four[i * 4 + 3]!;
  }
  g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(p, (v) => v / places), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  g.setAttribute('aPart', new THREE.BufferAttribute(part, 1));
  g.setAttribute('aTile', new THREE.BufferAttribute(new Uint16Array(data, take(n * 4), n * 2), 2, true));
  g.setAttribute('aJoint', new THREE.BufferAttribute(new Uint8Array(data, take(n * 4), n * 4), 4));
  g.setAttribute('aWeight', new THREE.BufferAttribute(new Uint8Array(data, take(n * 4), n * 4), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(data, take(l.tris * 6), l.tris * 3), 1));
  // Whatever they do, they are somewhere in here.
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.35);
  return g;
}

/** One of the cast. */
interface Member {
  info: Baked['people'][number];
  /** Where each bone is from its parent, and what undoes the pose they were modelled in (three rows of four a bone). */
  offset: Float32Array;
  undo: Float32Array;
  /** Their body at each distance: where it is in the batch it is drawn with. */
  bodies: number[];
  layer: number;
  walks: Clip[];
  run: Clip;
  idles: Clip[];
  text: Clip;
  call: Clip;
  /** How far each clip must be raised for their feet to be on the ground (m). */
  lift: Map<Clip, number>;
  scale: number;
}

/** Somebody in the street. */
interface Soul {
  member: Member;
  walk: Clip;
  idle: Clip;
  row: number;
  /** The last frame they were drawn in, and how far off that was (m). */
  used: number;
  off: number;
  level: number;
  /** As drawn, and as tall as they are when there is room. */
  scale: number;
  full: number;
  top: THREE.Vector4;
  legs: THREE.Vector4;
  kit: number;
  things: Thing[];
  dressed: boolean;
  fill: number;
  paint: THREE.Color;
  /** How much of them is there, 0 to 1. */
  there: number;
  phase: number;
  turn: number;
  clock: number;
  owed: number;
  fresh: boolean;
  // Eased towards what the act asks for.
  move: number;
  run: number;
  text: number;
  call: number;
  armL: number;
  armR: number;
  leg: number;
  twist: number;
  lean: number;
  nod: number;
  /** In their own space: the right palm, elbow and what a phone in that hand is turned to. */
  hand: THREE.Matrix4;
  phone: THREE.Matrix4;
}

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** A small stream of numbers out of an outfit. */
function rolls(o: Outfit): () => number {
  let h = 2166136261;
  for (const v of [o.top, o.legs, o.hairColor, o.skin, Math.round(o.height * 1e4), Math.round(o.build * 1e4)]) h = Math.imul(h ^ v, 16777619) >>> 0;
  return () => {
    h = (Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
  };
}

const FEMININE = ['long', 'bob', 'bun', 'hijab'];
const HATS = ['beanie', 'cap', 'flatcap', 'sunhat', 'cyclehelmet', 'helmet', 'hardhat'];

/** Those with a part of their own: who may play it, and in what. */
const PARTS: Record<string, { who: readonly string[]; kit: number }> = {
  player: { who: ['m-hood'], kit: KIT.balaclava },
  patrol: { who: ['m-patrol', 'f-patrol'], kit: KIT.patrol },
  'patrol-mounted': { who: ['m-track-1', 'm-track-2'], kit: KIT.patrol },
  ned: { who: ['m-track-1'], kit: KIT.overall },
  courier: { who: ['m-track-2'], kit: KIT.none },
};

/** How dark somebody of the wardrobe is, as the cast has it. */
export function toneOf(skin: number): number {
  const l = ((skin >> 16) & 255) * 0.299 + ((skin >> 8) & 255) * 0.587 + (skin & 255) * 0.114;
  return l > GFX.cast.tones[0] ? 0 : l > GFX.cast.tones[1] ? 1 : 2;
}

/**
 * Everybody in the cast who could be somebody dressed like this, by the clothes and what goes with them: headscarf, sex, age and
 * complexion, each only as long as it leaves a choice of `few`.
 */
export function castFor(o: Outfit, people: readonly CastInfo[], roll: number): number[] {
  const all = people.map((_, i) => i);
  const role = o.recipe ? PARTS[o.recipe] : undefined;
  if (role) return all.filter((i) => role.who.includes(people[i]!.id));
  const street = all.filter((i) => !people[i]!.wears.includes('patrol') && people[i]!.hair !== 'hood');
  if (o.hair === 'hijab') return street.filter((i) => people[i]!.wears.includes(o.recipe === 'abaya' ? 'abaya' : 'hijab'));
  if (o.hair === 'kufi') return street.filter((i) => people[i]!.wears.includes(o.recipe === 'thobe' ? 'thobe' : 'kufi'));
  const hat = HATS.includes(o.hair);
  const sex = o.torso === 'dress' && o.recipe !== 'kurta' ? 'f' : FEMININE.includes(o.hair) ? 'f' : hat && roll < GFX.cast.hatted ? 'f' : 'm';
  let from = street.filter((i) => people[i]!.wears.includes(o.recipe ?? '') && people[i]!.hair !== 'hijab');
  if (!from.length) from = street.filter((i) => people[i]!.hair !== 'hijab' && !people[i]!.own);
  const grey = ((o.hairColor >> 16) & 255) > 95 && Math.abs(((o.hairColor >> 16) & 255) - (o.hairColor & 255)) < 30;
  const tone = toneOf(o.skin);
  const wish = (ok: (p: CastInfo) => boolean, few: number): void => {
    const q = from.filter((i) => ok(people[i]!));
    if (q.length >= few) from = q;
  };
  wish((p) => p.sex === sex, 1);
  // A hat goes on a head with room for it.
  if (hat && o.hair !== 'hardhat') wish((p) => !p.own && p.hair !== 'afro', 1);
  if (grey && !hat) wish((p) => p.old === true, 1);
  wish((p) => p.tone === tone, 2);
  return from;
}

/** A hand on a bar: which way its fingers start out and its palm faces (in somebody's own space, who faces -z). */
const FIST = ((): { along: THREE.Vector3Tuple; palm: THREE.Vector3Tuple; turn: THREE.Quaternion } => {
  const a = GFX.cast.seat.droop;
  const along = new THREE.Vector3(0, -Math.sin(a), -Math.cos(a));
  const palm = new THREE.Vector3(0, -Math.cos(a), Math.sin(a));
  const turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, palm, new THREE.Vector3().crossVectors(along, palm)));
  return { along: along.toArray(), palm: palm.toArray(), turn };
})();

export class Cast {
  readonly root = new THREE.Group();
  on = true;
  /** Draw one of everything, so the shaders are made while loading. */
  held = false;
  drawn = 0;
  /** People at each level of detail in the last frame. */
  readonly levels: number[];
  /** Of the last one added: the right hand as `Figures.rightHand` has it, and a phone in it. */
  readonly rightHand = new THREE.Matrix4();
  readonly phoneAt = new THREE.Matrix4();

  private readonly members: Member[];
  /** Who somebody is stays so for as long as they are dressed like that. */
  private readonly is = new WeakMap<Outfit, number>();
  /** Those near enough to throw a shadow, and the rest. Somebody's number in either is their row. */
  private readonly batches: THREE.BatchedMesh[];
  readonly worn: Worn;
  private readonly placed = new THREE.Matrix4();
  private readonly bone = new THREE.Matrix4();
  private readonly souls = new Map<Outfit, Soul>();
  private readonly rows: number[] = [];
  private readonly bones: Float32Array;
  private readonly texture: THREE.DataTexture;
  private readonly wide: number;
  private readonly most = GFX.cast.most;
  private readonly eye = new THREE.Vector3();
  private frame = 0;
  // Bones by what is done to them.
  private readonly upper: Uint8Array;
  private readonly finger: Uint8Array;
  /** How far each joint of a fist is closed (rad): the left hand's are negative. */
  private readonly curl: Float32Array;
  private readonly aims: Int8Array;
  private readonly at: Record<string, number>;
  private readonly q: Float32Array;
  private readonly wq: Float32Array;
  private readonly wp: Float32Array;
  private readonly rootAt = new Float32Array(3);
  private readonly want = new Float32Array(8 * 3);
  /** Where hands, then feet, are to be, and which way elbows and knees go. */
  private readonly ends = new Float32Array(4 * 6);
  private readonly span: Float32Array;

  constructor(private readonly camera: THREE.Camera, info: Baked, clipData: ArrayBuffer, bodies_: ArrayBuffer, picture: THREE.Texture, detail: THREE.Texture) {
    this.root.name = 'cast';
    const n = info.bones.length;
    this.at = Object.fromEntries(info.bones.map((b, i) => [b, i]));
    this.q = new Float32Array(n * 4);
    this.wq = new Float32Array(n * 4);
    this.wp = new Float32Array(n * 3);
    // Above the waist: what the phone has hold of.
    this.upper = Uint8Array.from(info.bones, (b) => (/Pelvis|Spine$|Thigh|Calf|Foot|Toe/.test(b) ? 0 : 1));
    this.curl = Float32Array.from(info.bones, (b) => {
      const f = /^([LR]) Finger(\d)(\d?)$/.exec(b);
      return f ? (f[1] === 'L' ? -1 : 1) * GFX.cast.seat.curl[f[2] === '0' ? 1 : 0]![Number(f[3] || 0)]! : 0;
    });
    this.finger = Uint8Array.from(info.bones, (b) => (b.includes('Finger') ? 1 : 0));
    // Limbs that can be turned to where the game's own pose has them, by their place in `want`.
    this.aims = new Int8Array(n).fill(-1);
    ['L UpperArm', 'R UpperArm', 'L Forearm', 'R Forearm', 'L Thigh', 'R Thigh', 'L Calf', 'R Calf'].forEach((b, i) => (this.aims[this.at[b]!] = i));
    this.wide = n * 3 + EXTRA;
    this.bones = new Float32Array(this.wide * this.most * 4);
    this.texture = new THREE.DataTexture(this.bones, this.wide, this.most, THREE.RGBAFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
    for (let i = this.most - 1; i >= 0; i--) this.rows.push(i);

    const clips = readClips(info, clipData);
    const by = (name: string): Clip => clips.get(name)!;
    const uBones = { value: this.texture };
    const uniforms = { uBones, uPicture: { value: picture }, uDetail: { value: detail } };
    const material = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, alphaToCoverage: true });
    patch(material, uniforms, true);
    const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    patch(depth, uniforms, false);
    this.batches = [0, 1].map((far) => {
      const levels = info.people.flatMap((p) => p.levels.filter((_, k) => k > GFX.cast.shadowTo === (far === 1)));
      const m = new THREE.BatchedMesh(this.most, levels.reduce((s, l) => s + l.verts, 0), levels.reduce((s, l) => s + l.tris * 3, 0), material);
      m.name = far ? 'cast_far' : 'cast_near';
      m.customDepthMaterial = depth;
      m.castShadow = !far;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.sortObjects = false;
      this.root.add(m);
      return m;
    });
    this.worn = new Worn(this.root);
    this.span = new Float32Array(info.people.length * 8);
    this.members = info.people.map((p, i) => {
      const bodies = p.levels.map((l, k) => this.batches[k > GFX.cast.shadowTo ? 1 : 0]!.addGeometry(bodyOf(bodies_, l, info.places)));
      const x = p.sex;
      const m: Member = {
        info: p,
        offset: Float32Array.from(p.rest.flatMap((r) => r.slice(0, 3))),
        undo: new Float32Array(n * 12),
        bodies,
        layer: i,
        walks: [1, 2, 3, 4].map((k) => by(`${x}-walk-${k}`)),
        run: by(`${x}-run`),
        idles: [1, 2, 3].map((k) => by(`${x}-idle-${k}`)),
        text: by(`${x}-text`),
        call: by(`${x}-call`),
        lift: new Map(),
        scale: GFX.cast.scale[x],
      };
      const world: THREE.Matrix4[] = [];
      p.rest.forEach((r, b) => {
        const l = new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion(r[3], r[4], r[5], r[6]).normalize(), new THREE.Vector3(1, 1, 1));
        world.push(p.parents[b]! < 0 ? l : world[p.parents[b]!]!.clone().multiply(l));
        const e = world[b]!.clone().invert().elements;
        for (let row = 0; row < 3; row++) for (let c = 0; c < 4; c++) m.undo[b * 12 + row * 4 + c] = e[c * 4 + row]!;
      });
      // Shorter legs than the person recorded, or longer: raise or lower them until the lowest foot just touches.
      const feet = ['L Foot', 'R Foot', 'L Toe0', 'R Toe0'].map((b) => this.at[b]!);
      for (const c of [...m.walks, m.run, ...m.idles, m.text, m.call]) {
        let low = 1;
        for (let f = 0; f < c.frames; f += c.cycle ? 1 : 12) {
          this.rootAt.fill(0);
          sample(c, f / (c.cycle ? c.frames : c.frames - 1), this.q, this.rootAt);
          this.solve(m, 0, null, false);
          for (const b of feet) low = Math.min(low, this.wp[b * 3 + 1]! - world[b]!.elements[13]!);
        }
        m.lift.set(c, -low);
      }
      return m;
    });
    this.levels = this.members[0]!.bodies.map(() => 0);
    // How long each limb is, to put its end somewhere.
    this.members.forEach((m, i) => {
      for (let k = 0; k < this.aims.length; k++) if (this.aims[k]! >= 0) this.span[i * 8 + this.aims[k]!] = Math.hypot(m.offset[k * 3 + 3]!, m.offset[k * 3 + 4]!, m.offset[k * 3 + 5]!);
    });
    for (const b of this.batches) for (let i = 0; i < this.most; i++) b.setVisibleAt(b.addInstance(0), false);
    // MOBILE (D-057): everybody is on the card once and for all, so their 36 MB are not kept here as well (measured first: who is in view is asked of it).
    if (TOUCH) {
      const ball = new THREE.Sphere();
      this.members.forEach((m) => m.bodies.forEach((id, k) => this.batches[k > GFX.cast.shadowTo ? 1 : 0]!.getBoundingSphereAt(id, ball)));
      for (const b of this.batches) {
        b.geometry.computeBoundingSphere();
        spend(b.geometry);
        spendOrder(b.geometry);
      }
    }
  }

  begin(): void {
    this.frame++;
    this.drawn = 0;
    this.levels.fill(0);
    this.worn.begin();
    this.eye.setFromMatrixPosition(this.camera.matrixWorld);
  }

  /** Is there room for them? With every place taken, whoever is a good deal further off gives theirs up. */
  wants(o: Outfit, base: THREE.Matrix4): boolean {
    if (!this.on) return false;
    if (this.souls.has(o) || this.rows.length > 0) return true;
    const last = this.furthest()!;
    const [at, s] = last;
    if (s.used >= this.frame - 1 && s.off * GFX.cast.yield < this.offOf(base)) return false;
    this.drop(at, s);
    return true;
  }

  private offOf(base: THREE.Matrix4): number {
    const e = base.elements;
    return Math.hypot(e[12]! - this.eye.x, e[13]! - this.eye.y, e[14]! - this.eye.z);
  }

  /** Who is missed least: out of sight before anybody in it, then by distance. */
  private furthest(): [Outfit, Soul] | null {
    let out: [Outfit, Soul] | null = null;
    let most = -1;
    for (const [o, s] of this.souls) {
      const v = s.used < this.frame - 1 ? 1e6 + this.frame - s.used : s.off;
      if (v > most) {
        most = v;
        out = [o, s];
      }
    }
    return out;
  }

  private drop(o: Outfit, s: Soul): void {
    for (const b of this.batches) b.setVisibleAt(s.row, false);
    this.rows.push(s.row);
    this.souls.delete(o);
  }

  /** Who somebody dressed like this is: of all those it could be, one there are fewest of about, so that twins are rare. */
  private whoIs(o: Outfit, roll: number): number {
    let who = this.is.get(o);
    if (who !== undefined) return who;
    const about = this.members.map(() => 0);
    for (const s of this.souls.values()) about[s.member.layer]!++;
    const from = castFor(o, this.members.map((m) => m.info), roll);
    const least = Math.min(...from.map((i) => about[i]!));
    const pick = from.filter((i) => about[i] === least);
    who = pick[Math.floor(roll * 997) % pick.length]!;
    this.is.set(o, who);
    return who;
  }

  /** Paint over the whole of somebody (white: none). */
  paint(o: Outfit, colour: number): void {
    const s = this.soul(o);
    if (s.paint.getHex() === colour) return;
    s.paint.set(colour);
    s.dressed = false;
  }

  /** How much of somebody is there: the rest is left out a pixel at a time. */
  there(o: Outfit, k: number): void {
    const s = this.soul(o);
    if (s.there === k) return;
    s.there = k;
    s.dressed = false;
  }

  /** GFX-MAP, step 189: somebody just added holds a phone, `at` (its screen to +z), as bright as `level`. */
  screen(o: Outfit, at: THREE.Matrix4, color: THREE.Color, level: number): void {
    const s = this.souls.get(o);
    if (!s) return;
    holdScreen(this.glow, at, color, level);
    const i = ((s.row + 1) * this.wide - 3) * 4;
    this.glow.uScreen.value.toArray(this.bones, i);
    this.glow.uScreenWay.value.toArray(this.bones, i + 4);
    this.glow.uScreenTint.value.toArray(this.bones, i + 8);
  }
  private readonly glow = heldLight();

  /** Another colour for somebody's top (null: the one they came in). */
  retop(o: Outfit, colour: number | null): void {
    const s = this.soul(o);
    const c = this.colour.set(colour ?? o.top);
    if (s.top.x === c.r && s.top.y === c.g && s.top.z === c.b) return;
    s.top.set(c.r, c.g, c.b, 1);
    s.dressed = false;
  }

  private readonly colour = new THREE.Color();

  private soul(o: Outfit): Soul {
    let s = this.souls.get(o);
    if (s) return s;
    // The player and whoever stands in a shop have a place whatever happens.
    if (!this.rows.length) this.drop(...this.furthest()!);
    const roll = rolls(o);
    const member = this.members[this.whoIs(o, roll())]!;
    const p = member.info;
    const role = o.recipe ? PARTS[o.recipe] : undefined;
    const dye = (hex: number, keep: number): THREE.Vector4 => {
      const c = new THREE.Color(hex);
      // Cloth is never as pure a colour as a swatch.
      const grey = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;
      c.lerp(new THREE.Color(grey, grey, grey), GFX.cast.muted);
      return new THREE.Vector4(c.r, c.g, c.b, p.dye === false || roll() < keep ? 0 : 1);
    };
    s = {
      member, walk: member.walks[Math.floor(roll() * member.walks.length)]!, idle: member.idles[Math.floor(roll() * member.idles.length)]!,
      row: this.rows.pop()!, used: 0, off: 0, level: -1, scale: 1, full: member.scale * (1 + (o.height - 1) * GFX.cast.vary),
      top: dye(o.top, role ? 0 : GFX.cast.undyed), legs: dye(o.legs, role ? 0 : GFX.cast.undyed), kit: role?.kit ?? KIT.none, things: this.worn.of(o, p), dressed: false, fill: 0, paint: new THREE.Color(0xffffff), there: 1,
      phase: Number.NaN, turn: roll(), clock: roll() * 60, owed: 0, fresh: true,
      move: 0, run: 0, text: 0, call: 0, armL: 0, armR: 0, leg: 0, twist: 0, lean: 0, nod: 0, hand: new THREE.Matrix4(), phone: new THREE.Matrix4(),
    };
    this.souls.set(o, s);
    return s;
  }

  /** `rig` is the game's own pose, in the world (`Figures`). */
  add(base: THREE.Matrix4, o: Outfit, act: Act, pose: Pose, rig: readonly THREE.Matrix4[]): void {
    const s = this.soul(o);
    s.scale = act.room > 0 ? Math.min(s.full, act.room / (sitting(s.member.info) + (s.things.some((t) => t.brim !== null) ? GFX.cast.seat.hat : 0))) : s.full;
    const d = this.offOf(base);
    s.off = d;
    // Whoever has been out of sight starts afresh: nothing to ease from.
    if (s.used < this.frame - 1) s.fresh = true;
    s.used = this.frame;
    this.bones[((s.row + 1) * this.wide - 3) * 4 + 3] = 0;
    const L = GFX.cast.levels;
    let level = 0;
    while (!act.near && level < L.length && d > L[level]! + (s.level >= 0 && s.level <= level ? GFX.cast.keep : 0)) level++;
    s.level = level;
    s.owed += act.dt;
    const every = act.near || d < GFX.cast.every[0] ? 1 : d < GFX.cast.every[1] ? 2 : 3;
    if (s.fresh || (this.frame + s.row) % every === 0) {
      this.pose(s, act, pose, base, rig, level);
      s.owed = 0;
      s.fresh = false;
    }
    if (!s.dressed || s.fill !== act.fill) this.dress(s, act.fill);
    const far = level > GFX.cast.shadowTo ? 1 : 0;
    const batch = this.batches[far]!;
    const at = this.placed.copy(base);
    for (let i = 0; i < 12; i++) at.elements[i]! *= s.scale;
    batch.setMatrixAt(s.row, at);
    batch.setGeometryIdAt(s.row, s.member.bodies[level]!);
    batch.setVisibleAt(s.row, true);
    this.batches[1 - far]!.setVisibleAt(s.row, false);
    for (const t of s.things) this.worn.put(t, this.bone.copy(at).multiply(this.boneRow(s.row, this.at[t.bone]!)), d);
    this.levels[level]!++;
    this.drawn++;
    this.rightHand.copy(base).multiply(s.hand);
    this.phoneAt.copy(base).multiply(s.phone);
  }

  end(): void {
    this.worn.end(this.held);
    if (this.drawn) this.texture.needsUpdate = true;
    for (const [o, s] of this.souls) {
      if (s.used !== this.frame) for (const b of this.batches) b.setVisibleAt(s.row, false);
      if (this.frame - s.used < 30) continue;
      this.drop(o, s);
    }
  }

  /** Somebody's bone as the skin has it: from where they were modelled to where it is. */
  private boneRow(row: number, bone: number): THREE.Matrix4 {
    const o = row * this.wide * 4 + bone * 12;
    const b = this.bones;
    return this.turned.set(b[o]!, b[o + 1]!, b[o + 2]!, b[o + 3]!, b[o + 4]!, b[o + 5]!, b[o + 6]!, b[o + 7]!, b[o + 8]!, b[o + 9]!, b[o + 10]!, b[o + 11]!, 0, 0, 0, 1);
  }
  private readonly turned = new THREE.Matrix4();

  /** What the shader is told of somebody besides their bones. */
  private dress(s: Soul, fill: number): void {
    const p = s.member.info;
    const o = ((s.row + 1) * this.wide - EXTRA) * 4;
    s.top.toArray(this.bones, o);
    s.legs.toArray(this.bones, o + 4);
    const light = (c: number[]): number => new THREE.Color().setRGB(c[0]!, c[1]!, c[2]!, THREE.SRGBColorSpace).toArray().reduce((n, v, i) => n + v * [0.2126, 0.7152, 0.0722][i]!, 0);
    const brim = s.things.find((t) => t.brim !== null)?.brim ?? 9;
    this.bones.set([s.member.layer, s.kit, fill, brim, light(p.mean.top), light(p.mean.legs), p.chest[0]!, p.head[5]!, s.paint.r, s.paint.g, s.paint.b, s.there], o + 8);
    s.fill = fill;
    s.dressed = true;
  }

  private pose(s: Soul, act: Act, pose: Pose, base: THREE.Matrix4, rig: readonly THREE.Matrix4[], level: number): void {
    const G = GFX.cast;
    const m = s.member;
    const k = s.fresh || act.seat ? 1 : 1 - Math.exp(-s.owed * G.ease);
    s.move += (smooth(G.stand[0], G.stand[1], act.speed) - s.move) * k;
    s.run += (smooth(G.run[0], G.run[1], act.speed) - s.run) * k;
    s.text += ((act.hold === 'screen' ? 1 : 0) - s.text) * k;
    s.call += ((act.hold === 'ear' ? 1 : 0) - s.call) * k;
    s.armL += (act.armL - s.armL) * k;
    s.armR += (act.armR - s.armR) * k;
    s.leg += (act.legs - s.leg) * k;
    s.twist += (act.twist - s.twist) * k;
    s.lean += (act.lean - s.lean) * k;
    s.nod += (act.nod - s.nod) * k;
    // Legs go round by the ground covered, so the foot that is down stays where it is.
    const stride = (s.walk.stride + (m.run.stride - s.walk.stride) * s.run) * s.scale;
    if (Number.isNaN(s.phase)) s.turn = (act.phase / PEDS.strideRate / stride) % 1;
    else s.turn = (s.turn + Math.max(0, act.phase - s.phase) / PEDS.strideRate / stride) % 1;
    s.phase = act.phase;
    s.clock += s.owed;

    const still = (c: Clip): number => s.clock / c.seconds;
    let lift = 0;
    this.rootAt.fill(0);
    const lay = (c: Clip, at: number, w: number, mask: Uint8Array | null): void => {
      if (w < 0.004) return;
      sample(c, at, this.q, mask ? null : this.rootAt, w, mask);
      if (!mask) lift += (m.lift.get(c)! - lift) * w;
    };
    lay(s.idle, still(s.idle), 1, null);
    if (s.move > 0) {
      const moving = s.move;
      if (s.run < 0.996) lay(s.walk, s.turn, moving, null);
      lay(m.run, s.turn, s.run * moving, null);
    }
    // Standing, the whole body is that of somebody on the phone; walking, only what is above the waist.
    const phone = (c: Clip, w: number): void => {
      lay(c, still(c), w * (1 - s.move), null);
      lay(c, still(c), w * s.move, this.upper);
    };
    phone(m.text, s.text);
    phone(m.call, s.call);

    if (s.armL + s.armR + s.leg > 0.004) {
      // The way each limb of the game's pose points, in their own space.
      const b = base.elements;
      const J = JOINT;
      const from = [J.upperL, J.upperR, J.foreL, J.foreR, J.thighL, J.thighR, J.shinL, J.shinR];
      for (let i = 0; i < 8; i++) {
        const r = rig[from[i]!]!.elements;
        const [x, y, z] = [-r[4]!, -r[5]!, -r[6]!];
        const l = 1 / (Math.hypot(x, y, z) || 1);
        for (let c = 0; c < 3; c++) this.want[i * 3 + c] = (x * b[c * 4]! + y * b[c * 4 + 1]! + z * b[c * 4 + 2]!) * l;
      }
      if (act.seat) {
        // Hips, hands and feet to the place, in their own size.
        const into = (r: THREE.Matrix4, y: number, out: Float32Array, o: number): void => {
          const e = r.elements;
          const [x, v, z] = [e[12]! + e[4]! * y - b[12]!, e[13]! + e[5]! * y - b[13]!, e[14]! + e[6]! * y - b[14]!];
          for (let c = 0; c < 3; c++) out[o + c] = (x * b[c * 4]! + v * b[c * 4 + 1]! + z * b[c * 4 + 2]!) / s.scale;
        };
        into(rig[J.pelvis]!, 0, this.rootAt, 0);
        [J.foreL, J.foreR, J.shinL, J.shinR].forEach((j, i) => {
          const bar = i === 0 ? act.gripL : i === 1 && act.gripR;
          into(rig[j]!, i > 1 ? -G.seat.ankle : bar ? -BODY.foreArm : -G.seat.wrist, this.ends, i * 6);
          // The wrist is behind and above what the palm is on.
          if (bar) for (let c = 0; c < 3; c++) this.ends[i * 6 + c]! -= FIST.along[c]! * G.seat.palm[0] + FIST.palm[c]! * G.seat.palm[1];
          into(rig[j]!, 0, this.ends, i * 6 + 3);
          // At a stop they sit up to the bars: elbows down, not out in front.
          if (bar) this.ends[i * 6 + 4]! -= G.seat.elbow * pose.plant;
          if (i < 2 && !bar && (i ? act.restR : act.restL) === 'lap') {
            const [side, up, ahead] = G.seat.lap;
            this.ends.set([(i ? side : -side) + this.rootAt[0]!, this.rootAt[1]! + up, this.rootAt[2]! - ahead, (i ? 2 : -2) * side, this.rootAt[1]! + up, this.rootAt[2]! + ahead], i * 6);
          }
        });
        lift = 0;
        this.stoop(s, act);
      } else this.rootAt[1]! += (pose.hip - 0.93) * s.leg; // Kneeling or ducked, the hips come down with them.
    }
    this.seat = act.seat;
    this.gripL = act.seat && act.gripL;
    this.gripR = act.seat && act.gripR;
    this.lapL = act.seat && !act.gripL && act.restL === 'lap';
    this.lapR = act.seat && !act.gripR && act.restR === 'lap';
    this.freeL = act.restL === 'free';
    this.freeR = act.restR === 'free';
    this.roll = act.roll;
    this.look = act.look;
    this.solve(m, lift, s, level < G.fingersTo);
    this.write(m, s.row, level < G.fingersTo);
    this.hands(s);
  }

  private seat = false;
  private gripL = false;
  private gripR = false;
  private lapL = false;
  private lapR = false;
  private freeL = false;
  private freeR = false;
  private roll = 0;
  private look = 0;

  /** Lean over as far as it takes to have hold of the bar: these arms are not as long as the game's. */
  private stoop(s: Soul, act: Act): void {
    const m = s.member;
    const at = this.at.Spine1! * 3;
    const waist = m.offset[this.at.Spine! * 3 + 1]! + m.offset[at + 1]!;
    const from = this.rootAt[1]! + Math.hypot(waist, m.offset[at]! + m.offset[this.at.Spine! * 3]!);
    const up = m.info.chest[0]! - m.info.rest[0]![1]! - (from - this.rootAt[1]!);
    const far = (this.span[m.layer * 8]! + this.span[m.layer * 8 + 2]!) * GFX.cast.seat.reach;
    let more = 0;
    for (const [i, held] of [act.gripL, act.gripR].entries()) {
      if (!held) continue;
      const x = this.ends[i * 6]! - (i ? 0.18 : -0.18);
      for (; more < GFX.cast.seat.stoop; more += 0.03) {
        const a = s.lean + more;
        if (Math.hypot(x, this.ends[i * 6 + 1]! - from - up * Math.cos(a), this.ends[i * 6 + 2]! - this.rootAt[2]! + up * Math.sin(a)) < far) break;
      }
    }
    s.lean += more;
    s.nod -= more;
  }

  /** Which way the two bones of a limb go for its end to be where it is wanted, bending the way the game's own does. */
  private reach(m: Member, limb: number, at: number): void {
    const E = this.ends;
    const W = this.want;
    const o = limb * 6;
    const first = limb < 2 ? limb : limb + 2;
    const l1 = this.span[m.layer * 8 + first]!;
    const l2 = this.span[m.layer * 8 + first + 2]!;
    const [sx, sy, sz] = [this.wp[at]!, this.wp[at + 1]!, this.wp[at + 2]!];
    let [x, y, z] = [E[o]! - sx, E[o + 1]! - sy, E[o + 2]! - sz];
    const far = Math.hypot(x, y, z) || 1;
    const d = Math.min(far, (l1 + l2) * 0.995);
    x /= far;
    y /= far;
    z /= far;
    let [px, py, pz] = [E[o + 3]! - sx, E[o + 4]! - sy, E[o + 5]! - sz];
    const k = px * x + py * y + pz * z;
    px -= x * k;
    py -= y * k;
    pz -= z * k;
    const p = 1 / (Math.hypot(px, py, pz) || 1);
    const a = Math.min(l1, Math.max(-l1, (l1 * l1 - l2 * l2 + d * d) / (2 * d)));
    const h = Math.sqrt(l1 * l1 - a * a);
    const [jx, jy, jz] = [x * a + px * p * h, y * a + py * p * h, z * a + pz * p * h];
    W.set([jx / l1, jy / l1, jz / l1], first * 3);
    W.set([(x * d - jx) / l2, (y * d - jy) / l2, (z * d - jz) / l2], (first + 2) * 3);
  }

  /** From each bone's own turn to where every bone is. */
  private solve(m: Member, lift: number, s: Soul | null, fingers: boolean): void {
    const { q, wq, wp } = this;
    const P = m.info.parents;
    const O = m.offset;
    const n = P.length;
    for (let i = 0; i < n; i++) {
      if (this.finger[i] && !fingers) continue;
      const p = P[i]!;
      const o = i * 4;
      let x = q[o]!;
      let y = q[o + 1]!;
      let z = q[o + 2]!;
      let w = q[o + 3]!;
      const curl = this.curl[i]!;
      if (curl !== 0 && (curl > 0 ? this.gripR : this.gripL)) {
        // Closed round the bar: each joint about its own hinge.
        const [sn, cs] = [Math.sin(Math.abs(curl) / 2), Math.cos(Math.abs(curl) / 2)];
        [x, y, z, w] = [x * cs + y * sn, y * cs - x * sn, z * cs + w * sn, w * cs - z * sn];
      }
      if (p < 0) {
        wp[i * 3] = this.rootAt[0]!;
        wp[i * 3 + 1] = this.rootAt[1]! + lift;
        wp[i * 3 + 2] = this.rootAt[2]!;
      } else {
        const a = p * 4;
        const ax = wq[a]!;
        const ay = wq[a + 1]!;
        const az = wq[a + 2]!;
        const aw = wq[a + 3]!;
        const vx = O[i * 3]!;
        const vy = O[i * 3 + 1]!;
        const vz = O[i * 3 + 2]!;
        const tx = 2 * (ay * vz - az * vy);
        const ty = 2 * (az * vx - ax * vz);
        const tz = 2 * (ax * vy - ay * vx);
        wp[i * 3] = wp[p * 3]! + vx + aw * tx + ay * tz - az * ty;
        wp[i * 3 + 1] = wp[p * 3 + 1]! + vy + aw * ty + az * tx - ax * tz;
        wp[i * 3 + 2] = wp[p * 3 + 2]! + vz + aw * tz + ax * ty - ay * tx;
        const bx = x;
        const by = y;
        const bz = z;
        const bw = w;
        x = aw * bx + ax * bw + ay * bz - az * by;
        y = aw * by - ax * bz + ay * bw + az * bx;
        z = aw * bz + ax * by - ay * bx + az * bw;
        w = aw * bw - ax * bx - ay * by - az * bz;
      }
      wq[o] = x;
      wq[o + 1] = y;
      wq[o + 2] = z;
      wq[o + 3] = w;
      if (!s) continue;
      if (((this.gripL || this.lapL) && i === this.at['L Hand']) || ((this.gripR || this.lapR) && i === this.at['R Hand'])) {
        FIST.turn.toArray(wq, o);
        continue;
      }
      if (i === this.at.Spine1) {
        if (s.twist !== 0) this.turnBy(o, 0, Math.sin(s.twist / 2), 0, Math.cos(s.twist / 2));
        if (s.lean !== 0) this.turnBy(o, -Math.sin(s.lean / 2) * Math.cos(s.twist), 0, Math.sin(s.lean / 2) * Math.sin(s.twist), Math.cos(s.lean / 2));
        if (this.roll !== 0) this.turnBy(o, Math.sin(this.roll / 2) * Math.sin(s.twist), 0, Math.sin(this.roll / 2) * Math.cos(s.twist), Math.cos(this.roll / 2));
      } else if (i === this.at.Head) {
        if (this.look !== 0) this.turnBy(o, 0, Math.sin(this.look / 2), 0, Math.cos(this.look / 2));
        if (s.nod !== 0) this.turnBy(o, -Math.sin(s.nod / 2) * Math.cos(s.twist), 0, Math.sin(s.nod / 2) * Math.sin(s.twist), Math.cos(s.nod / 2));
      } else {
        const aim = this.aims[i]!;
        const by = aim < 0 ? 0 : aim > 3 ? s.leg : aim % 2 ? s.armR : s.armL;
        if (this.seat && aim >= 0 && ((aim === 0 && !this.freeL) || (aim === 1 && !this.freeR) || aim === 4 || aim === 5)) this.reach(m, aim < 2 ? aim : aim - 2, i * 3);
        // The next bone along is the end of this one.
        if (by > 0.004) this.aim(o, O[i * 3 + 3]!, O[i * 3 + 4]!, O[i * 3 + 5]!, aim * 3, by);
      }
    }
  }

  /** Turn a bone by a quaternion of their own space. */
  private turnBy(o: number, ax: number, ay: number, az: number, aw: number): void {
    const w = this.wq;
    const bx = w[o]!;
    const by = w[o + 1]!;
    const bz = w[o + 2]!;
    const bw = w[o + 3]!;
    w[o] = aw * bx + ax * bw + ay * bz - az * by;
    w[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
    w[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
    w[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
  }

  /** Turn a bone whose end is at (vx, vy, vz) in it towards `want`, by the share `by`. */
  private aim(o: number, vx: number, vy: number, vz: number, at: number, by: number): void {
    const w = this.wq;
    const [ax, ay, az, aw] = [w[o]!, w[o + 1]!, w[o + 2]!, w[o + 3]!];
    const l = 1 / Math.hypot(vx, vy, vz);
    const tx = 2 * (ay * vz - az * vy);
    const ty = 2 * (az * vx - ax * vz);
    const tz = 2 * (ax * vy - ay * vx);
    const x = (vx + aw * tx + ay * tz - az * ty) * l;
    const y = (vy + aw * ty + az * tx - ax * tz) * l;
    const z = (vz + aw * tz + ax * ty - ay * tx) * l;
    // Part of the way there.
    let gx = x + (this.want[at]! - x) * by;
    let gy = y + (this.want[at + 1]! - y) * by;
    let gz = z + (this.want[at + 2]! - z) * by;
    const g = 1 / (Math.hypot(gx, gy, gz) || 1);
    gx *= g;
    gy *= g;
    gz *= g;
    const c = x * gx + y * gy + z * gz;
    if (c < -0.999) return;
    const r = 1 / Math.sqrt((1 + c) * 2);
    this.turnBy(o, (y * gz - z * gy) * r, (z * gx - x * gz) * r, (x * gy - y * gx) * r, 1 / (r * 2));
  }

  /** The bones as the shader reads them: from where the skin was modelled to where it is. */
  private write(m: Member, row: number, fingers: boolean): void {
    const { wq, wp, bones } = this;
    const U = m.undo;
    const n = m.info.parents.length;
    let o = row * this.wide * 4;
    let hand = 0;
    for (let i = 0; i < n; i++, o += 12) {
      if (this.finger[i] && !fingers) {
        // A hand further off is one piece.
        bones.copyWithin(o, hand, hand + 12);
        continue;
      }
      hand = o;
      const [x, y, z, w] = [wq[i * 4]!, wq[i * 4 + 1]!, wq[i * 4 + 2]!, wq[i * 4 + 3]!];
      const u = i * 12;
      for (let r = 0; r < 3; r++) {
        const a = r === 0 ? 1 - 2 * (y * y + z * z) : r === 1 ? 2 * (x * y + z * w) : 2 * (x * z - y * w);
        const b = r === 0 ? 2 * (x * y - z * w) : r === 1 ? 1 - 2 * (x * x + z * z) : 2 * (y * z + x * w);
        const c = r === 0 ? 2 * (x * z + y * w) : r === 1 ? 2 * (y * z - x * w) : 1 - 2 * (x * x + y * y);
        for (let k = 0; k < 4; k++) bones[o + r * 4 + k] = a * U[u + k]! + b * U[u + 4 + k]! + c * U[u + 8 + k]! + (k === 3 ? wp[i * 3 + r]! : 0);
      }
    }
  }

  private readonly v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

  /** Where a bag hangs from, and where a phone is held. */
  private hands(s: Soul): void {
    const [x, y, z, p] = this.v as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
    const at = (b: string, out: THREE.Vector3): THREE.Vector3 => out.fromArray(this.wp, this.at[b]! * 3);
    const hand = this.at['R Hand']! * 4;
    const q = this.spin.set(this.wq[hand]!, this.wq[hand + 1]!, this.wq[hand + 2]!, this.wq[hand + 3]!);
    const wrist = at('R Hand', p);
    // The fingers' own way, in the hand, from how they were modelled.
    const o = s.member.offset;
    const f = this.at['R Finger2']! * 3;
    const t = this.at['R Finger0']! * 3;
    y.set(o[f]!, o[f + 1]!, o[f + 2]!).applyQuaternion(q);
    const reach = y.length();
    y.normalize();
    x.set(o[t]!, o[t + 1]!, o[t + 2]!).applyQuaternion(q);
    x.addScaledVector(y, -x.dot(y)).normalize();
    z.crossVectors(x, y);
    const H = GFX.cast.phone;
    // `y` along the fingers, `x` to the thumb, `z` out of the palm (or its back, by the hand).
    s.phone.makeBasis(x, y, z).setPosition(
      (wrist.x + y.x * (reach + H.along) + x.x * H.thumb + z.x * H.palm) * s.scale,
      (wrist.y + y.y * (reach + H.along) + x.y * H.thumb + z.y * H.palm) * s.scale,
      (wrist.z + y.z * (reach + H.along) + x.z * H.thumb + z.z * H.palm) * s.scale,
    );
    // As `Figures` has it: a forearm with the hand 0.33 m down it.
    const palm = wrist.addScaledVector(y, reach * 0.8).multiplyScalar(s.scale);
    const up = at('R Forearm', y).multiplyScalar(s.scale).sub(palm).normalize();
    z.set(0, 0, -1).addScaledVector(up, up.z).normalize();
    x.crossVectors(up, z);
    s.hand.makeBasis(x, up, z).setPosition(palm.addScaledVector(up, 0.33));
  }
  private readonly spin = new THREE.Quaternion();
}

/**
 * Can the card read packed pictures? Asked of a canvas of its own: the game's does not exist yet. (A phone's are never packed:
 * hardly any reads these, and Safari puts the kind they do read together wrongly in an array: everybody came out in patches.)
 */
function canPack(): boolean {
  if (TOUCH) return false;
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  const yes = !!gl?.getExtension('WEBGL_compressed_texture_s3tc') && !!gl.getExtension('WEBGL_compressed_texture_s3tc_srgb');
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  return yes;
}

/** Fetch the cast, before there is anything to draw with. The pictures are unpacked and packed again for the card on other threads. */
export async function loadCast(): Promise<(camera: THREE.Camera, renderer: THREE.WebGLRenderer) => Cast> {
  const from = `${import.meta.env.BASE_URL}assets/people/`;
  const unzip = (name: string): Promise<ArrayBuffer> => download(from + name, unpacked);
  const info = await download(from + 'people.json', (r) => r.json() as Promise<Baked>);
  const packed = canPack();
  const n = info.people.length;
  const got: PictureDone[] = [];
  const base = new URL(from, location.href).href;
  const pictures = share<PictureJob, PictureDone>(
    n * 2,
    threadsFor(GFX.cast.threads),
    () => new Worker(new URL('./pictureWorker.ts', import.meta.url), { type: 'module' }) as unknown as import('../core/share').Thread<PictureJob, PictureDone>,
    (id) => ({ id, url: `${base}${info.people[id >> 1]!.id}-${id & 1 ? 'normal' : 'color'}.webp`, detail: (id & 1) === 1, packed, halved: Math.round(-Math.log2(GFX.cast.picture)) }),
    (d) => void (got[d.id] = d),
  );
  const [clips, bodies] = await Promise.all([unzip('clips.bin'), unzip('bodies.bin'), pictures]);
  if (got.length < n * 2 || got.some((d) => !d.mips)) throw new Error('a picture is missing');
  const sheet = (which: 0 | 1, renderer: THREE.WebGLRenderer): THREE.Texture => {
    const layers = Array.from({ length: n }, (_, i) => got[i * 2 + which]!.mips);
    const first = layers[0]!;
    const sizes = first.data.map((d, k) => {
      const data = new Uint8Array(d.length * n);
      layers.forEach((l, i) => data.set(l!.data[k]!, i * d.length));
      return { data, width: first.width >> k, height: first.height >> k };
    });
    let t: THREE.Texture;
    if (packed) t = new THREE.CompressedArrayTexture(sizes as unknown as THREE.CompressedTextureMipmap[], first.width, first.height, n, which ? THREE.RGBA_S3TC_DXT5_Format : THREE.RGB_S3TC_DXT1_Format);
    else {
      t = new THREE.DataArrayTexture(sizes[0]!.data, first.width, first.height, n);
      t.generateMipmaps = true;
    }
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 8;
    if (!which) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    renderer.initTexture(t);
    // The card has them now.
    for (const s of sizes) {
      giveBack(s.data);
      s.data = new Uint8Array(0);
    }
    // (Theirs too, on a phone: nobody is made twice there.)
    if (TOUCH) for (const l of layers) giveBack(...l!.data);
    if (!packed) (t.image as { data: unknown }).data = null;
    return t;
  };
  return (camera, renderer) => {
    const cast = new Cast(camera, info, clips, bodies, sheet(0, renderer), sheet(1, renderer));
    if (TOUCH) giveBackRoom(bodies);
    return cast;
  };
}
