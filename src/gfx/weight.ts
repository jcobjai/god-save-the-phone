import { GFX } from '../config';

/** Live switch for the new picture (F10, `?gfx=0`). */
export const gfxState = { on: GFX.on as boolean, /** Share of the screen's pixels, each way, the new picture is drawn at. */ scale: GFX.scale as number };

/** How much of the new picture applies at a place: all of it everywhere (GFX-MAP); confined, 1 at Oxford Circus easing to 0 by the outer ring. */
export function gfxWeight(x: number, z: number, everywhere: boolean = GFX.everywhere): number {
  if (!gfxState.on) return 0;
  if (everywhere) return 1;
  const { x: cx, z: cz, inner, outer } = GFX.circus;
  const t = Math.min(1, Math.max(0, (outer - Math.hypot(x - cx, z - cz)) / (outer - inner)));
  return t * t * (3 - 2 * t);
}

/** The size the scene is drawn at for a screen of `w` x `h`: `scale` of it each way (a quarter at least, never more than all). */
export function drawSize(w: number, h: number, scale: number): [number, number] {
  const s = Math.min(1, Math.max(0.25, scale));
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))];
}
