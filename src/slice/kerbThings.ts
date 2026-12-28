import * as THREE from 'three';
import { hash01 } from '../map/geom2d';
import type { Kit } from './kit';
import { LOW_STONE } from './railings';

/** GFX-MAP, step 473: along the kerb (`src/map/kerbThings.ts` says where). The street at -z, the pavement at +z. */
const GREEN = 0x24382e;
const DARK = 0x2b3034;

/** The telephone company's cabinet: two doors to the pavement, louvres, a lid that throws the rain off, and what people have stuck on it. */
function cabinet(k: Kit): void {
  const [W, H, D] = [0.82, 1.18, 0.4];
  k.box(LOW_STONE, 0, 0, 0, W + 0.1, 0.07, D + 0.1, 0x9a968c, 0.01);
  k.box('paint', 0, 0.07, 0, W, H, D, GREEN, 0.012);
  k.box('paint', 0, 0.07 + H, 0, W + 0.06, 0.045, D + 0.07, 0x2c4437, 0.015);
  k.box('paint', 0, 0.115 + H, 0, W - 0.08, 0.02, D - 0.06, 0x2c4437, 0.008);
  for (const s of [-1, 1]) {
    k.box('paint', (s * W) / 4, 0.12, D / 2 + 0.006, W / 2 - 0.03, H - 0.1, 0.014, 0x294034, 0.006);
    k.fine(() => {
      for (const y of [0.2, 0.98]) for (let i = 0; i < 5; i++) k.box('trim', (s * W) / 4, y + i * 0.028, D / 2 + 0.014, 0.24, 0.01, 0.006, 0x0e1512);
      for (const y of [0.26, 0.66, 1.06]) k.tube('iron', s * (W / 2 - 0.012), y, D / 2 + 0.012, 0.011, 0.011, 0.07, 0x1b2822, 7);
      for (let i = 0; i < 6; i++) k.box('trim', s * (W / 2 + 0.002), 0.86 + i * 0.03, 0, 0.006, 0.011, 0.24, 0x0e1512);
    });
  }
  k.fine(() => {
    k.add('chrome', new THREE.CylinderGeometry(0.018, 0.018, 0.012, 10).rotateX(Math.PI / 2).translate(0.035, 0.68, D / 2 + 0.017), 0xb4b8bb);
    // Bills half scraped off, and small round and square stickers, on both long sides.
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
      const [a, b, c] = [hash01(i, 30 + s), hash01(i, 50 + s), hash01(i, 70 + s)];
      const color = [0xd9cfb8, 0xc7402f, 0xe9c24a, 0x3f7fa6, 0xe8e6df, 0x2a2a2c, 0xd87ca0][i]!;
      const g = i % 3 === 1 ? new THREE.CircleGeometry(0.035, 12) : new THREE.PlaneGeometry(0.06 + c * 0.09, 0.05 + a * 0.1);
      g.rotateZ((b - 0.5) * 0.7);
      if (s < 0) g.rotateY(Math.PI);
      k.add('paint', g.translate((a - 0.5) * (W - 0.24), 0.32 + b * 0.6, s * (D / 2 + (s > 0 ? 0.0165 : 0.003) + i * 0.0004)), color);
    }
  });
}

/** A post with a plate on it that says when one may stand here, and for how long; to both sides of it. */
function bayPlate(k: Kit, plate: string): void {
  k.tube('iron', 0, 0, 0, 0.045, 0.038, 0.12, 0x55595c, 12);
  k.tube('lead', 0, 0.1, 0, 0.0305, 0.0305, 2.4, 0x8b9094, 12);
  k.ball('lead', 0, 2.5, 0, 0.032, 0x8b9094, 0.6, 10);
  for (const y of [2.06, 2.38]) k.box('iron', 0, y, 0, 0.08, 0.028, 0.075, 0x55595c, 0.006);
  for (const s of [-1, 1]) {
    k.box('plastic', 0, 1.94, s * 0.042, 0.33, 0.52, 0.008, 0xc9ccce, 0.004);
    const g = new THREE.PlaneGeometry(0.315, 0.505);
    if (s < 0) g.rotateY(Math.PI);
    k.add(plate, g.translate(0, 2.2, s * 0.0468));
  }
}

