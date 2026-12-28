import * as THREE from 'three';
import { SCAFFOLD } from '../config';
import { hash01 } from '../map/geom2d';
import { polesOf } from '../map/scaffolds';
import type { NavData } from '../map/types';
import type { Outfit } from '../render/Figures';
import { pedOutfit } from '../render/wardrobe';
import type { Standing } from './kit';
import { liftsOf, openBay } from './scaffold';

/** Dressed for it, from the same wardrobe as everybody: the `i`-th builder in it. */
export function workwear(i: number): Outfit {
  let left = i;
  for (let look = 0; ; look++) {
    const o = pedOutfit((look * 7919 + 378) % 65536);
    if (o.torsoTile === 'fig_hivis' && o.hair === 'hardhat' && left-- === 0) return { ...o, pack: null };
  }
}

/**
 * GFX-MAP, step 378: who is on the scaffolding (`scaffold.ts`), for `Keepers`: at work on the wall in a bay with no netting
 * before it, and on the top boards looking at the street, with a cup of tea as a rule.
 */
export function crewOf(nav: NavData): Standing[] {
  const S = SCAFFOLD;
  const out: Standing[] = [];
  (nav.scaffolds ?? []).forEach((s, n) => {
    const seed = n + 1;
    const span = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]);
    const { bays } = polesOf(s);
    const lifts = liftsOf(s.h - nav.kerbHeight);
    const frame = new THREE.Matrix4().makeRotationY(-Math.atan2(s.b[1] - s.a[1], s.b[0] - s.a[0])).setPosition(s.a[0], nav.kerbHeight, s.a[1]);
    // They face -z of their own place: 0 is at the wall, half a turn is out at the street.
    const put = (bay: number, lift: number, turn: number, tea: boolean): void => {
      const x = ((bay + 0.3 + hash01(seed, 700 + bay + lift * 9) * 0.4) * span) / bays;
      const m = frame.clone().multiply(new THREE.Matrix4().makeRotationY(turn).setPosition(x, S.deck + lift * S.lift - 0.02, (S.inner + S.outer) / 2));
      out.push({ at: m.toArray(), shirt: SHIRT, apron: tea ? 0 : 1, sit: false, out: true, ...(tea ? { has: 'cup' as const } : {}) });
    };
    const open: [number, number][] = [];
    for (let j = 0; j < lifts; j++) for (let i = 0; i < bays; i++) if (openBay(seed, i, j)) open.push([i, j]);
    open.sort((p, q) => hash01(seed, 710 + p[0] * 13 + p[1]) - hash01(seed, 710 + q[0] * 13 + q[1]));
    for (const [i, j] of open.slice(0, 2)) put(i, j, (hash01(seed, 730 + i + j * 9) - 0.5) * 0.7, false);
    // (Not where the ladder comes up.)
    put(1 + Math.floor(hash01(seed, 740) * (bays - 1)), lifts, Math.PI + (hash01(seed, 741) - 0.5) * 1.1, hash01(seed, 742) < 0.75);
  });
  return out;
}
const SHIRT = 0x33405a;
