import * as THREE from 'three';
import { DRESSING, GFX } from '../config';
import { lampFalloff, lampUniforms } from './lampMap';
import { applyLook } from './look';

export { lampFalloff };

let disc: THREE.DataTexture | null = null;
/** White radial falloff, shared by lamp pools, contact shadows and coronas. */
export function softDisc(): THREE.DataTexture {
  if (disc) return disc;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.min(1, Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2 - 1));
      const v = Math.round(255 * (0.5 + 0.5 * Math.cos(d * Math.PI)));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  disc = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  disc.magFilter = THREE.LinearFilter;
  disc.minFilter = THREE.LinearMipmapLinearFilter;
  disc.generateMipmaps = true;
  disc.needsUpdate = true;
  return disc;
}

let lamp: THREE.DataTexture | null = null;
/** The lamp pool's own picture. */
export function lampDisc(): THREE.DataTexture {
  if (lamp) return lamp;
  const n = 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const v = Math.round(255 * lampFalloff(Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2) / (n / 2 - 1)));
      data.set([v, v, v, 255], (y * n + x) * 4);
    }
  lamp = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  lamp.magFilter = THREE.LinearFilter;
  lamp.minFilter = THREE.LinearMipmapLinearFilter;
  lamp.generateMipmaps = true;
  lamp.needsUpdate = true;
  return lamp;
}

/**
 * GFX-MAP, step 118: light that falls on the ground, in the shape of `picture`: what is drawn there already is multiplied,
 * so its stones, joints, paint and wet are still in it (added, it was a pale sheet over them). Its `opacity` is how many
 * times brighter it makes them.
 */
export function groundLight(color: number, picture: THREE.Texture, vertexColors = false): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ color, vertexColors, map: picture, transparent: true, opacity: 0, depthWrite: false, premultipliedAlpha: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  m.blending = THREE.CustomBlending;
  m.blendSrc = THREE.DstColorFactor;
  m.blendDst = THREE.OneFactor;
  return applyLook(m, { glow: true });
}
/**
 * GFX-MAP, step 167: how many times brighter one lamp's pool makes the ground where its light is `light` and all the lamps' together
 * `sum`: each multiplies what the last has left, and together they come to 1 + `gain` * `sum`, as light adds up.
 */
export function poolShare(light: number, sum: number, gain: number): number {
  const all = Math.max(light, sum);
  return all <= 0 ? 1 : (1 + gain * all) ** (light / all);
}

/** GFX-MAP, step 169: how many times brighter a vehicle's light makes ground that the street lamps have made 1 + `lamps` times so: with both it is 1 + `lamps` + `beam`. */
export const beamOver = (beam: number, lamps: number): number => 1 + beam / (1 + lamps);

/** A light on the ground that knows what the street lamps give it there (`streetSum`): `body` changes `diffuseColor`. */
function byLamps(m: THREE.MeshBasicMaterial, name: string, body: string): THREE.MeshBasicMaterial {
  const [compile, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey.bind(m)];
  m.onBeforeCompile = (s, r) => {
    compile(s, r);
    s.uniforms.uLampMap = lampUniforms.uLampMap;
    s.uniforms.uLampBox = lampUniforms.uLampBox;
    s.uniforms.uPools = lampUniforms.uPools;
    s.uniforms.uPoolTint = lampUniforms.uPoolTint;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPoolAt;\nvarying float vPoolUp;').replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
  vec4 poolAt = vec4(position, 1.0);
  #ifdef USE_INSTANCING
  poolAt = instanceMatrix * poolAt;
  #endif
  vPoolAt = (modelMatrix * poolAt).xz;
  vPoolUp = (modelMatrix * poolAt).y;`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPoolAt;\nvarying float vPoolUp;\nuniform sampler2D uLampMap;\nuniform vec4 uLampBox;\nuniform float uPools;\nuniform vec3 uPoolTint;\nfloat streetSum() { return texture2D(uLampMap, (vPoolAt - uLampBox.xy) * uLampBox.zw).a * ${DRESSING.lampLit.top.toFixed(3)}; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${body}`);
  };
  m.customProgramCacheKey = () => `${key()}|${name}`;
  return m;
}

/** The street lamps' pools: light on the ground that adds up where they meet (`poolShare`), from the sum in the lamps' picture. */
export const lampPools = (): THREE.MeshBasicMaterial =>
  byLamps(
    groundLight(0xffffff, lampDisc(), true),
    'pools',
    `  {
    float light = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b));
    if (light > 0.0005 && opacity > 0.001) {
      float all = max(light, streetSum());
      diffuseColor.rgb *= mix(vec3(1.0), uPoolTint, smoothstep(0.3, 0.7, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) / light));
      diffuseColor.rgb = (pow(1.0 + opacity * all * diffuseColor.rgb / light, vec3(light / all)) - 1.0) / opacity;
    }
  }`,
  );

/** Vehicles' lights on the road: what they add to the lamps' (`beamOver`). */
export const beamLights = (picture: THREE.Texture): THREE.MeshBasicMaterial => byLamps(groundLight(0xffffff, picture), 'beams', '  diffuseColor.rgb /= 1.0 + uPools * streetSum();');

const WALL = DRESSING.lampLit;
/** Step 520: how much of the lamps' light on the ground there is on a wall over it, `y` m up (`lampLit`). */
export const ON_WALL = `${WALL.wall.toFixed(3)} * (1.0 - smoothstep(${WALL.height[0]!.toFixed(3)}, ${WALL.height[1]!.toFixed(3)}, y))`;

/** Step 291: a lit shop's light on the pavement (`spill.ts`) the same way; `m` is on walls too, lamps under a cornice and by a door: step 520, the first as well; a door's little lamp stays as it is. */
export function shopLight(m: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
  byLamps(
    m,
    'shops',
    `  if (vPoolUp < 0.4) diffuseColor.rgb /= 1.0 + uPools * streetSum();
  // Step 301: a sheet before a lit front (flood.ts) lights that front, and not what is seen past its end.
  if (vFlood.y > 1.5) {
    vec3 sight = vec3(vPoolAt.x, vPoolUp, vPoolAt.y) - cameraPosition;
    float along = vFlood.x + ${GFX.flood.out.toFixed(3)} * dot(sight, vec3(vFloodWay.z, 0.0, -vFloodWay.x)) / max(-dot(sight, vFloodWay), 0.001);
    if (along < 0.0 || along > vFlood.y - 2.0) discard;
    // Step 520: and adds to what the street lamps give it.
    diffuseColor.rgb /= 1.0 + uPools * streetSum() * ${ON_WALL.replaceAll('y)', 'vPoolUp)')};
  }`,
  );
  const [compile, key] = [m.onBeforeCompile.bind(m), m.customProgramCacheKey.bind(m)];
  m.onBeforeCompile = (s, r) => {
    compile(s, r);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlood;\nvarying vec3 vFloodWay;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFlood = uv;\n  vFloodWay = normalize(mat3(modelMatrix) * normal);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlood;\nvarying vec3 vFloodWay;');
  };
  m.customProgramCacheKey = key;
  return m;
}

/** How many times brighter, with the lamps lit by `lamps` (0 to 1): it multiplies, so while the ground still has daylight on it a little goes a long way. */
export const lampGain = (lamps: number, gain: number): number => gain * lamps ** 3;