/** Step 475: beside two lines, a small plate that says no; to both sides of its post. */
function noPlate(k: Kit, plate: string): void {
  k.tube('iron', 0, 0, 0, 0.045, 0.038, 0.12, 0x55595c, 12);
  k.tube('lead', 0, 0.1, 0, 0.0305, 0.0305, 2.25, 0x8b9094, 12);
  k.ball('lead', 0, 2.35, 0, 0.032, 0x8b9094, 0.6, 10);
  for (const y of [2.05, 2.23]) k.box('iron', 0, y, 0, 0.08, 0.024, 0.075, 0x55595c, 0.006);
  for (const s of [-1, 1]) {
    k.box('plastic', 0, 1.99, s * 0.042, 0.25, 0.32, 0.008, 0xc9ccce, 0.004);
    const g = new THREE.PlaneGeometry(0.24, 0.31);
    if (s < 0) g.rotateY(Math.PI);
    k.add(plate, g.translate(0, 2.15, s * 0.0468));
  }
}

/** The machine that takes the money: a sheet of sun on its head to run it, a screen, buttons, a slot. */
function payPost(k: Kit, plate: string): void {
  k.box(LOW_STONE, 0, 0, 0, 0.4, 0.03, 0.36, 0x9a968c, 0.008);
  k.box('paint', 0, 0.03, 0, 0.3, 1.42, 0.24, DARK, 0.02);
  k.box('paint', 0, 1.45, 0, 0.34, 0.05, 0.28, 0x1f4f8a, 0.015);
  k.move(0, 1.52, 0, () => {
    k.box('iron', 0, -0.03, 0, 0.05, 0.08, 0.05, DARK);
    k.box('gloss', 0, 0.05, 0, 0.32, 0.018, 0.26, 0x10192c);
  }, 0, 0.28);
  k.move(0, 0, 0.121, () => {
    k.box('paint', 0, 0.98, 0.004, 0.25, 0.4, 0.012, 0x1f4f8a);
    k.box('gloss', -0.03, 1.21, 0.012, 0.15, 0.1, 0.006, 0x3f5148);
    k.fine(() => {
      for (let i = 0; i < 9; i++) k.box('plastic', -0.075 + (i % 3) * 0.038, 1.15 - Math.floor(i / 3) * 0.032, 0.013, 0.028, 0.022, 0.008, 0xc9ccce);
      k.box('plastic', 0.085, 1.27, 0.013, 0.04, 0.04, 0.008, 0x3f9a58);
      k.box('plastic', 0.085, 1.21, 0.013, 0.04, 0.04, 0.008, 0xb8352c);
      k.box('chrome', 0.075, 1.08, 0.014, 0.07, 0.07, 0.008, 0xa9adb1);
      k.box('trim', 0.075, 1.112, 0.019, 0.045, 0.006, 0.004, 0x101214);
      k.box('trim', 0, 0.42, 0.002, 0.24, 0.008, 0.004, 0x15181a);
      k.box('chrome', 0, 0.72, 0.01, 0.15, 0.09, 0.012, 0x8e9296);
      k.box('trim', 0, 0.735, 0.017, 0.12, 0.055, 0.004, 0x101214);
    });
  });
  // The top of the plate, that has the letter on it.
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.2, 0.2);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.24 + uv.getX(i) * 0.52, 0.62 + uv.getY(i) * 0.325);
    if (s < 0) g.rotateY(Math.PI);
    k.add(plate, g.translate(0, s > 0 ? 0.56 : 1.1, s * 0.1225));
  }
}

