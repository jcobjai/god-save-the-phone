import { SPECKS_GLSL } from './specks';
import { BEACONS, GFX, HELI, MOTION_BLUR } from '../config';

/** GFX-CIRCUS: the full-screen passes. All sizes and strengths come from `GFX` (src/config.ts) through uniforms. */

export const QUAD_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/** Bloom, going down: the first step keeps only what is brighter than the threshold (soft knee). */
export const BLOOM_DOWN = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
uniform vec3 uCurve; // threshold, knee, first step?
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, -1.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(-1.0, 1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 1.0)).rgb;
  c *= 0.25;
  if (uCurve.z > 0.5) {
    c = min(c, vec3(24.0));
    float b = max(c.r, max(c.g, c.b));
    float soft = clamp(b - uCurve.x + uCurve.y, 0.0, 2.0 * uCurve.y);
    soft = soft * soft / (4.0 * uCurve.y + 1e-4);
    c *= max(soft, b - uCurve.x) / max(b, 1e-4);
  }
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Bloom, coming back up: a tent over the smaller level, added to the one above (additive blending on the material). */
export const BLOOM_UP = /* glsl */ `
uniform sampler2D tSrc;
uniform vec2 uTexel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tSrc, vUv + uTexel * vec2(-1.0, 0.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(1.0, 0.0)).rgb
         + texture2D(tSrc, vUv + uTexel * vec2(0.0, -1.0)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.0, 1.0)).rgb;
  c = c * 0.125 + texture2D(tSrc, vUv).rgb * 0.5;
  gl_FragColor = vec4(c, 1.0);
}
`;

/** Step 487: how much open sky lies between each spot of the picture and the sun: what stands in the way throws a shadow through the air. */
export const SHAFTS = /* glsl */ `
uniform sampler2D tDepth;
uniform vec3 uSunSpot;
varying vec2 vUv;
void main() {
  vec2 step = (uSunSpot.xy - vUv) / ${GFX.shafts.taps.toFixed(1)};
  float start = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float open = 0.0;
  float n = 0.0;
  for (int i = 0; i < ${GFX.shafts.taps}; i++) {
    vec2 uv = vUv + step * (float(i) + start);
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
    // What is nearest the sun counts for most.
    float w = 0.35 + float(i) / ${GFX.shafts.taps.toFixed(1)};
    open += w * smoothstep(0.9999, 0.99999, texture2D(tDepth, uv).x);
    n += w;
  }
  gl_FragColor = vec4(vec3(n > 0.0 ? open / n : 1.0), 1.0);
}
`;

/**
 * The last pass: contact shading, air, bloom, the film curve and the grade, each scaled by the weight so that at weight 0
 * the picture is exactly the scene as drawn.
 */
export const COMPOSITE = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform sampler2D tAo;
uniform sampler2D tBloom;
uniform sampler2D tShafts;
uniform vec2 uShaftTexel;
uniform vec3 uSunSpot;
uniform mat4 uInvProj;
uniform mat4 uCamWorld;
uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAir;
uniform float uW;      // the weight (place)
uniform float uHour;   // the weight times daylight
uniform float uAo;
uniform vec4 uHaze;    // density, falloff, glow, glow power
uniform float uHazeSky;
uniform float uBloom;
uniform float uExposure;
uniform vec3 uLift;
uniform vec3 uGain;
uniform vec3 uGrade;   // contrast, saturation, vignette
uniform int uBeacons;
uniform vec4 uSpotAt;
uniform vec3 uSpotAxis;
uniform float uSpotWiden;
uniform mat4 uViewProj;
uniform mat4 uBefore;
uniform float uBlur;
uniform vec3 uRider;
uniform int uGoing;
uniform vec4 uGoAt[${MOTION_BLUR.passing.most}];
uniform vec4 uGoBy[${MOTION_BLUR.passing.most}];
uniform vec4 uBeaconAt[${BEACONS.most}];
uniform vec3 uBeaconColor[${BEACONS.most}];
varying vec2 vUv;

float specks(vec2 p) {
  return fract(sin(dot(mod(p, 311.0), vec2(12.9898, 78.233))) * 43758.5453);
}
float speck(vec2 p) {
  vec2 i = floor(p);
  vec2 f = p - i;
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(specks(i), specks(i + vec2(1.0, 0.0)), f.x), mix(specks(i + vec2(0.0, 1.0)), specks(i + 1.0), f.x), f.y);
}

/** How far (m) from the eye what is drawn at a spot of the screen is. */
float awayAt(vec2 uv) {
  vec4 p = uInvProj * vec4(uv * 2.0 - 1.0, texture2D(tDepth, uv).x * 2.0 - 1.0, 1.0);
  return length(p.xyz / p.w);
}

