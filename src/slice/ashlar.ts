import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 731: a wall of great squared stones, each standing a little out of its joints, as a ground storey of 1830 has them:
 * the joints are real, so the sun draws them.
 */
export interface Block { x0: number; x1: number; y0: number; y1: number }

/** The stones of a piece of wall from (x0, y0) to (x1, y1): courses about `high`, whole ones and halves turn about. */
export function courses(x0: number, x1: number, y0: number, y1: number, high = 0.46, joint = 0.045): Block[] {
  const n = Math.max(1, Math.round((y1 - y0) / high));
  const h = (y1 - y0) / n;
  const w = x1 - x0;
  const m = Math.max(1, Math.round(w / 0.95));
  const out: Block[] = [];
  for (let j = 0; j < n; j++) {
    // Every other course is out by half a stone.
    const cuts = j % 2 || m < 2 ? Array.from({ length: m + 1 }, (_, i) => i / m) : [0, ...Array.from({ length: m }, (_, i) => (i + 0.5) / m), 1];
    if (m < 2 && j % 2) cuts.splice(1, 0, 0.5);
    for (let i = 0; i + 1 < cuts.length; i++)
      out.push({ x0: x0 + w * cuts[i]! + (i ? joint / 2 : 0), x1: x0 + w * cuts[i + 1]! - (i + 2 < cuts.length ? joint / 2 : 0), y0: y0 + j * h + joint / 2, y1: y0 + (j + 1) * h - joint / 2 });
  }
  return out;
}

/** A stone as it is painted on the wall's own picture (m), and how many there are of them across it and up. */
const PAINTED = { wide: 0.8, high: 0.4, across: 3, up: 5, edge: 0.025 } as const;

/** The stones, `out` m proud. Each takes its grain from inside one painted stone, or the painted joints would cross the real ones. */
export function ashlar(k: Kit, list: readonly Block[], out: number, color: number, tone: (c: number, by: number) => number): void {
  const { wide, high, across, up, edge } = PAINTED;
  // What is seen between them: the soot of the joints.
  const [x0, x1, y0, y1] = [Math.min(...list.map((b) => b.x0)), Math.max(...list.map((b) => b.x1)), Math.min(...list.map((b) => b.y0)), Math.max(...list.map((b) => b.y1))];
  const [u, v] = [edge, edge];
  k.poly('portland', [[x0, y0, 0.006], [x1, y0, 0.006], [x1, y1, 0.006], [x0, y1, 0.006]], tone(color, 0.5), [[u, v], [u + 0.7, v], [u + 0.7, v + 0.3], [u, v + 0.3]]);
  for (const [i, b] of list.entries()) {
    const [w, h] = [b.x1 - b.x0, b.y1 - b.y0];
    const row = Math.floor(hash01(i, 300 + Math.round(b.x0 * 90)) * up);
    const u0 = (Math.floor(hash01(i, 900 + Math.round(b.x0 * 90)) * across) + (row % 2 ? 0.5 : 0)) * wide + edge;
    const v0 = row * high + edge;
    const g = new THREE.BoxGeometry(w, h, out + 0.02);
    const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
    for (let n = 0; n < p.count; n++) uv.setXY(n, u0 + (p.getX(n) / w + 0.5) * Math.min(w, wide - 2 * edge), v0 + (p.getY(n) / h + 0.5) * (high - 2 * edge));
    k.add('portland', g.translate((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, out / 2 - 0.01), tone(color, 0.93 + 0.1 * hash01(i, Math.round(b.x0 * 90))));
  }
}

/** A tablet in a raised border, sunk in the middle: `w` by `h`, its foot at y. */
export function tablet(k: Kit, x: number, y: number, w: number, h: number, color: number, dark: number): void {
  for (const s of [-1, 1]) {
    k.box('portland', x + s * (w / 2 - 0.05), y, 0.035, 0.1, h, 0.09, color, 0.012);
    k.box('portland', x, y + (s > 0 ? h - 0.1 : 0), 0.035, w - 0.2, 0.1, 0.09, color, 0.012);
  }
  k.box('portland', x, y + 0.1, 0.006, w - 0.2, h - 0.2, 0.012, dark);
  // A paterna in the middle of it.
  k.move(x, y + h / 2, 0.012, () => {
    k.tube('portland', 0, 0, 0, Math.min(0.2, w * 0.24), Math.min(0.17, w * 0.2), 0.05, color, 16);
    k.tube('portland', 0, 0.05, 0, Math.min(0.08, w * 0.1), 0.03, 0.04, color, 10);
  }, 0, Math.PI / 2);
}