/** What the plate says: the hours, as every such plate does. */
export function paintBay(g: CanvasRenderingContext2D, w: number, h: number): void {
  g.fillStyle = '#f4f5f3';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1b1d20';
  g.lineWidth = 4;
  g.strokeRect(7, 7, w - 14, h - 14);
  g.fillStyle = '#1f55a5';
  g.fillRect(w * 0.27, h * 0.065, w * 0.46, w * 0.46);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.font = `bold ${w * 0.42}px 'Gill Sans', 'Gill Sans MT', sans-serif`;
  g.fillText('P', w * 0.5, h * 0.065 + w * 0.245);
  g.fillStyle = '#1b1d20';
  ['Mon – Sat', '8.30 am – 6.30 pm', 'Pay at machine', '2 hours'].forEach((t, i) => {
    g.font = `${i === 3 ? 'bold ' : ''}${w * (i === 1 ? 0.1 : 0.115)}px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    g.fillText(t, w / 2, h * (0.49 + i * 0.12));
  });
}

/** Step 474: a sign on a post, its face to -z: a red disc with a bar across it, or a blue plate with an arrow. */
const post = (k: Kit, high: number): void => {
  k.tube('iron', 0, 0, 0.03, 0.05, 0.043, 0.14, 0x55595c, 12);
  k.tube('lead', 0, 0.1, 0.03, 0.035, 0.035, high, 0x8b9094, 12);
  k.ball('lead', 0, high + 0.1, 0.03, 0.036, 0x8b9094, 0.6, 10);
};
const flat = (k: Kit, points: readonly (readonly [number, number])[], y: number, z: number, color: number): void =>
  k.add('gloss', new THREE.ShapeGeometry(new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, b)))).rotateY(Math.PI).translate(0, y, z), color);
function noEntry(k: Kit): void {
  post(k, 2.6);
  k.add('lead', new THREE.CylinderGeometry(0.3, 0.3, 0.012, 32).rotateX(Math.PI / 2).translate(0, 2.36, -0.012), 0x9a9ea2);
  for (const y of [2.22, 2.5]) k.box('iron', 0, y - 0.014, 0.008, 0.3, 0.028, 0.03, 0x55595c);
  k.add('gloss', new THREE.CircleGeometry(0.298, 32).rotateY(Math.PI).translate(0, 2.36, -0.0195), 0xf2f2ee);
  k.add('gloss', new THREE.CircleGeometry(0.286, 32).rotateY(Math.PI).translate(0, 2.36, -0.021), 0xc4161c);
  flat(k, [[-0.225, -0.05], [0.225, -0.05], [0.225, 0.05], [-0.225, 0.05]], 2.36, -0.0225, 0xf2f2ee);
}
function oneWay(k: Kit): void {
  post(k, 2.55);
  k.box('lead', 0, 1.98, -0.012, 0.38, 0.62, 0.012, 0x9a9ea2);
  for (const y of [2.12, 2.44]) k.box('iron', 0, y - 0.014, 0.008, 0.26, 0.028, 0.03, 0x55595c);
  flat(k, [[-0.188, -0.308], [0.188, -0.308], [0.188, 0.308], [-0.188, 0.308]], 2.29, -0.0195, 0xf2f2ee);
  flat(k, [[-0.178, -0.298], [0.178, -0.298], [0.178, 0.298], [-0.178, 0.298]], 2.29, -0.021, 0x1f55a5);
  flat(k, [[-0.034, -0.24], [0.034, -0.24], [0.034, 0.05], [0.125, -0.03], [0.125, 0.07], [0, 0.24], [-0.125, 0.07], [-0.125, -0.03], [-0.034, 0.05]], 2.29, -0.0225, 0xf2f2ee);
}

/** No waiting (yellow, one bar across the disc) or no stopping (white, two), at any time. */
export const paintNo = (stop: boolean) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = stop ? '#f4f5f3' : '#f2c31c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#1b1d20';
  g.lineWidth = 4;
  g.strokeRect(7, 7, w - 14, h - 14);
  const [x, y, r] = [w / 2, h * 0.36, w * 0.27];
  g.fillStyle = '#1f55a5';
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#c4161c';
  g.lineWidth = w * 0.065;
  g.stroke();
  for (const s of stop ? [-1, 1] : [1]) {
    g.beginPath();
    g.moveTo(x - r * 0.68 * s, y - r * 0.68);
    g.lineTo(x + r * 0.68 * s, y + r * 0.68);
    g.stroke();
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#1b1d20';
  [stop ? 'No stopping' : 'No waiting', 'At any time'].forEach((t, i) => {
    g.font = `bold ${w * 0.135}px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    g.fillText(t, w / 2, h * (0.725 + i * 0.13));
  });
};

export const KERB_MODELS: Record<string, (k: Kit, f: Record<string, string>) => void> = {
  cabinet,
  no_entry: noEntry,
  one_way: oneWay,
  bay_plate: (k, f) => bayPlate(k, f.bay!),
  no_wait: (k, f) => noPlate(k, f.noWait!),
  no_stop: (k, f) => noPlate(k, f.noStop!),
  pay_post: (k, f) => payPost(k, f.bay!),
};