vec3 film(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

${SPECKS_GLSL}
void main() {
  vec3 scene = texture2D(tColor, vUv).rgb;
  float depth = texture2D(tDepth, vUv).x;

  // Air: thicker low down, lit by the sun, brightest looking towards it.
  vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec3 view = vp.xyz / vp.w;
  bool sky = depth > 0.99999;
  float dist = sky ? 900.0 : min(length(view), 900.0);
  vec3 dir = normalize((uCamWorld * vec4(normalize(view), 0.0)).xyz);
  if (uBlur > 0.0) {
    // Step 191: along the way this spot has come across the screen since the last frame. The rider comes along, and stays sharp.
    vec3 at = uCamWorld[3].xyz + dir * dist;
    // Step 211: a car has come some of that way itself: one that keeps pace is sharp, one coming the other way is drawn out more.
    vec3 was = at;
    if (at.y > ${MOTION_BLUR.passing.foot.toFixed(2)} && at.y < ${MOTION_BLUR.passing.top.toFixed(2)}) {
      for (int i = 0; i < ${MOTION_BLUR.passing.most}; i++) {
        if (i >= uGoing) break;
        vec4 g = uGoAt[i];
        vec2 d = at.xz - g.xy;
        if (abs(dot(d, vec2(g.z, -g.w))) > uGoBy[i].z || abs(dot(d, vec2(g.w, g.z))) > uGoBy[i].w) continue;
        was.xz -= uGoBy[i].xy;
        break;
      }
    }
    vec4 p = uBefore * vec4(was, 1.0);
    vec2 go = p.w > 0.1 ? (vUv - (p.xy / p.w * 0.5 + 0.5)) * uBlur : vec2(0.0);
    go *= min(1.0, ${MOTION_BLUR.most.toFixed(4)} / max(length(go), 1e-6));
    vec3 off = at - uRider;
    go *= max(smoothstep(${MOTION_BLUR.rider[0].toFixed(2)}, ${(MOTION_BLUR.rider[0] * 1.8).toFixed(2)}, length(off.xz)), smoothstep(${MOTION_BLUR.rider[1].toFixed(2)}, ${(MOTION_BLUR.rider[1] + 0.5).toFixed(2)}, off.y));
    if (dot(go, go) > 6e-7) {
      vec3 sum = scene;
      float n = 1.0;
      float start = specks(gl_FragCoord.xy) - 0.5;
      for (int i = 0; i < ${MOTION_BLUR.taps}; i++) {
        vec2 uv = vUv + go * ((float(i) + 0.5 + start) / ${MOTION_BLUR.taps.toFixed(1)} - 0.5);
        // Not what is well before it: that has its own way to go.
        if (awayAt(uv) < dist - 1.2) continue;
        // A lamp does not smear its whole strength.
        sum += min(texture2D(tColor, uv).rgb, vec3(6.0));
        n += 1.0;
      }
      scene = sum / n;
    }
  }
  // Not scaled by the place: the old picture has the same contact shading, so it must not step at the edge.
  vec3 c = scene * mix(1.0, shadeAt(vUv), uAo);
  float camY = max(uCamWorld[3].y, 0.0);
  float k = uHaze.y * dir.y;
  float column = abs(k) < 1e-4 ? dist : (1.0 - exp(-dist * k)) / k;
  float fogged = 1.0 - exp(-uHaze.x * exp(-uHaze.y * camY) * max(column, 0.0));
  fogged *= sky ? uHazeSky : 1.0;
  if (uBeacons > 0 || uSpotAt.w > 0.0) {
    // The Patrol's lights, on whatever is there: its place and its slope from the depth.
    vec3 at = (uCamWorld * vec4(view, 1.0)).xyz;
    vec3 n = normalize(cross(dFdx(at), dFdy(at)) + vec3(0.0, 1e-9, 0.0));
    n = dot(n, dir) > 0.0 ? -n : n;
    float own = dot(scene, vec3(0.3333));
    vec3 body = mix(vec3(1.0), scene / max(own, 0.015), 0.45) * clamp(own * 2.2, 0.05, 0.3);
    vec3 lit = vec3(0.0);
    // Stone that is wet here and drier there.
    float rough = speck(at.xz * 1.1) * 0.55 + speck(at.xz * 4.3) * 0.45;
    for (int i = 0; i < ${BEACONS.most}; i++) {
      if (i >= uBeacons) break;
      vec3 to = uBeaconAt[i].xyz - at;
      float d2 = dot(to, to);
      float r2 = uBeaconAt[i].w * uBeaconAt[i].w;
      if (sky || d2 > r2) continue;
      vec3 l = to * inversesqrt(d2 + 1e-4);
      float edge = 1.0 - d2 / r2;
      float fall = edge * edge / (1.0 + d2 * 0.05);
      float facing = max(0.0, dot(n, l) * 0.8 + 0.2);
      lit += uBeaconColor[i] * body * fall * facing;
      // On level ground, drawn out towards whoever looks, as wet stone does.
      if (n.y > 0.93) {
        vec3 h = normalize(l - dir);
        vec2 away = normalize(dir.xz + vec2(1e-5));
        float aside = dot(h.xz, vec2(-away.y, away.x));
        float along = dot(h.xz, away);
        lit += uBeaconColor[i] * ${BEACONS.wet.toFixed(2)} * 0.12 * edge * edge * exp(-aside * aside * mix(420.0, 45.0, rough) - along * along * 12.0) * (0.25 + 1.1 * rough * rough);
      }
    }
    vec3 from = at - uSpotAt.xyz;
    float down = dot(from, uSpotAxis);
    float rim = length(from - uSpotAxis * down) / max(down * uSpotWiden, 0.01);
    if (uSpotAt.w > 0.0 && !sky && down > 0.0 && rim < 1.12) {
      vec3 l = -normalize(from);
      // What stands in it throws a shadow: feel along the way to the lamp for something nearer the eye than that way is.
      float open = 1.0;
      float start = specks(gl_FragCoord.xy) * 0.8 + 0.2;
      for (int i = 0; i < 10; i++) {
        float t = (float(i) + start) / 10.0;
        vec3 p = at + n * 0.04 + l * (t * t * ${HELI.lit.shade.toFixed(1)} + 0.03);
        vec4 q = uViewProj * vec4(p, 1.0);
        vec2 uv = q.xy / q.w * 0.5 + 0.5;
        if (q.w <= 0.0 || uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) break;
        float gap = distance(p, uCamWorld[3].xyz) - awayAt(uv);
        if (gap > 0.05 && gap < 0.9) { open = 0.0; break; }
      }
      float disc = (1.0 - smoothstep(0.86, 1.1, rim)) * (0.72 + 0.28 * smoothstep(0.25, 0.9, rim));
      lit += vec3(${HELI.lit.color.map((v) => v.toFixed(3)).join(', ')}) * uSpotAt.w * mix(vec3(1.0), scene / max(own, 0.015), 0.45) * clamp(own * 3.0, 0.02, 0.3) * disc * open * max(0.0, dot(n, l) * 0.9 + 0.1);
    }
    c += lit * uW;
  }
  float toSun = max(dot(dir, uSunDir), 0.0);
  // Step 487: not where a house or a tree stands between that air and the sun.
  float open = 1.0;
  if (uSunSpot.z > 0.0 && uHour > 0.0) {
    open = 0.25 * (texture2D(tShafts, vUv + uShaftTexel * vec2(-0.75, -0.75)).r + texture2D(tShafts, vUv + uShaftTexel * vec2(0.75, -0.75)).r
         + texture2D(tShafts, vUv + uShaftTexel * vec2(-0.75, 0.75)).r + texture2D(tShafts, vUv + uShaftTexel * vec2(0.75, 0.75)).r);
  }
  vec3 air = uAir + uSunColor * uHaze.z * (pow(toSun, uHaze.w) + 0.12 * toSun) * mix(1.0, mix(${GFX.shafts.shade.toFixed(2)}, 1.0, open), uSunSpot.z);
  c = mix(c, air, fogged * uHour);
  float beam = open * uSunSpot.z * uHour * pow(toSun, ${GFX.shafts.power.toFixed(1)}) * ${GFX.shafts.bright.toFixed(2)};
  if (!sky) c += uSunColor * beam * (1.0 - exp(-dist * ${GFX.shafts.thick.toFixed(3)}));

  c += texture2D(tBloom, vUv).rgb * uBloom * uW;

  // The film curve and the grade.
  vec3 g = film(c * uExposure);
  float luma = dot(g, vec3(0.2126, 0.7152, 0.0722));
  g *= mix(uLift, uGain, smoothstep(0.0, 0.7, luma));
  g = pow(max(g, 0.0) / 0.18, vec3(uGrade.x)) * 0.18;
  g = mix(vec3(dot(g, vec3(0.2126, 0.7152, 0.0722))), g, uGrade.y);
  vec2 q = vUv - 0.5;
  g *= 1.0 - uGrade.z * smoothstep(0.25, 0.85, dot(q, q) * 2.0);
  c = mix(c, g, uW);

  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  // As the screen shows it: into a picture of its own first, for its edges (step 511).
  gl_FragColor = sRGBTransferOETF(gl_FragColor);
}
`;
