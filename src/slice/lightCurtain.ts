import * as THREE from 'three';
import { GFX } from '../config';
import type { Wire } from '../map/overStreet';
import { Kit } from './kit';
import type { MergePlan } from './merge';
import type { Piece } from './signature';

/** A crown drawn in lamps, in a circle of radius 1: its band, three points with deep gaps between, a ball on each. Is (x, y) in it? */
export function inCrown(x: number, y: number): boolean {
  if (Math.abs(x) < 0.94 && y > -0.7 && y < -0.36) return true;
  return [[-0.76, 0.2], [0, 0.42], [0.76, 0.2]].some(([c, top]) => {
    if (Math.hypot(x - c!, y - top! - 0.12) < 0.15) return true;
    return y >= -0.38 && y < top! && Math.abs(x - c!) < 0.4 * (1 - (y + 0.38) / (top! + 0.38)) + 0.03;
  });
}

/**
 * GFX-MAP, step 655: a curtain of lamps, along x from 0 to `span`, its ends at height 0: strand by strand, longer and shorter in
 * swags, with a crown of gold lamps in the middle of the white.
 */
export function curtainOf(k: Kit, span: number): void {
  const C = GFX.curtain;
  const at = (x: number): number => -C.sag * span * 4 * (x / span) * (1 - x / span);
  for (let i = 0; i < 16; i++) k.rod('iron', [(span * i) / 16, at((span * i) / 16), 0], [(span * (i + 1)) / 16, at((span * (i + 1)) / 16), 0], 0.016, 0x1c1d20, 4);
  for (const x of [0.03, span - 0.03]) k.box('iron', x, -0.16, 0, 0.06, 0.32, 0.32, 0x26282c, 0.01);
  const many = Math.floor((span - 1) / C.strand / 2);
  const swags = Math.max(1, Math.round(span / 9));
  const middle = at(span / 2) - C.long * 0.56;
  for (let i = -many; i <= many; i++) {
    const x = span / 2 + i * C.strand;
    // Swags to either side; over the crown all hang as long as it needs.
    const own = 0.75 + 1.5 * Math.abs(Math.cos((x / span) * Math.PI * swags));
    const near = Math.max(0, 1 - Math.max(0, Math.abs(i * C.strand) - C.crown * 0.85) / 1.6);
    const long = own + (C.long - own) * near;
    const top = at(x);
    k.rod('iron', [x, top, 0], [x, top - long, 0], 0.005, 0x4a4640, 3);
    for (let d = C.drop * (i % 2 ? 1 : 0.5); d <= long; d += C.drop) {
      const y = top - d;
      const king = inCrown((x - span / 2) / C.crown, (y - middle) / C.crown);
      const r = king ? C.big : C.small;
      k.add('festoon', new THREE.OctahedronGeometry(r).translate(x, y, 0), king ? C.gold : C.white);
    }
  }
}

/** All of them, each a piece of its own. */
export function buildCurtains(wires: readonly Wire[], kerb: number, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece[] {
  return wires.map(({ a, b }, i) => {
    const k = new Kit();
    k.move(a[0], kerb + GFX.curtain.up, a[1], () => curtainOf(k, Math.hypot(b[0] - a[0], b[1] - a[1])), -Math.atan2(b[1] - a[1], b[0] - a[0]));
    const group = k.build(mats, plan);
    group.name = `curtain_${i}`;
    return { id: `curtain${i}`, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, group, see: GFX.curtain.see };
  });
}
