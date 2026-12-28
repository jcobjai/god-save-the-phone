import { GFX } from '../config';

/** GFX-MAP, step 198: pixels across and down that contact shading is worked out at, for a picture of `w` by `h`. */
export function shadeSize(w: number, h: number): [number, number] {
  return [Math.max(1, Math.round(w / GFX.ao.part)), Math.max(1, Math.round(h / GFX.ao.part))];
}
