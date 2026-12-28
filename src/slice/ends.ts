import { GFX } from '../config';
import { GROUND, KERB } from '../map/frontGrid';
import { cornice, downpipe, lowDress, mul, surround } from './facade';
import type { Building } from './front';
import type { Kit } from './kit';
import { isSquat, squat } from './squat';

/** How far back the wall at a free end comes (m). */
export const RETURN = 3.2;

/** The return walls of a front, or (step 285) of a short wall at a corner, where nothing goes on from its ends (`caps`). */
export function ends(k: Kit, w: number, b: Building, color: number): void {
  // (Step 502: of storeys over nothing, from their own foot.)
  const foot = b.roofed === 'air' ? b.above! - 0.1 : 0;
  const ground = Math.max(GROUND, foot);
  const top = b.h - KERB;
  // A free end: a return wall back into the block, or from the side the front is a stage flat with its windows' backs showing.
  const tall = Math.max(top, ground + 0.2);
  for (const [i, x] of [0.1, w - 0.1].entries()) {
    if (!b.caps?.[i]) continue;
    const high = b.over?.[i] ?? RETURN;
    const low = Math.min(high, b.returns?.[i] ?? RETURN);
    if (low >= high && high > 0.05) k.box(b.wall, x, foot, -high / 2, 0.2, tall - foot, high, color);
    else {
      if (low > 0.05 && ground > foot) k.box(b.wall, x, foot, -low / 2, 0.2, ground - foot, low, color);
      if (high > 0.05) k.box(b.wall, x, ground, -high / 2, 0.2, tall - ground, high, color);
      const j = b.joins?.[i];
      // (A hand behind the line of the two fronts, so that an old wall left standing there stays in front.)
      if (j && !foot) k.move(i * w + j[0] / 2, 0, j[1] / 2, () => k.box(b.wall, 0, 0, i ? -0.14 : 0.14, Math.hypot(j[0], j[1]), ground, 0.12, color), Math.atan2(-j[1], j[0]));
    }
  }
  if (!b.office && !b.podium && !b.splay) for (const i of [0, 1] as const) if (b.caps?.[i]) side(k, i * w, i, b, Math.min(b.bare?.[i] ?? 0, b.over?.[i] ?? RETURN), Math.min(b.bare?.[i] ?? 0, b.returns?.[i] ?? RETURN));
}

/**
 * Step 304: a house that stands forward of the next shows its side, and it was one blank sheet from the pavement to the
 * roof. Its lines run round the corner on to it for as far back as it is bare, and where there is room it has blind windows,
 * as such walls do. `long`: that far; `foot`: beside the shop.
 */
function side(k: Kit, x: number, e: 0 | 1, b: Building, long: number, foot: number): void {
  const S = GFX.bare;
  if (long < S.least) return;
  const top = b.h - KERB;
  const eaves = top - (b.top === 'none' ? 0.75 : 1.05);
  const each = (eaves - GROUND - 0.25) / b.storeys;
  // Along the wall from the front's line back; what stands out from it starts that much forward, and so fills the corner.
  const span = (out: number, to = long): [number, number] => (e ? [-out, to] : [-to, out]);
  const at = (d: number): number => (e ? d : -d);
  if (isSquat(b)) {
    k.move(x, 0, 0, () => {
      k.moulding(b.trim, ...span(0.09), top, 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
      squat(k, ...span(0), b, Math.round(long / GFX.squat.each), b.wallColor);
    }, e ? Math.PI / 2 : -Math.PI / 2);
    return;
  }
  k.move(x, 0, 0, () => {
    k.moulding(b.trim, ...span(0.09), top, 0.02, [[-0.42, 0], [0.06, 0], [0.09, 0.03], [0.09, 0.1], [-0.18, 0.16], [-0.45, 0.1]], b.trimColor);
    if (b.top !== 'none') cornice(k, b.trim, ...span(0.4), eaves, b.trimColor, b.top, 1);
    else for (let i = 0; i < 2; i++) k.box(b.wall, at((long - 0.05) / 2), eaves - 0.1 + i * 0.15, 0.03 + i * 0.015, long + 0.05, 0.075, 0.06, b.wallColor);
    if (b.bands) for (let s = 1; s < b.storeys; s++) k.moulding(b.trim, ...span(0.08), GROUND + 0.12 + s * each, 0, [[0, 0], [0.05, 0.015], [0.08, 0.05], [0.08, 0.14], [0.02, 0.19], [0, 0.19]], b.trimColor);
    if (foot >= S.least) {
      k.box(b.wall, at(foot / 2), 0, 0.03, foot, 0.62, 0.1, b.wallColor, 0.02);
      k.moulding(b.trim, ...span(0.09, foot), 3.86, 0, [[0, 0], [0.06, 0.02], [0.09, 0.06], [0.09, 0.12], [0, 0.14]], b.trimColor);
    }
    if (long < S.blind) return;
    for (let s = 0; s < b.storeys; s++) {
      const h = Math.min(each * 0.66, 2.35 - s * 0.22);
      const o = { x: at(long / 2) - S.wide / 2, y: GROUND + 0.25 + s * each + (each - h) * 0.42, w: S.wide, h };
      k.box(b.wall, o.x + o.w / 2, o.y, 0.004, o.w, o.h, 0.008, mul(b.wallColor, 0.8));
      surround(k, o, { ...b.win, dress: lowDress(b.win.dress), guard: false, box: false });
    }
    downpipe(k, at(long - 0.25), foot >= long ? 0 : GROUND, eaves - 0.1, b.wall.startsWith('stucco') ? 0xe8e2d2 : 0x1d1f21);
  }, e ? Math.PI / 2 : -Math.PI / 2);
}
