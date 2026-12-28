import type * as THREE from 'three';
import { WINDOWS } from '../config';

/** How much of the street it throws back: more by day, when the street is far brighter than a shop is inside. */
const shining = { value: 1 };
export const shineAt = (night: number): number => WINDOWS.shine.day + (WINDOWS.shine.night - WINDOWS.shine.day) * Math.sqrt(night);
export function setShine(night: number): void {
  shining.value = shineAt(night);
}

/** Step 585: how bright something as bright as `v` stands in the glass: the end of a sunlit street left nothing to be seen of the shop. */
export function held(v: number): number {
  const { from, room } = WINDOWS.shine.glare;
  return v <= from ? v : from + (v - from) / (1 + (v - from) / room);
}

/**
 * GFX-MAP, step 416: panes that shine. A clear pane is drawn at a quarter strength so that the shop is seen through it, and its
 * reflections were at a quarter too: from the pavement a window was a hole. What it reflects is now whole, and less is seen
 * through it the more aslant it is looked at.
 */
export function shine(m: THREE.Material): void {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  const { least, most, sun, glare } = WINDOWS.shine;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.uShining = shining;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShining;').replace('#include <opaque_fragment>', `{
  float aslant = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 5.0);
  float keeps = 1.0 - (1.0 - diffuseColor.a) * (1.0 - ${least.toFixed(3)} - ${(1 - least).toFixed(3)} * aslant);
  vec3 seen = reflectedLight.indirectSpecular * uShining;
  float bright = max(seen.r, max(seen.g, seen.b));
  float over = bright - ${glare.from.toFixed(3)};
  if (over > 0.0) seen *= (${glare.from.toFixed(3)} + over / (1.0 + over / ${glare.room.toFixed(3)})) / bright;
  outgoingLight = (totalDiffuse * diffuseColor.a + min(reflectedLight.directSpecular * ${sun.toFixed(3)} + seen, vec3(${most.toFixed(3)}))) / max(keeps, 0.001);
  diffuseColor.a = keeps;
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key}-shine`;
}
