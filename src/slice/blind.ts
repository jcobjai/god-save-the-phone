import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import type { Building } from './front';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 137: what is on the ground floor of a side wall, which had been one flat plane: a painted foot, windows
 * bricked up long ago, a pipe or two to a box, a vent, and here and there an advertisement older than anybody.
 */
export interface Patch {
  /** Its left edge and its foot (m), and its size. */
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface WallThings {
  blocked: Patch[];
  boxes: Patch[];
  sign?: Patch;
  /** Step 421: a kitchen's extractor fan. */
  fan?: Patch;
}

const clear = (p: Patch, all: readonly Patch[], gap = 0.12): boolean => all.every((q) => p.x >= q.x + q.w + gap || q.x >= p.x + p.w + gap || p.y >= q.y + q.h + gap || q.y >= p.y + p.h + gap);

/** What a wall `w` m long has, clear of its `high` windows and its `bills`; `old`: there is an advertisement to paint. */
export function wallThings(w: number, seed: number, high: readonly Patch[], bills: readonly Patch[], old: boolean): WallThings {
  const S = GFX.side;
  const r = new Rng(seed * 6151 + Math.round(w * 100));
  const taken: Patch[] = [...high, ...bills];
  const fits = (p: Patch): boolean => p.x >= S.inset && p.x + p.w <= w - S.inset && clear(p, taken);
  const out: WallThings = { blocked: [], boxes: [] };
  if (old && r.next() < S.oldShare) {
    const long = Math.min(S.sign[0], w - S.inset * 2 - 0.8);
    const p = { x: (w - long) / 2, y: 3.13, w: long, h: long * S.sign[1] };
    if (long >= 3 && fits(p)) {
      out.sign = p;
      taken.push(p);
    }
  }
  for (let x = 0.9 + r.next() * 0.6; x + S.window[0] < w - 0.6; x += 2.1 + r.next() * 1.2) {
    const p = { x, y: 0.95, w: S.window[0], h: S.window[1] };
    if (r.next() > S.blocked || !fits(p)) continue;
    out.blocked.push(p);
    taken.push(p);
  }
  for (let i = 0; i < 4 && out.boxes.length < 2; i++) {
    const [bw, bh] = S.boxes[r.int(S.boxes.length)]!;
    const p = { x: S.inset + r.next() * Math.max(0, w - S.inset * 2 - bw), y: 1.05 + r.next() * 0.9, w: bw, h: bh };
    if (!fits(p)) continue;
    out.boxes.push(p);
    taken.push(p);
  }
  // Out of a stream of its own, so that nothing else on the wall moves for it.
  const f = new Rng(seed * 2659 + Math.round(w * 100) + 421);
  if (f.next() < S.fan.share)
    for (let i = 0; i < 4 && !out.fan; i++) {
      const p = { x: S.inset + f.next() * Math.max(0, w - S.inset * 2 - S.fan.size), y: S.fan.foot[0] + f.next() * (S.fan.foot[1] - S.fan.foot[0]), w: S.fan.size, h: S.fan.size };
      if (fits(p)) out.fan = p;
    }
  return out;
}

/** Step 750: a place along a wall `w` m long clear of `things` by a quarter of a metre, by lot `salt`, for the `share` of walls that have one. */
function spot(w: number, seed: number, salt: number, share: number, things: readonly Patch[]): number | null {
  const r = new Rng(seed * 4447 + Math.round(w * 100) + salt);
  if (w < 3 || r.next() >= share) return null;
  for (let i = 0; i < 6; i++) {
    const x = 0.6 + r.next() * (w - 1.2);
    if (things.every((t) => x < t.x - 0.25 || x > t.x + t.w + 0.25)) return x;
  }
  return null;
}

/** Where its lamp is, if it has one. */
export const sideLamp = (w: number, seed: number, things: readonly Patch[]): number | null =>
  spot(w, seed, 750, GFX.side.lamp.share, things.filter((t) => t.y + t.h > GFX.side.lamp.y - 0.35));
/** Where its creeper comes out of the ground. */
export const sideFoot = (w: number, seed: number, things: readonly Patch[]): number | null => spot(w, seed, 751, GFX.side.crept, things);

const tone = (c: number, k: number): number => new THREE.Color(c).multiplyScalar(k).getHex();

/** All but the holes, which the wall is built with (`front.ts`). */
export function dressWall(k: Kit, w: number, b: Building, t: WallThings, seed: number): void {
  const S = GFX.side;
  const r = new Rng(seed * 389 + 11);
  // Painted against the splashes, or a course of stone.
  const foot = 0.42 + r.next() * 0.2;
  // (Step 364: on brick only. On pale stone a black foot looks like a gap under the wall.)
  const painted = r.next() < 0.6 && b.wall.startsWith('brick');
  k.box(painted ? 'gloss' : b.trim, w / 2, 0, 0.012, w, foot, 0.024, painted ? S.foot[r.int(S.foot.length)]! : tone(b.trimColor, 0.82));
  for (const p of t.blocked) {
    const m = p.x + p.w / 2;
    k.box(b.wall, m, p.y, -0.11, p.w, p.h, 0.05, tone(b.wallColor, 0.74));
    k.box(b.trim, m, p.y - 0.09, 0.02, p.w + 0.16, 0.09, 0.12, tone(b.trimColor, 0.9));
    k.box(b.trim, m, p.y + p.h, 0.006, p.w + 0.2, 0.18, 0.02, tone(b.trimColor, 0.9));
  }
  for (const p of t.boxes) {
    const m = p.x + p.w / 2;
    const c = S.metal[r.int(S.metal.length)]!;
    k.box('paint', m, p.y, 0.05, p.w, p.h, 0.1, c, 0.01);
    k.fine(() => {
      k.box('paint', m, p.y + p.h * 0.1, 0.102, p.w * 0.84, p.h * 0.8, 0.006, tone(c, 0.88));
      // Its pipe goes down into the ground.
      k.tube('paint', m, 0, 0.03, 0.014, 0.014, p.y, tone(c, 0.8), 6);
    });
  }
  if (t.fan) fan(k, t.fan.x + t.fan.w / 2, t.fan.y + t.fan.h / 2, t.fan.w, S.metal[seed % S.metal.length]!);
  if (t.sign && b.shop.sign !== 'paint') k.sheet(b.shop.sign, t.sign.x + t.sign.w / 2, t.sign.y, 0.012, t.sign.w, t.sign.h);
}

/** Step 421: a kitchen's fan in its square box, going round behind its guard; what it has blown out has run down the wall. */
export function fan(k: Kit, x: number, y: number, size: number, metal: number): void {
  const [R, out] = [size * 0.4, 0.17];
  const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2((a! * size) / 2, (b! * size) / 2)));
  s.holes.push(new THREE.Path().absarc(0, 0, R, 0, Math.PI * 2, true));
  k.add('paint', new THREE.ExtrudeGeometry(s, { depth: out, bevelEnabled: false, curveSegments: k.lean ? 9 : 14 }).translate(x, y, 0), metal);
  k.add('iron', new THREE.CircleGeometry(R + 0.01, 20).translate(x, y, 0.02), 0x0e0f10);
  k.turning(x, y, () => {
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      const at = (r: number, t: number, z: number): [number, number, number] => [x + Math.cos(a + t) * r, y + Math.sin(a + t) * r, z];
      k.poly('fan', [at(R * 0.2, -0.3, 0.07), at(R * 0.9, -0.26, 0.06), at(R * 0.94, 0.1, 0.09), at(R * 0.88, 0.42, 0.12), at(R * 0.2, 0.7, 0.1)], 0x9aa0a2);
    }
  }, true);
  k.vent(x, y, out + 0.03);
  k.tube('iron', x, y - R * 0.2, 0.1, R * 0.2, R * 0.2, R * 0.4, 0x3a3e40, 8);
  k.fine(() => {
    for (const q of [0.34, 0.67, 0.99]) k.add('iron', new THREE.TorusGeometry(R * q, 0.006, 3, 20).translate(x, y, out + 0.004), 0x55595a);
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 4; k.rod('iron', [x - Math.cos(a) * R, y - Math.sin(a) * R, out], [x + Math.cos(a) * R, y + Math.sin(a) * R, out], 0.006, 0x55595a, 4); }
    k.rod('iron', [x + size / 2 - 0.04, y - size / 2, 0.03], [x + size / 2 - 0.04, y - size / 2 - 0.5, 0.03], 0.012, 0x2a2c2e, 5);
  });
}
