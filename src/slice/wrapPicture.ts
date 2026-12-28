import { hash01 } from '../map/geom2d';

/** The two houses there are pictures of: wall, mortar or joint, stone, shade, and how the ground floor of it is. */
const HOUSES = [
  { wall: '#b98f6c', line: '#a47d5e', stone: '#e6ddca', shade: '#8d7a66', brick: true },
  { wall: '#ded5c2', line: '#cbc1ad', stone: '#efe8d9', shade: '#a59b88', brick: false },
] as const;

/**
 * GFX-MAP, step 412: what is printed on the sheet over a house that is having work done: the house, as it will be, on a
 * better day than this one. Three windows wide, and it meets itself at the sides. Main thread only.
 */
export function wrapPicture(g: CanvasRenderingContext2D, w: number, h: number, kind: number): void {
  const H = HOUSES[kind % HOUSES.length]!;
  const box = (c: string, x: number, y: number, a: number, b: number): void => {
    g.fillStyle = c;
    g.fillRect(x * w, y * h, a * w, b * h);
  };
  box(H.wall, 0, 0, 1, 1);
  if (H.brick) {
    const [bw, bh] = [w / 48, h / 150];
    for (let r = 0; r < 150; r++)
      for (let c = 0; c < 48; c++) {
        const t = hash01(r * 61 + c, 7);
        g.fillStyle = t < 0.3 ? 'rgba(90,50,30,0.16)' : t > 0.75 ? 'rgba(255,235,200,0.14)' : 'rgba(0,0,0,0)';
        g.fillRect((c + (r % 2) * 0.5) * bw, r * bh, bw, bh);
      }
    for (let r = 0; r < 150; r++) box(H.line, 0, r / 150, 1, 0.0012);
  } else for (let r = 0; r < 30; r++) {
    box(H.line, 0, r / 30, 1, 0.0022);
    for (let c = 0; c < 12; c++) box(H.line, (c + (r % 2) * 0.5) / 12, r / 30, 0.0022, 1 / 30);
  }
  // Cornice, and a string course under each row but the lowest.
  box(H.shade, 0, 0.062, 1, 0.014);
  box(H.stone, 0, 0, 1, 0.062);
  for (let i = 0; i < 24; i++) box(H.shade, (i + 0.25) / 24, 0.04, 0.5 / 24, 0.016);
  const rows = [[0.115, 0.13], [0.33, 0.19], [0.62, 0.25]] as const;
  rows.forEach(([y, tall], r) => {
    if (r) {
      box(H.stone, 0, y - 0.055, 1, 0.014);
      box(H.shade, 0, y - 0.041, 1, 0.005);
    }
    for (let c = 0; c < 3; c++) {
      const [mid, wide] = [(c + 0.5) / 3, 0.15];
      const [x, tw] = [mid - wide / 2, wide];
      // The stone round it, and its shadow: from the left, all day.
      box('rgba(60,40,25,0.35)', x - 0.018, y - 0.012, tw + 0.052, tall + 0.03);
      box(H.stone, x - 0.022, y - 0.02, tw + 0.044, tall + 0.036);
      box(H.stone, x - 0.035, y + tall + 0.006, tw + 0.07, 0.014);
      if (r === 2) {
        box(H.shade, x - 0.04, y - 0.03, tw + 0.08, 0.006);
        box(H.stone, x - 0.045, y - 0.043, tw + 0.09, 0.014);
      }
      const sky = g.createLinearGradient(0, y * h, 0, (y + tall) * h);
      sky.addColorStop(0, '#7fa9c9');
      sky.addColorStop(0.6, '#c9dbe4');
      sky.addColorStop(1, '#5e6f78');
      g.fillStyle = sky;
      g.fillRect(x * w, y * h, tw * w, tall * h);
      // Curtains, drawn back alike in every one of them.
      for (const e of [0, 1]) {
        g.fillStyle = '#efe6d2';
        g.beginPath();
        const [ex, q] = [(x + e * tw) * w, e ? -1 : 1];
        g.moveTo(ex, y * h);
        g.lineTo(ex + q * tw * 0.42 * w, y * h);
        g.quadraticCurveTo(ex + q * tw * 0.3 * w, (y + tall * 0.5) * h, ex + q * tw * 0.1 * w, (y + tall * 0.62) * h);
        g.lineTo(ex + q * tw * 0.16 * w, (y + tall) * h);
        g.lineTo(ex, (y + tall) * h);
        g.fill();
      }
      const bar = '#f6f2e8';
      box(bar, x, y + tall / 2 - 0.004, tw, 0.008);
      for (const e of [0, 1 / 3, 2 / 3, 1]) box(bar, x + e * tw - 0.003, y, 0.006, tall);
      for (const e of [0, 0.25, 0.75, 1]) box(bar, x, y + e * tall - 0.002, tw, 0.004);
      // In one of them the telephone, home and safe.
      if (r === 1 && c === 1) {
        box('#8a6a34', x + tw * 0.41, y + tall * 0.63, tw * 0.2, tall * 0.34);
        box('#1b1b1f', x + tw * 0.425, y + tall * 0.645, tw * 0.17, tall * 0.31);
        box('#8fd0e8', x + tw * 0.44, y + tall * 0.68, tw * 0.14, tall * 0.23);
      }
    }
  });
  // Ink on cloth, a year in the weather.
  g.fillStyle = 'rgba(226,226,220,0.3)';
  g.fillRect(0, 0, w, h);
}
