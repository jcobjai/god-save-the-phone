import * as THREE from 'three';
import { STREET_NAMES } from '../config';
import { GROUND } from '../map/frontGrid';
import type { Kit } from './kit';

/** The sheet all the names are painted on. */
export const PLATES = 'streetPlates';
const { sheet: S, size: [WIDE, TALL] } = STREET_NAMES;

/**
 * GFX-MAP, step 472: a street's name in enamel on a front `w` m long, over the shop and under the first floor's sills, by its
 * row on the sheet: at the start and at the end. `inset`: from the end of the wall; `room`: up to those sills from the first floor (m).
 */
export function streetPlate(k: Kit, w: number, names: readonly (number | null)[], inset: number, room: number): void {
  names.forEach((n, end) => {
    if (n === null) return;
    const x = end ? w - inset - WIDE / 2 : inset + WIDE / 2;
    const y = GROUND + 0.1 + Math.max(0, room - 0.1 - TALL) / 2;
    k.box('paint', x, y - 0.012, 0.034, WIDE + 0.024, TALL + 0.024, 0.02, 0xe9e2cc);
    const [u, v] = [(n % S.across) / S.across, 1 - Math.floor(n / S.across) / S.down];
    const g = new THREE.PlaneGeometry(WIDE, TALL).translate(x, y + TALL / 2, 0.0455);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, u + uv.getX(i) / S.across, v - (1 - uv.getY(i)) / S.down);
    k.add(PLATES, g);
  });
}

/** Paints every name (`StreetNames.all`) on the sheet: cream on blue enamel, a line round it and a crown before it. */
export function paintPlates(g: CanvasRenderingContext2D, W: number, H: number, names: readonly string[]): void {
  const [w, h] = [W / S.across, H / S.down];
  g.fillStyle = '#17315f';
  g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle';
  names.forEach((name, i) => {
    const [x, y] = [(i % S.across) * w, Math.floor(i / S.across) * h];
    g.strokeStyle = '#efe6cf';
    g.lineWidth = 1.5;
    g.strokeRect(x + 4.5, y + 4.5, w - 9, h - 9);
    g.fillStyle = '#e2b64e';
    const [cx, cy] = [x + 25, y + h / 2];
    g.beginPath();
    for (const [a, b] of [[-11, 9], [-13, -7], [-6, 0], [0, -11], [6, 0], [13, -7], [11, 9]] as const) g.lineTo(cx + a, cy + b);
    g.fill();
    g.fillStyle = '#f5eeda';
    g.textAlign = 'center';
    const text = name.toUpperCase();
    let size = h * 0.5;
    do g.font = `600 ${size}px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    while (g.measureText(text).width > w - 58 && (size -= 0.5) > 8);
    g.fillText(text, x + 44 + (w - 56) / 2, y + h / 2 + 1);
  });
}
