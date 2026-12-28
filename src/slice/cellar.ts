import * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import { type Opening, homeLight, mul } from './facade';
import type { Kit } from './kit';
import { windowBox } from './windowBox';

/** GFX-MAP, step 748: the floor a London house has below the street. As much of it as shows: the heads of its windows, and what is behind the railings. */
const C = GFX.cellar;
const IRON = 0x15171a;

/** The openings, one under each window of the ground floor: from the pavement to the top of the plinth. */
export const cellarHoles = (windows: readonly Opening[], top: number): Opening[] => windows.map((o) => ({ x: o.x + (o.w - C.wide) / 2, y: C.sill, w: C.wide, h: top - C.sill }));

/** The window in one: a frame, two bars and dull glass, a light behind some, and iron before it. */
export function cellarWindow(k: Kit, o: Opening, frame: number, draw: number): void {
  const { x, y, w, h } = o;
  const cx = x + w / 2;
  k.box('granite', cx, 0, 0.03, w + 0.12, y, 0.09, 0x8f8b82, 0.008);
  for (const s of [-1, 1]) k.box('paint', cx + s * (w / 2 - 0.025), y, -0.09, 0.05, h, 0.05, frame);
  for (const yy of [y, y + h - 0.045]) k.box('paint', cx, yy, -0.09, w, 0.045, 0.05, frame);
  for (const s of [-1, 1]) k.box('paint', cx + (s * w) / 6, y, -0.09, 0.022, h, 0.03, frame);
  k.add('glass', new THREE.PlaneGeometry(w - 0.1, h - 0.09).translate(cx, y + h / 2, -0.092));
  // The room goes down, not back: a lamp on its ceiling is what one sees of it, and there is a floor just behind.
  const light = homeLight(draw);
  const at = x + w * (draw * 97 % 1 < 0.5 ? 0.3 : 0.7);
  k.add(light ? 'roomLit' : 'room', new THREE.PlaneGeometry(w, h, 8, 4).translate(cx, y + h / 2, -0.13), light ? light.color : 0x8d8a80, (p) =>
    light ? light.power * (0.35 + 0.9 * Math.exp(-((p.x - at) ** 2 * 9 + (p.y - y - h) ** 2 * 14))) : 0.3 + 0.45 * ((p.y - y) / h));
  k.fine(() => {
    const n = Math.round(w / C.bars);
    for (let i = 1; i < n; i++) k.rod('iron', [x + (w * i) / n, y, -0.02], [x + (w * i) / n, y + h, -0.02], 0.008, IRON, 4);
    k.box('iron', cx, y + h * 0.5, -0.02, w, 0.014, 0.014, IRON);
  });
}

/** The area between the wall and the railings, from `p` to `q` along: dark, under a grating one can stand on. */
export function area(k: Kit, p: number, q: number, rail: number): void {
  const [z0, z1] = [0.075, rail - 0.08];
  k.poly('paint', [[p, 0.012, z1], [q, 0.012, z1], [q, 0.012, z0], [p, 0.012, z0]], 0x0b0c0d);
  k.fine(() => {
    const n = Math.round((q - p) / C.grate);
    for (let i = 0; i <= n; i++) {
      const x = p + ((q - p) * i) / n;
      k.poly('iron', [[x - 0.008, 0.02, z1], [x + 0.008, 0.02, z1], [x + 0.008, 0.02, z0], [x - 0.008, 0.02, z0]], mul(IRON, 2.2));
    }
    for (const z of [z0 + 0.01, z1 - 0.01]) k.poly('iron', [[p, 0.021, z + 0.01], [q, 0.021, z + 0.01], [q, 0.021, z - 0.01], [p, 0.021, z - 0.01]], mul(IRON, 2.2));
  });
}

/** Troughs of flowers hung inside a run of railings, one planting to a house. */
export function hungTroughs(k: Kit, p: number, q: number, rail: number, planting: number, r: Rng): void {
  const n = Math.floor((q - p) / C.trough.each);
  const plan = GFX.windowBox.plantings[planting % GFX.windowBox.plantings.length]!;
  for (let i = 0; i < n; i++) windowBox(k, p + ((q - p) * (i + 0.5)) / n, C.trough.foot, rail - 0.15, C.trough.long, r, plan);
}
