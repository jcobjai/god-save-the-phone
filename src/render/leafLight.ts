import type * as THREE from 'three';
import { DRESSING, GFX } from '../config';
import { lampUniforms } from './lampMap';

/**
 * GFX-MAP, step 230: a leaf is thin, so the sun comes through it: a tree between the rider and the sun has bright yellow-green leaves where
 * it was a black lump. Most round the edges of each mass, where there is little leaf to come through. The sun only, not lamps.
 */
const T = GFX.tree.through;
const n = (v: number): string => v.toFixed(3);
/** How much of a light comes through: `into`, how straight one looks into it (1: dead at it); `facing`, how the leaf faces it (1: square on, less than 0: from behind); `across`, how edge-on one sees the mass it grows on. */
export const LEAF_THROUGH = `(${n(T.always)} + ${n(T.behind)} * pow(max(into, 0.0), ${n(T.tight)})) * clamp(0.5 - facing, 0.0, 1.0) * (${n(T.thick)} + ${n(1 - T.thick)} * across * across)`;

/**
 * Step 529: a leaf is glossy, and one sees the lamp in it as much as its green; lit by lamps alone the trees were green as a
 * toy. How much of its colour a leaf has lost with the lamps this strong (`on`): none by day.
 */
export const LEAF_DULL = `${n(GFX.tree.night)} * clamp(on / ${n(DRESSING.lampLit.power)}, 0.0, 1.0)`;
export const LEAF_DULL_PARS = `uniform float uLeafNight;
      vec3 dulled(vec3 c, float on) { return mix(c, vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), ${LEAF_DULL}); }`;
export const leafNight = lampUniforms.uLampOn;

/** What `leafSun` needs declared. */
export const LEAF_SUN_PARS = `#if NUM_DIR_LIGHT_SHADOWS > 0
      uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
      #endif`;
/** GLSL, after the lights: the sun through a leaf, where `when`; `share`: how much of what is drawn is leaf with the light behind it. */
export const leafSun = (when: string, share = 1): string => `#if NUM_DIR_LIGHTS > 0
      if (${when}) {
        vec3 sunWay = directionalLights[0].direction;
        float into = - dot( geometryViewDir, sunWay );
        float facing = dot( geometryNormal, sunWay );
        float across = 1.0 - abs( dot( geometryNormal, geometryViewDir ) );
        float open = 1.0;
        #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
        if ( receiveShadow ) {
          // Asked from outside its own crown, which would have it dark all through: is there a house in the way?
          DirectionalLightShadow s0 = directionalLightShadows[0];
          vec4 outside = vDirectionalShadowCoord[0] + directionalShadowMatrix[0] * vec4( inverseTransformDirection( sunWay, viewMatrix ) * ${n(T.clear)}, 0.0 );
          open = getShadow( directionalShadowMap[0], s0.shadowMapSize, s0.shadowIntensity, s0.shadowBias, s0.shadowRadius, outside );
        }
        #endif
        reflectedLight.directDiffuse += open * directionalLights[0].color * material.diffuseColor * RECIPROCAL_PI * vec3(${T.tint.map(n).join(', ')}) * ${n(share)} * ${LEAF_THROUGH};
      }
      #endif`;

const S = GFX.tree.sprig;
/** Half as wide as a small leaf is long, `t` of the way from its foot to its tip. */
export const LEAFLET = `sin(3.14159 * pow(t, 0.72)) * ${n(S.wide / S.long)}`;
/** Step 368: how far a small leaf leans out from its stalk and how long it is to the others, by a number of its own (`h`, 0 to 1). */
export const LEAF_LEAN = `(${n(S.lean)} + ${n(S.turn)} * (h - 0.5))`;
export const LEAF_LONG = `(1.0 - ${n(S.short)} * (1.0 - h))`;
/**
 * Step 253: a blade of leaf was a paper diamond a foot long. It is a sprig: small leaves in turn up a stalk, one at its end. `q`: up the stalk 0 to 1, and
 * across in the same measure; `own`: the sprig's number. Gives how far inside a leaf (less than 0: outside), how near its vein, and which leaf. As one gets finer than a pixel it fills out.
 */
const SPRIG = `
float leafOf(float i, float own) { return fract(sin(i * 12.9898 + own * 78.233) * 43758.5453); }
vec3 sprigOf(vec2 q, float px, float own) {
  vec3 best = vec3(-1.0, 0.0, 0.0);
  float right = step(0.0, q.y);
  float s = abs(q.y);
  for (int i = 0; i <= ${S.pairs}; i++) {
    bool end = i == ${S.pairs};
    vec2 foot = end ? vec2(${n(1 - S.long)}, 0.0) : vec2(0.02 + (float(i) + 0.5 * right) * ${n((1 - S.long) / S.pairs)}, 0.0);
    float h = leafOf(float(i) * 2.0 + right, own);
    if (!end && h < ${n(S.gone)}) continue;
    float lean = ${LEAF_LEAN};
    vec2 way = end ? vec2(1.0, 0.0) : vec2(cos(lean), sin(lean));
    h = fract(h * 17.3);
    vec2 r = (vec2(q.x, s) - foot) / (${n(S.long)} * (end ? 1.0 : ${LEAF_LONG}));
    float t = dot(r, way);
    if (t <= 0.0 || t >= 1.0) continue;
    float c = abs(r.x * way.y - r.y * way.x);
    float inside = ${LEAFLET} + px * 1.2 - c;
    if (inside > best.x) best = vec3(inside, 1.0 - smoothstep(0.0, 0.03 + px, c), float(i) * 2.0 + right);
  }
  // The stalk.
  if (best.x < 0.0 && s < 0.012 + px * 0.3 && q.x < 0.9) best = vec3(0.01, 0.0, 20.0);
  return best;
}
float gloomHash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float gloomNoise(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(mix(mix(gloomHash(i), gloomHash(i + e.yxx), f.x), mix(gloomHash(i + e.xyx), gloomHash(i + e.yyx), f.x), f.y),
    mix(mix(gloomHash(i + e.xxy), gloomHash(i + e.yxy), f.x), mix(gloomHash(i + e.xyy), gloomHash(i + e.yyy), f.x), f.y), f.z);
}`;

const done = new WeakSet<THREE.Material>();

/** Let light through what is drawn with this material (once; any patch already on it is kept). */
export function leafLight(material: THREE.Material): void {
  if (done.has(material)) return;
  done.add(material);
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uLeafNight = leafNight;
    // A blade of leaf is told by its `uv` (`leafBlades`); the mass it grows on is solid.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vBlade;\nvarying vec3 vSprig;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlade = uv.x < -0.5 ? 1.0 : 0.0;\nvSprig = vBlade > 0.5 ? vec3(-1.0 - uv.x, uv.y, dot(normal, vec3(3.1, 5.7, 7.3))) : position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vBlade;\nvarying vec3 vSprig;\n${LEAF_SUN_PARS}\n${LEAF_DULL_PARS}\n${SPRIG}`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      vec3 sprigWide = fwidth(vSprig);
      if (vBlade > 0.5) {
        float px = max(sprigWide.x, sprigWide.y * ${n(S.across)}) / ${n(S.long)};
        vec3 sprig = sprigOf(vec2(vSprig.x, vSprig.y * ${n(S.across)}), min(px, 0.25), floor(vSprig.z * 40.0));
        if (sprig.x < 0.0) discard;
        diffuseColor.rgb *= 1.0 + ${n(S.vein)} * sprig.y + ${n(S.each)} * (fract(sin(sprig.z * 12.99 + floor(vSprig.z * 40.0)) * 43758.5) - 0.5);
      } else {
        // The thick of the mass: lost between leaves, not a smooth ball.
        float seen = 1.0 - smoothstep(0.3, 1.2, length(sprigWide) / ${n(S.gloom.size)});
        float leafy = smoothstep(0.35, 0.68, gloomNoise(vSprig / ${n(S.gloom.size)}) * 0.65 + gloomNoise(vSprig / ${n(S.gloom.size * 2.7)}) * 0.35);
        diffuseColor.rgb *= mix(0.62, mix(${n(S.gloom.dark)}, 1.0, leafy), seen);
      }
      diffuseColor.rgb = dulled(diffuseColor.rgb, uLeafNight);`,
      )
      .replace(
        '#include <lights_fragment_begin>',
        `#include <lights_fragment_begin>\n${leafSun('vBlade > 0.5')}`,
      );
  };
  material.customProgramCacheKey = () => `${key}|leaf`;
  material.needsUpdate = true;
}
