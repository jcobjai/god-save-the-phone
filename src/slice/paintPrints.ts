import { BOARDS } from './boards';
import { paintPackets } from './paintPackets';
import { FARE } from './fare';
import { Rng } from '../core/rng';
import { ART, SHOWS, playbills } from './playhouse';
import { PICTURES, type Place } from './prints';
import { BOOKS, GIGS_BILLED, OLD_CAPTIONS, RECORDS } from './titles';

/**
 * GFX-MAP, step 399: paints the sheet of `prints.ts`. Every picture is our own and of nobody: flowers, a telephone sitting for
 * its portrait, a tree by night, blocks of colour; hills, the sea, lemons, roofs at dusk.
 */
type G = CanvasRenderingContext2D;

export function paintPrints(g: G): void {
  const bills = document.createElement('canvas');
  bills.width = bills.height = ART.size;
  playbills(bills.getContext('2d')!);
  PICTURES.bill.forEach((p, i) => {
    const b = ART.bill(i);
    g.drawImage(bills, b.x, b.y, b.w, b.h, p.x, p.y, p.w, p.h);
  });
  const each = (l: readonly Place[], draw: readonly ((g: G, w: number, h: number, r: Rng) => void)[], seed: number): void =>
    l.forEach((p, i) => {
      g.save();
      g.beginPath();
      g.rect(p.x, p.y, p.w, p.h);
      g.clip();
      g.translate(p.x, p.y);
      draw[i]!(g, p.w, p.h, new Rng(seed + i));
      g.restore();
    });
  each(PICTURES.tall, [flowers, sitter, tree, blocks], 3990);
  each(PICTURES.wide, [hills, sea, lemons, roofs], 3995);
  each(PICTURES.slate, SLATES.map((d, i) => chalked(d, BOARDS.slate[i]!)), 4010);
  each(PICTURES.dishes, DISHES.map((d, i) => plated(d, i % 2 ? '#c4281e' : '#fbe3a2', i % 2 ? '#fff2cc' : '#a8221e', BOARDS.dishes[i]!)), 4015);
  each(PICTURES.bowls, BOWLS.map((d, i) => plated(d, i % 2 ? '#7a1418' : '#f6e6c4', i % 2 ? '#f4d79a' : '#8a1c18', BOARDS.bowls[i]!)), 4020);
  each(PICTURES.towel, TOWELS, 4030);
  each(PICTURES.gig, GIGS, 4040);
  each(PICTURES.sleeve, PICTURES.sleeve.map((_, i) => sleeve(i)), 4050);
  each(PICTURES.flash, PICTURES.flash.map((_, i) => flashSheet(i)), 4080);
  each(PICTURES.cover, PICTURES.cover.map((_, i) => cover(i)), 4100);
  each(PICTURES.old, OLD, 4120);
  each(PICTURES.chalk, PICTURES.chalk.map((_, i) => today(i)), 4130);
  each(PICTURES.glass, PICTURES.glass.map(() => lookingGlass), 4140);
  each(PICTURES.long, PICTURES.long.map(() => lookingGlass), 4150);
  each(PICTURES.times, [showings], 4160);
  each(PICTURES.fare, FARE.map((f) => billOfFare(f)), 4170);
  paintPackets(g);
}

/** Step 450: cream card, a rule round it, a crown, the head in script and what there is, with the price against the edge. */
const billOfFare = (f: (typeof FARE)[number]) => (g: G, w: number, h: number): void => {
  g.fillStyle = '#f6eed8';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = f.ink;
  g.lineWidth = 1.5;
  g.strokeRect(8, 8, w - 16, h - 16);
  g.fillStyle = f.ink;
  g.beginPath();
  for (const [i, [x, y]] of ([[-9, 0], [9, 0], [12, -11], [5, -5], [0, -13], [-5, -5], [-12, -11]] as const).entries()) (i ? g.lineTo : g.moveTo).call(g, w / 2 + x, 29 + y);
  g.fill();
  g.textAlign = 'center';
  g.font = 'italic 700 19px Georgia, serif';
  g.fillText(f.head, w / 2, 50, w - 24);
  g.fillRect(w / 2 - 18, 57, 36, 1.5);
  g.font = '600 10.5px Georgia, serif';
  const step = (h - 82) / f.lines.length;
  f.lines.forEach(([what, price], i) => {
    const y = 75 + i * step;
    g.fillStyle = '#2a241c';
    g.textAlign = 'left';
    g.fillText(what, 13, y, w - 54);
    g.fillStyle = f.ink;
    g.textAlign = 'right';
    g.fillText(price, w - 13, y);
  });
};

/** Short strokes of a brush over a patch, `a` the way they lie, each a little off `c` (hue, saturation, lightness). */
function strokes(g: G, r: Rng, x: number, y: number, w: number, h: number, c: readonly [number, number, number], n: number, long: number, wide: number, a = 0): void {
  g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const [px, py, t, l] = [x + r.next() * w, y + r.next() * h, a + (r.next() - 0.5) * 0.5, long * (0.5 + r.next() * 0.8)];
    g.strokeStyle = `hsla(${c[0] + (r.next() - 0.5) * 16}, ${c[1] + (r.next() - 0.5) * 14}%, ${c[2] + (r.next() - 0.5) * 12}%, 0.75)`;
    g.lineWidth = wide * (0.6 + r.next() * 0.8);
    g.beginPath();
    g.moveTo(px - (Math.cos(t) * l) / 2, py - (Math.sin(t) * l) / 2);
    g.quadraticCurveTo(px, py + (r.next() - 0.5) * wide, px + (Math.cos(t) * l) / 2, py + (Math.sin(t) * l) / 2);
    g.stroke();
  }
}
const ground = (g: G, w: number, h: number, c: string): void => {
  g.fillStyle = c;
  g.fillRect(0, 0, w, h);
};
/** What is inside a shape, painted in strokes. */
function within(g: G, shape: () => void, paint: () => void): void {
  g.save();
  g.beginPath();
  shape();
  g.clip();
  paint();
  g.restore();
}

function flowers(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#3c4a46');
  strokes(g, r, 0, 0, w, h * 0.74, [160, 14, 27], 420, 60, 16, 0.9);
  strokes(g, r, 0, h * 0.74, w, h * 0.26, [28, 38, 36], 200, 80, 14);
  g.lineWidth = 5;
  for (let i = 0; i < 13; i++) {
    g.strokeStyle = `hsl(${95 + r.next() * 30}, 30%, ${22 + r.next() * 14}%)`;
    g.beginPath();
    g.moveTo(w / 2 + (i - 6) * 4, h * 0.6);
    g.quadraticCurveTo(w / 2 + (i - 6) * 10, h * 0.42, w / 2 + (i - 6) * 22, h * (0.2 + r.next() * 0.2));
    g.stroke();
  }
  within(g, () => g.ellipse(w / 2, h * 0.72, w * 0.15, h * 0.14, 0, 0, 7), () => {
    ground(g, w, h, '#4f7ea0');
    strokes(g, r, w * 0.3, h * 0.55, w * 0.2, h * 0.32, [204, 36, 62], 60, 34, 10, 1.5);
    strokes(g, r, w * 0.5, h * 0.55, w * 0.2, h * 0.32, [212, 42, 30], 60, 34, 10, 1.5);
  });
  for (let i = 0; i < 24; i++) {
    const [x, y, s] = [w / 2 + (r.next() - 0.5) * w * 0.68, h * (0.13 + r.next() * 0.42), 15 + r.next() * 17];
    const hue = [6, 44, 338, 28, 350][r.int(5)]!;
    for (let q = 0; q < 9; q++) {
      const a = (q / 9) * Math.PI * 2 + r.next() * 0.4;
      g.fillStyle = `hsl(${hue + (r.next() - 0.5) * 12}, ${62 + r.next() * 16}%, ${50 + Math.sin(a) * -12 + r.next() * 10}%)`;
      g.beginPath();
      g.ellipse(x + Math.cos(a) * s * 0.6, y + Math.sin(a) * s * 0.6, s * 0.52, s * 0.3, a, 0, 7);
      g.fill();
    }
    g.fillStyle = '#5a3414';
    g.beginPath();
    g.arc(x, y, s * 0.24, 0, 7);
    g.fill();
  }
}

/** An ancestor: a telephone on a cushion, between curtains, in a light from the left. */
function sitter(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#1d1511');
  strokes(g, r, 0, 0, w, h, [24, 32, 12], 420, 70, 20, 1.2);
  const glow = g.createRadialGradient(w * 0.46, h * 0.42, 20, w * 0.46, h * 0.42, w * 0.6);
  glow.addColorStop(0, 'rgba(186,132,70,0.62)');
  glow.addColorStop(1, 'rgba(186,132,70,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  for (const s of [0, 1]) for (let i = 0; i < 7; i++) strokes(g, r, s ? w * 0.84 + i * 9 : i * 9, 0, 7, h * 0.8, [354, 58, 13 + (i % 3) * 9], 24, 120, 10, 1.57);
  within(g, () => g.ellipse(w / 2, h * 0.76, w * 0.36, h * 0.1, 0, 0, 7), () => {
    ground(g, w, h, '#5a1420');
    strokes(g, r, w * 0.1, h * 0.64, w * 0.8, h * 0.08, [352, 62, 42], 90, 60, 10);
    strokes(g, r, w * 0.1, h * 0.76, w * 0.8, h * 0.1, [350, 60, 18], 90, 60, 10);
  });
  g.fillStyle = '#d9ae52';
  for (const s of [-1, 1]) { g.beginPath(); g.arc(w / 2 + s * w * 0.35, h * 0.765, 12, 0, 7); g.fill(); }
  g.save();
  g.translate(w / 2, h * 0.45);
  g.rotate(-0.06);
  g.fillStyle = '#c79a46';
  g.fillRect(-w * 0.155, -h * 0.225, w * 0.31, h * 0.45);
  g.fillStyle = '#14181d';
  g.fillRect(-w * 0.14, -h * 0.213, w * 0.28, h * 0.426);
  const sheen = g.createLinearGradient(-w * 0.14, -h * 0.2, w * 0.14, h * 0.2);
  sheen.addColorStop(0, 'rgba(206,222,232,0.7)');
  sheen.addColorStop(0.45, 'rgba(120,150,170,0.16)');
  sheen.addColorStop(1, 'rgba(40,60,80,0.1)');
  g.fillStyle = sheen;
  g.fillRect(-w * 0.13, -h * 0.2, w * 0.26, h * 0.4);
  g.restore();
}

function tree(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#16263f');
  strokes(g, r, 0, 0, w, h * 0.72, [214, 44, 24], 460, 60, 14, 0.25);
  g.fillStyle = '#f3e7bd';
  g.beginPath();
  g.arc(w * 0.7, h * 0.2, 34, 0, 7);
  g.fill();
  for (let i = 1; i < 7; i++) {
    g.strokeStyle = `rgba(243,231,189,${0.3 - i * 0.04})`;
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w * 0.7, h * 0.2, 36 + i * 14, r.next(), 4.6 + r.next());
    g.stroke();
  }
  strokes(g, r, 0, h * 0.72, w, h * 0.28, [196, 34, 20], 260, 70, 13);
  const limb = (x: number, y: number, a: number, l: number, t: number): void => {
    const [nx, ny] = [x + Math.cos(a) * l, y + Math.sin(a) * l];
    g.strokeStyle = '#0a0d14';
    g.lineCap = 'round';
    g.lineWidth = t;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(nx, ny);
    g.stroke();
    if (t > 2.2) for (const s of [-1, 1]) limb(nx, ny, a + s * (0.28 + r.next() * 0.34), l * (0.68 + r.next() * 0.16), t * 0.64);
  };
  limb(w * 0.42, h * 0.84, -1.52, h * 0.17, 20);
}

function blocks(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#e8ddc6');
  strokes(g, r, 0, 0, w, h, [40, 34, 84], 300, 70, 16, 0.4);
  const l = [[0.1, 0.08, 0.5, 0.36, 12, 62, 46], [0.36, 0.3, 0.54, 0.34, 200, 38, 34], [0.14, 0.58, 0.42, 0.32, 42, 74, 54], [0.64, 0.7, 0.24, 0.2, 350, 28, 22]] as const;
  for (const [x, y, bw, bh, a, b, c] of l)
    within(g, () => g.rect(x * w, y * h, bw * w, bh * h), () => strokes(g, r, x * w, y * h, bw * w, bh * h, [a, b, c], 260, 60, 14, a > 100 ? 1.4 : 0.1));
}

/** The ground up to a line that rises and falls. */
const rise = (g: G, w: number, h: number, y: number, up: number, n: number, off: number) => (): void => {
  g.moveTo(0, h);
  for (let i = 0; i <= 24; i++) g.lineTo((w * i) / 24, y + Math.sin((i / 24) * n * Math.PI + off) * up);
  g.lineTo(w, h);
};

function hills(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#e6b678');
  strokes(g, r, 0, 0, w, h * 0.28, [30, 62, 66], 200, 80, 14);
  strokes(g, r, 0, h * 0.26, w, h * 0.26, [42, 78, 74], 160, 80, 12);
  g.fillStyle = '#fbeabc';
  g.beginPath();
  g.arc(w * 0.68, h * 0.34, 28, 0, 7);
  g.fill();
  const l = [[0.46, 14, 2.2, 0.4, 208, 22, 52], [0.56, 18, 2.8, 2, 150, 20, 40], [0.68, 16, 2, 4, 96, 34, 34], [0.82, 14, 3, 1, 72, 44, 40]] as const;
  for (const [y, up, n, off, a, b, c] of l) within(g, rise(g, w, h, y * h, up, n, off), () => strokes(g, r, 0, y * h - up, w, h * (1 - y) + up, [a, b, c], 240, 60, 11, -0.12));
  for (let i = 0; i < 9; i++) {
    const [x, y] = [w * (0.06 + r.next() * 0.88), h * (0.7 + r.next() * 0.16)];
    g.fillStyle = `hsl(110, 28%, ${16 + r.next() * 8}%)`;
    g.beginPath();
    g.ellipse(x, y - 15, 10, 21, 0, 0, 7);
    g.fill();
  }
}

function sea(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#a9c2cc');
  strokes(g, r, 0, 0, w, h * 0.46, [202, 26, 74], 260, 90, 18);
  strokes(g, r, w * 0.1, h * 0.08, w * 0.7, h * 0.2, [40, 24, 92], 50, 70, 16);
  within(g, () => g.rect(0, h * 0.46, w, h), () => {
    strokes(g, r, 0, h * 0.46, w, h * 0.2, [196, 40, 42], 220, 80, 9);
    strokes(g, r, 0, h * 0.64, w, h * 0.36, [202, 48, 29], 300, 90, 13);
    strokes(g, r, 0, h * 0.56, w, h * 0.4, [190, 30, 88], 26, 46, 4);
  });
  const boat = (x: number, y: number, s: number, c: string): void => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(x, y - 78 * s);
    g.lineTo(x + 44 * s, y - 8 * s);
    g.lineTo(x, y - 8 * s);
    g.moveTo(x - 5 * s, y - 66 * s);
    g.lineTo(x - 32 * s, y - 8 * s);
    g.lineTo(x - 5 * s, y - 8 * s);
    g.fill();
    g.fillStyle = '#3a2018';
    g.beginPath();
    g.moveTo(x - 40 * s, y - 4 * s);
    g.lineTo(x + 50 * s, y - 4 * s);
    g.lineTo(x + 32 * s, y + 13 * s);
    g.lineTo(x - 28 * s, y + 13 * s);
    g.fill();
  };
  boat(w * 0.64, h * 0.68, 1.25, '#f4ecd8');
  boat(w * 0.26, h * 0.51, 0.42, '#b9442f');
}

function lemons(g: G, w: number, h: number, r: Rng): void {
  ground(g, w, h, '#5a4334');
  strokes(g, r, 0, 0, w, h * 0.6, [22, 26, 25], 320, 70, 18, 1.1);
  strokes(g, r, 0, h * 0.6, w, h * 0.4, [38, 24, 74], 260, 90, 14, 0.05);
  within(g, () => { g.rect(w * 0.7, h * 0.3, w * 0.12, h * 0.44); g.rect(w * 0.738, h * 0.1, w * 0.044, h * 0.24); }, () => {
    ground(g, w, h, '#1e3a2a');
    strokes(g, r, w * 0.7, h * 0.1, w * 0.04, h * 0.64, [130, 28, 48], 30, 50, 6, 1.57);
    strokes(g, r, w * 0.76, h * 0.1, w * 0.06, h * 0.64, [140, 36, 14], 60, 50, 9, 1.57);
  });
  g.fillStyle = 'rgba(40,26,20,0.4)';
  g.beginPath();
  g.ellipse(w * 0.4, h * 0.79, w * 0.29, h * 0.07, 0, 0, 7);
  g.fill();
  within(g, () => g.ellipse(w * 0.38, h * 0.74, w * 0.27, h * 0.085, 0, 0, 7), () => {
    ground(g, w, h, '#dfe4e4');
    strokes(g, r, w * 0.1, h * 0.7, w * 0.6, h * 0.14, [208, 34, 68], 60, 60, 7);
  });
  for (const [x, y, s] of [[0.27, 0.62, 1], [0.49, 0.63, 1.05], [0.38, 0.66, 1.1], [0.37, 0.52, 0.95]] as const) {
    const [cx, cy, a, b] = [x * w, y * h, 46 * s, 33 * s];
    within(g, () => g.ellipse(cx, cy, a, b, 0.25, 0, 7), () => {
      ground(g, w, h, '#d9a21e');
      strokes(g, r, cx - a, cy - b, a * 1.3, b, [50, 86, 62], 34, 30, 8, 0.5);
      strokes(g, r, cx - a * 0.4, cy + b * 0.3, a * 1.4, b * 0.7, [36, 76, 38], 26, 30, 7, 0.4);
    });
  }
}

function roofs(g: G, w: number, h: number, r: Rng): void {
  const sky = g.createLinearGradient(0, 0, 0, h * 0.7);
  sky.addColorStop(0, '#39406e');
  sky.addColorStop(0.6, '#c26a5c');
  sky.addColorStop(1, '#f0b46a');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5; i++) strokes(g, r, 0, h * i * 0.12, w, h * 0.1, [[232, 28, 34], [262, 22, 42], [346, 34, 50], [16, 54, 58], [32, 74, 66]][i] as [number, number, number], 60, 100, 9);
  for (const [n, y, c] of [[0, 0.5, 34], [1, 0.62, 22], [2, 0.78, 11]] as const)
    for (let x = -20; x < w; ) {
      const [bw, top] = [38 + r.next() * 54, h * y + (r.next() - 0.5) * 50];
      g.fillStyle = `hsl(${250 - n * 14}, 22%, ${c + r.next() * 5}%)`;
      g.fillRect(x, top, bw + 1, h);
      if (r.next() < 0.5) {
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x + bw / 2, top - 20);
        g.lineTo(x + bw, top);
        g.fill();
      }
      g.fillRect(x + bw * 0.2, top - 26, 11, 30);
      if (n) for (let q = 0; q < 9; q++) if (r.next() < 0.45) { g.fillStyle = '#f6c866'; g.fillRect(x + 8 + (q % 3) * (bw / 3.4), top + 14 + Math.floor(q / 3) * 24, 7, 11); }
      x += bw;
    }
}

/** A line of type, `size` px high, no longer than `long`. */
const type = (g: G, s: string, x: number, y: number, long: number, size: number, c: string, how = 'bold'): void => {
  g.fillStyle = c;
  g.textBaseline = 'alphabetic';
  g.font = `${how} ${size}px 'Gill Sans', 'Gill Sans MT', sans-serif`;
  g.fillText(s, x, y, long);
};
/** Four lines and what each costs. */
function prices(g: G, lines: (typeof BOARDS)['slate'][number], x: number, w: number, h: number, ink: string, faint: number): void {
  g.fillStyle = ink;
  g.textBaseline = 'alphabetic';
  lines.forEach(([what, cost], i) => {
    const y = h * 0.27 + i * h * 0.2 + 3;
    g.globalAlpha = faint;
    g.textAlign = 'left';
    g.font = `22px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    g.fillText(what, x, y, w - x - 74);
    g.globalAlpha = 1;
    g.textAlign = 'right';
    g.font = `bold 24px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    g.fillText(cost, w - 16, y);
  });
}

type Sketch = (g: G) => void;
const line = (g: G, ...p: readonly (readonly [number, number])[]): void => {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
};
const curve = (g: G, x0: number, y0: number, cx: number, cy: number, x1: number, y1: number): void => {
  g.beginPath();
  g.moveTo(x0, y0);
  g.quadraticCurveTo(cx, cy, x1, y1);
  g.stroke();
};
const steam: Sketch = (g) => { for (const x of [-18, 0, 18]) { curve(g, x, -40, x + 12, -52, x, -62); curve(g, x, -62, x - 12, -72, x, -82); } };
/** Drawn in chalk about (0, 0), some 60 px each way: a cup, a slice of cake, a pot, a bun. */
const SLATES: readonly Sketch[] = [
  (g) => { steam(g); line(g, [-42, -28], [42, -28]); curve(g, -42, -28, -38, 34, 0, 34); curve(g, 0, 34, 38, 34, 42, -28); curve(g, 40, -18, 74, -14, 32, 14); g.beginPath(); g.ellipse(0, 42, 62, 9, 0, 0, 7); g.stroke(); },
  (g) => { line(g, [-52, 34], [52, 34], [52, -10], [-52, -34], [-52, 34]); line(g, [-52, 0], [52, 12]); line(g, [-52, 14], [52, 22]); g.beginPath(); g.arc(-28, -48, 11, 0, 7); g.stroke(); curve(g, -28, -59, -22, -72, -12, -74); },
  (g) => { g.beginPath(); g.ellipse(0, 6, 44, 36, 0, 0, 7); g.stroke(); curve(g, 40, 14, 62, 4, 70, -24); curve(g, 42, -4, 54, -10, 60, -26); curve(g, -40, -10, -78, -6, -38, 24); curve(g, -26, -24, 0, -40, 26, -24); g.beginPath(); g.arc(0, -42, 6, 0, 7); g.stroke(); },
  (g) => { curve(g, -60, 26, -50, -44, 0, -44); curve(g, 0, -44, 50, -44, 60, 26); curve(g, -60, 26, 0, 4, 60, 26); for (const x of [-32, -10, 12, 34]) curve(g, x, -36 + Math.abs(x) * 0.3, x - 8, -8, x - 4, 14); },
];
const chalked = (sketch: Sketch, lines: (typeof BOARDS)['slate'][number]) => (g: G, w: number, h: number, r: Rng): void => {
  ground(g, w, h, '#2b2f30');
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(255,255,255,${0.012 + r.next() * 0.03})`; g.lineWidth = 12 + r.next() * 26; const y = r.next() * h; curve(g, r.next() * w, y, w / 2, y + 30, r.next() * w, y + (r.next() - 0.5) * 60); }
  g.strokeStyle = '#efe9da';
  g.lineCap = g.lineJoin = 'round';
  g.lineWidth = 5;
  g.save();
  g.translate(92, h * 0.54);
  sketch(g);
  g.restore();
  prices(g, lines, 188, w, h, ['#f2ead6', '#f6d98a', '#f2ead6', '#f0b8b0'][r.int(4)]!, 0.85);
};

const oval = (g: G, x: number, y: number, a: number, b: number, c: string, t = 0): void => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill(); };
const plate: Sketch = (g) => { oval(g, 4, 46, 74, 17, 'rgba(60,20,10,0.25)'); oval(g, 0, 40, 72, 17, '#f6f3ec'); oval(g, 0, 38, 56, 11, '#dcd8ce'); };
/** In colour: a leg of something, a bun with what is in it, chips in a box, a bucket. */
const DISHES: readonly Sketch[] = [
  (g) => { plate(g); for (const [x, y, t] of [[-20, 12, -0.6], [22, 8, 0.5]] as const) { g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = '#f2e8d4'; g.fillRect(-6, 14, 12, 34); oval(g, -5, 48, 8, 7, '#f2e8d4'); oval(g, 5, 48, 8, 7, '#f2e8d4'); oval(g, 0, -8, 27, 34, '#a8581c'); oval(g, -4, -14, 20, 24, '#c87a2a'); oval(g, -9, -22, 8, 9, '#e6a54e'); g.restore(); } },
  (g) => { plate(g); g.fillStyle = '#c98236'; g.beginPath(); g.arc(0, -14, 52, Math.PI, 0); g.fill(); for (const [x, y] of [[-28, -36], [-8, -50], [14, -44], [30, -30], [0, -30]] as const) oval(g, x, y, 4, 2.6, '#f8e6b8', 0.4); g.fillStyle = '#5aa038'; for (let x = -56; x < 52; x += 14) oval(g, x + 7, -10, 10, 7, '#63a83c'); g.fillStyle = '#d23a28'; g.fillRect(-50, -7, 100, 8); g.fillStyle = '#f2b62c'; g.beginPath(); g.moveTo(-54, 1); g.lineTo(54, 1); g.lineTo(30, 14); g.fill(); g.fillStyle = '#5a2e18'; g.fillRect(-52, 4, 104, 15); g.fillStyle = '#c07a30'; g.fillRect(-50, 19, 100, 17); },
  (g) => { for (let i = 0; i < 13; i++) { g.save(); g.translate(-36 + i * 6, -10); g.rotate((i - 6) * 0.055); g.fillStyle = i % 2 ? '#f0c24a' : '#e2a82e'; g.fillRect(-4, -48 + ((i * 7) % 5) * 5, 9, 70); g.restore(); } g.fillStyle = '#d8281e'; g.beginPath(); g.moveTo(-46, -8); g.quadraticCurveTo(0, 12, 46, -8); g.lineTo(36, 54); g.lineTo(-36, 54); g.fill(); g.fillStyle = '#fff'; for (const x of [-22, 0, 22]) g.fillRect(x - 4, 6, 8, 46); },
  (g) => { for (const [x, y] of [[-26, -26], [2, -36], [28, -24], [-8, -18], [16, -16]] as const) { oval(g, x, y, 21, 17, '#a8581c'); oval(g, x - 4, y - 5, 13, 9, '#d08a38'); } g.fillStyle = '#f8f4ea'; g.beginPath(); g.moveTo(-50, -14); g.lineTo(50, -14); g.lineTo(38, 54); g.lineTo(-38, 54); g.fill(); g.fillStyle = '#d8281e'; for (const x of [-32, -8, 16]) { g.beginPath(); g.moveTo(x - 6, -14); g.lineTo(x + 10, -14); g.lineTo(x + 7, 54); g.lineTo(x - 3, 54); g.fill(); } },
];
const bowl: Sketch = (g) => { oval(g, 4, 48, 50, 10, 'rgba(60,20,10,0.25)'); g.fillStyle = '#f4f0e6'; g.beginPath(); g.moveTo(-62, -12); g.quadraticCurveTo(-50, 46, -22, 48); g.lineTo(22, 48); g.quadraticCurveTo(50, 46, 62, -12); g.fill(); g.fillStyle = '#2f5a9a'; g.fillRect(-55, 6, 110, 6); oval(g, 0, -12, 62, 19, '#e4ded0'); };
/** Noodles, dumplings in their basket, a roast bird on rice, tea. */
const BOWLS: readonly Sketch[] = [
  (g) => { bowl(g); oval(g, 0, -12, 54, 15, '#b0662a'); g.strokeStyle = '#f2d48a'; g.lineWidth = 4; for (let i = 0; i < 9; i++) curve(g, -44 + i * 6, -14 + (i % 3) * 5, -10 + i * 4, -26 + (i % 4) * 9, 18 + i * 4, -14 + (i % 2) * 6); oval(g, 26, -18, 15, 10, '#fbf4e4'); oval(g, 26, -18, 7, 6, '#f0a22a'); for (const [x, y] of [[-26, -18], [-14, -8], [4, -20], [-34, -8]] as const) oval(g, x, y, 5, 3, '#4f9a3a', 0.5); g.strokeStyle = '#7a2a1c'; g.lineWidth = 5; line(g, [10, -14], [64, -74]); line(g, [20, -12], [76, -68]); },
  (g) => { oval(g, 4, 44, 66, 14, 'rgba(60,20,10,0.25)'); g.fillStyle = '#c89a58'; g.fillRect(-60, 0, 120, 36); oval(g, 0, 36, 60, 13, '#c89a58'); g.strokeStyle = '#8a5f2c'; g.lineWidth = 3; for (const y of [8, 22]) curve(g, -60, y, 0, y + 24, 60, y); oval(g, 0, 0, 60, 15, '#dcb878'); oval(g, 0, 0, 53, 12, '#a87838'); for (const [x, y] of [[-30, -4], [0, -9], [30, -4], [-14, 3], [16, 3]] as const) { oval(g, x, y - 4, 17, 12, '#fbf6ea'); g.strokeStyle = '#d8cdb6'; g.lineWidth = 2; for (const q of [-6, 0, 6]) line(g, [x, y - 14], [x + q, y - 4]); } g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 5; g.save(); g.translate(0, 8); steam(g); g.restore(); },
  (g) => { plate(g); oval(g, -20, 22, 38, 20, '#fcfaf2'); oval(g, -28, 14, 22, 12, '#fff'); for (let i = 0; i < 6; i++) { g.save(); g.translate(-8 + i * 12, 14 + i * 2); g.rotate(-0.5); g.fillStyle = '#7a2412'; g.fillRect(-6, -26, 13, 44); g.fillStyle = '#e8b890'; g.fillRect(-3, -21, 8, 36); g.restore(); } for (const [x, y] of [[-46, 30], [-38, 36], [-52, 24]] as const) oval(g, x, y, 11, 5, '#4a9238', 0.6); },
  (g) => { oval(g, 4, 46, 62, 12, 'rgba(60,20,10,0.25)'); oval(g, -12, 8, 40, 36, '#f4f0e6'); g.strokeStyle = '#f4f0e6'; g.lineWidth = 11; curve(g, 22, 16, 44, 8, 52, -20); g.lineWidth = 7; curve(g, -48, -8, -82, 4, -46, 26); g.fillStyle = '#2f5a9a'; g.fillRect(-46, 0, 68, 5); g.fillRect(-46, 18, 68, 5); oval(g, -12, -26, 20, 7, '#dcd6c8'); oval(g, -12, -34, 6, 6, '#2f5a9a'); oval(g, 48, 40, 19, 12, '#f4f0e6'); oval(g, 48, 33, 18, 6, '#a86a22'); },
];
const plated = (dish: Sketch, paper: string, ink: string, lines: (typeof BOARDS)['slate'][number]) => (g: G, w: number, h: number): void => {
  ground(g, w, h, paper);
  const glow = g.createRadialGradient(92, h / 2, 10, 92, h / 2, 110);
  glow.addColorStop(0, 'rgba(255,250,225,0.75)');
  glow.addColorStop(1, 'rgba(255,250,225,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, w, h);
  g.lineCap = g.lineJoin = 'round';
  g.save();
  g.translate(92, h * 0.53);
  dish(g);
  g.restore();
  prices(g, lines, 188, w, h, ink, 0.9);
};

const crown = (g: G, x: number, y: number, s: number, c: string): void => {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x - s, y);
  for (const [px, py] of [[-1.15, -0.95], [-0.5, -0.42], [0, -1.2], [0.5, -0.42], [1.15, -0.95], [1, 0]] as const) g.lineTo(x + px * s, y + py * s);
  g.fill();
  for (const [px, py] of [[-1.15, -1.02], [0, -1.28], [1.15, -1.02]] as const) oval(g, x + px * s, y + py * s, s * 0.13, s * 0.13, c);
  g.fillRect(x - s, y + s * 0.1, s * 2, s * 0.22);
};
/** A linen ground with a hem of two stripes. */
const linen = (g: G, w: number, h: number, r: Rng, ground0: string, a: string, b: string): void => {
  ground(g, w, h, ground0);
  g.fillStyle = 'rgba(0,0,0,0.035)';
  for (let y = 0; y < h; y += 3) g.fillRect(0, y, w, 1);
  for (let i = 0; i < 40; i++) g.fillRect(r.next() * w, 0, 1, h);
  for (const [y, t, c] of [[14, 12, a], [31, 5, b], [h - 26, 12, a], [h - 36, 5, b]] as const) { g.fillStyle = c; g.fillRect(0, y, w, t); }
};
const [NAVY, RED, GILT, WHITE] = ['#23408a', '#c02a22', '#cf9d34', '#f6f3ea'];
/** Souvenirs: a telephone under a crown, a guard, a red telephone box, the pigeon, umbrellas, crowns by the dozen. */
const TOWELS: readonly ((g: G, w: number, h: number, r: Rng) => void)[] = [
  (g, w, h, r) => { linen(g, w, h, r, WHITE, RED, NAVY); crown(g, w / 2, 104, 34, GILT); g.fillStyle = NAVY; g.fillRect(w / 2 - 36, 126, 72, 122); g.fillStyle = '#cfe0ea'; g.fillRect(w / 2 - 29, 136, 58, 100); oval(g, w / 2, 242, 4, 4, WHITE); },
  (g, w, h, r) => { linen(g, w, h, r, WHITE, NAVY, RED); g.fillStyle = '#17171b'; g.beginPath(); g.ellipse(w / 2, 92, 34, 44, 0, 0, 7); g.fill(); g.fillRect(w / 2 - 34, 92, 68, 22); oval(g, w / 2, 128, 22, 22, '#e6b48c'); g.strokeStyle = GILT; g.lineWidth = 4; curve(g, w / 2 - 22, 118, w / 2, 160, w / 2 + 22, 118); g.fillStyle = RED; g.beginPath(); g.moveTo(w / 2 - 34, 150); g.lineTo(w / 2 + 34, 150); g.lineTo(w / 2 + 48, 252); g.lineTo(w / 2 - 48, 252); g.fill(); g.fillStyle = WHITE; g.fillRect(w / 2 - 44, 208, 88, 11); for (const y of [168, 186, 232]) oval(g, w / 2, y, 5, 5, GILT); g.fillStyle = '#17171b'; for (const x of [-12, 12]) oval(g, w / 2 + x * 0.7, 122, 2.6, 3, '#17171b'); },
  (g, w, h, r) => { linen(g, w, h, r, '#dfe8ee', NAVY, RED); g.fillStyle = RED; g.fillRect(w / 2 - 44, 74, 88, 176); g.fillRect(w / 2 - 50, 64, 100, 14); g.beginPath(); g.ellipse(w / 2, 65, 44, 13, 0, Math.PI, 0); g.fill(); g.fillRect(w / 2 - 50, 242, 100, 12); g.fillStyle = '#eef4f6'; for (let y = 0; y < 6; y++) for (let x = 0; x < 3; x++) g.fillRect(w / 2 - 33 + x * 23, 98 + y * 23, 19, 18); crown(g, w / 2, 91, 7, GILT); },
  (g, w, h, r) => { linen(g, w, h, r, '#f4ead0', RED, GILT); const [x, y] = [w / 2 - 6, 176]; g.fillStyle = '#6a7686'; g.beginPath(); g.moveTo(x - 46, y); g.lineTo(x - 98, y + 32); g.lineTo(x - 36, y + 30); g.fill(); oval(g, x, y, 60, 42, '#8a96a4', -0.2); oval(g, x + 48, y - 46, 23, 23, '#5f8a86'); oval(g, x - 12, y + 4, 40, 22, '#6a7686', -0.25); oval(g, x + 55, y - 50, 4, 4, '#1a1a1a'); g.fillStyle = '#d8a03a'; g.beginPath(); g.moveTo(x + 68, y - 50); g.lineTo(x + 92, y - 42); g.lineTo(x + 68, y - 36); g.fill(); g.strokeStyle = '#c0483a'; g.lineWidth = 6; line(g, [x - 8, y + 38], [x - 8, y + 66]); line(g, [x + 16, y + 38], [x + 16, y + 66]); crown(g, x + 46, y - 68, 17, GILT); },
  (g, w, h, r) => { linen(g, w, h, r, NAVY, WHITE, RED); for (let i = 0; i < 9; i++) { const [x, y] = [50 + (i % 3) * 78, 88 + Math.floor(i / 3) * 62]; g.fillStyle = [WHITE, RED, GILT][(i + Math.floor(i / 3)) % 3]!; g.beginPath(); g.arc(x, y, 27, Math.PI, 0); g.fill(); g.fillStyle = NAVY; for (const q of [-18, 0, 18]) oval(g, x + q, y + 1, 9, 6, NAVY); g.strokeStyle = WHITE; g.lineWidth = 3; line(g, [x, y - 4], [x, y + 20]); curve(g, x, y + 20, x + 6, y + 29, x + 11, y + 19); } },
  (g, w, h, r) => { linen(g, w, h, r, RED, WHITE, GILT); for (let i = 0; i < 20; i++) crown(g, 34 + (i % 4) * 62 + (Math.floor(i / 4) % 2) * 6, 82 + Math.floor(i / 4) * 40, 15, i % 2 ? '#f4d98c' : WHITE); },
];

const poly = (g: G, c: string, ...p: readonly (readonly [number, number])[]): void => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
const handset = (g: G, x: number, y: number, s: number, c: string, glass: string, t = 0): void => {
  g.save();
  g.translate(x, y);
  g.rotate(t);
  g.fillStyle = c;
  g.beginPath();
  g.roundRect(-s * 0.5, -s, s, s * 2, s * 0.14);
  g.fill();
  g.fillStyle = glass;
  g.fillRect(-s * 0.4, -s * 0.78, s * 0.8, s * 1.5);
  g.restore();
};
const disc = (g: G, x: number, y: number, s: number, label: string): void => {
  oval(g, x, y, s, s, '#141216');
  g.strokeStyle = 'rgba(255,255,255,0.13)';
  g.lineWidth = 1;
  for (let q = 0.45; q < 0.96; q += 0.08) { g.beginPath(); g.arc(x, y, s * q, 0, 7); g.stroke(); }
  oval(g, x, y, s * 0.34, s * 0.34, label);
  oval(g, x, y, s * 0.05, s * 0.05, '#141216');
};
const pigeon = (g: G, x: number, y: number, s: number, a: string, b: string): void => {
  poly(g, a, [x - s * 0.7, y], [x - s * 1.6, y + s * 0.5], [x - s * 0.5, y + s * 0.55]);
  oval(g, x, y, s, s * 0.68, a, -0.2);
  oval(g, x + s * 0.8, y - s * 0.75, s * 0.38, s * 0.38, a);
  oval(g, x - s * 0.2, y + s * 0.08, s * 0.66, s * 0.34, b, -0.25);
  oval(g, x + s * 0.9, y - s * 0.82, s * 0.07, s * 0.07, b);
  poly(g, b, [x + s * 1.12, y - s * 0.82], [x + s * 1.5, y - s * 0.68], [x + s * 1.12, y - s * 0.58]);
};
/** Rays about a point, every other one. */
const rays = (g: G, x: number, y: number, n: number, c: string): void => { for (let i = 0; i < n; i++) { const [a, b] = [(i / n) * Math.PI * 2, ((i + 0.5) / n) * Math.PI * 2]; poly(g, c, [x, y], [x + Math.cos(a) * 600, y + Math.sin(a) * 600], [x + Math.cos(b) * 600, y + Math.sin(b) * 600]); } };
const billed = (g: G, i: number, w: number, y: number, c: string): void => {
  g.textAlign = 'center';
  GIGS_BILLED[i]!.forEach((s, n) => type(g, s, w / 2, y + n * 21 + (n ? 5 : 0), Math.min(224, 2 * (246 - w / 2)), n ? 17 : 29, c, n ? '' : 'bold'));
};
/** Who has played in a bar: a disc, a glass, the moon over roofs, a microphone, a pigeon, a telephone. */
const GIGS: readonly ((g: G, w: number, h: number, r: Rng) => void)[] = [
  (g, w, h) => { ground(g, w, h, '#e8503a'); rays(g, w / 2, 140, 14, '#f0a03a'); disc(g, w / 2, 140, 88, '#f4e6c4'); billed(g, 0, w, 268, '#fff2d8'); },
  (g, w, h) => { ground(g, w, h, '#12304a'); oval(g, 178, 90, 62, 62, '#e85a8a'); poly(g, '#7ad8d0', [50, 78], [206, 78], [128, 166]); poly(g, '#f6e27a', [76, 104], [180, 104], [128, 166]); g.fillStyle = '#7ad8d0'; g.fillRect(124, 160, 8, 66); g.fillRect(88, 224, 80, 8); oval(g, 146, 118, 11, 11, '#5a9a3a'); billed(g, 1, w, 268, '#f6e6d0'); },
  (g, w, h, r) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#2a1a5a'); s.addColorStop(0.7, '#d84a7a'); s.addColorStop(1, '#f0a04a'); g.fillStyle = s; g.fillRect(0, 0, w, h); oval(g, 128, 112, 58, 58, '#fbeec8'); g.fillStyle = '#160e2a'; for (let x = 0, i = 0; x < w; i++) { const [bw, bh] = [22 + r.next() * 26, 70 + r.next() * 80]; g.fillRect(x, h - 90 - bh, bw + 1, bh + 90); if (i % 2) g.fillRect(x + bw * 0.6, h - 104 - bh, 7, 20); x += bw; } billed(g, 2, w, 276, '#f6d8a0'); },
  (g, w, h) => { ground(g, w, h, '#f2e2c0'); g.fillStyle = '#c9302a'; g.fillRect(0, 0, 58, h); g.save(); g.translate(150, 122); g.rotate(0.45); g.fillStyle = '#1a1a1e'; g.fillRect(-9, 30, 18, 100); oval(g, 0, -10, 40, 52, '#1a1a1e'); g.strokeStyle = '#f2e2c0'; g.lineWidth = 3; for (const y of [-34, -20, -6, 8]) line(g, [-36, y], [36, y]); g.restore(); billed(g, 3, w + 40, 278, '#1a1a1e'); },
  (g, w, h) => { ground(g, w, h, '#2f8a7a'); oval(g, 128, 136, 100, 100, '#f6d86a'); pigeon(g, 112, 158, 50, '#1c2a3a', '#e8503a'); g.strokeStyle = '#e8503a'; g.lineWidth = 7; curve(g, 134, 116, 152, 82, 172, 118); oval(g, 134, 122, 8, 13, '#e8503a'); billed(g, 4, w, 274, '#fdf2d8'); },
  (g, w, h) => { ground(g, w, h, '#191420'); for (const [i, c] of ['#d84a7a', '#4a8ad8', '#e0a040', '#6ad0a0'].entries()) handset(g, 62 + i * 44, 156 - i * 14, 46, c, '#191420', -0.5 + i * 0.32); billed(g, 5, w, 266, '#f4e8ff'); },
];

const DYES: readonly (readonly [string, string, string])[] = [['#e9503a', '#f4e2b8', '#23405a'], ['#1d3a5f', '#f0b43c', '#e8e0cc'], ['#f2ead6', '#1b1b1f', '#d8342c'], ['#2f7a62', '#f6d8a8', '#17302a'], ['#6a3a8a', '#f28ab0', '#f6e6c0'], ['#18181c', '#e8c24a', '#c9d4d8']];
/** What a band has put on the front of it: twelve ways, each in two sets of colours; one line of writing. */
const sleeve = (i: number) => (g: G, w: number, h: number): void => {
  const [a, b, c] = DYES[(i * 5 + (i >= 12 ? 3 : 0)) % DYES.length]!;
  const m = w / 2;
  ground(g, w, h, a);
  const ways: readonly (() => void)[] = [
    () => { for (let q = 6; q > 0; q--) oval(g, m, m, q * 9, q * 9, q % 2 ? b : c); },
    () => { rays(g, m, h * 0.72, 12, b); oval(g, m, h * 0.72, 26, 26, c); },
    () => { handset(g, m, m, 38, c, b); oval(g, m, m - 6, 12, 12, a); poly(g, a, [m - 15, m + 27], [m, m + 6], [m + 15, m + 27]); },
    () => pigeon(g, m - 6, m + 8, 32, b, c),
    () => { for (let q = 0; q < 5; q++) { g.fillStyle = q % 2 ? c : b; g.fillRect(18 + q * 19, 24 + ((q * 37) % 40), 13, 84 - ((q * 37) % 40)); } },
    () => crown(g, m, m + 22, 36, b),
    () => { oval(g, m, 50, 28, 28, b); g.strokeStyle = c; g.lineWidth = 4; for (let y = 74; y < 118; y += 9) { const l = 50 - (y - 74) * 0.5; line(g, [m - l, y], [m + l, y]); } },
    () => { for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) if ((x + y) % 2) { g.fillStyle = (x * y) % 3 ? b : c; g.fillRect(x * 21.4, y * 21.4, 21.4, 21.4); } },
    () => disc(g, m + 16, m + 6, 46, b),
    () => { poly(g, b, [0, h], [m - 14, 38], [m + 26, h]); poly(g, c, [m - 18, h], [m + 24, 56], [w, h]); oval(g, 98, 32, 12, 12, c); },
    () => { oval(g, m, m + 4, 48, 28, c); oval(g, m, m + 4, 21, 24, b); oval(g, m, m + 4, 10, 12, a); g.strokeStyle = b; g.lineWidth = 4; for (let q = -2; q <= 2; q++) line(g, [m + q * 18, m - 28 + Math.abs(q) * 5], [m + q * 23, m - 42 + Math.abs(q) * 6]); },
    () => { g.strokeStyle = b; g.lineWidth = 6; g.lineCap = 'round'; for (let q = 0; q < 7; q++) curve(g, 14, 34 + q * 12, m, 34 + q * 12 + (q % 2 ? 26 : -26), w - 14, 34 + q * 12); },
  ];
  ways[i % 12]!();
  g.textAlign = 'left';
  if ([0, 1, 7].includes(i % 12)) { g.fillStyle = a; g.fillRect(0, 0, w, 25); }
  type(g, RECORDS[i]!, 11, 19, w - 22, 14, c);
};

const [INK, ROSE, LEAF, SEA, SUN] = ['#1c1a20', '#c4303a', '#3a7a48', '#2f6a92', '#dca032'];
/** About (0, 0), 25 px each way: outlined in black and filled, as they are on such a wall. */
const inked = (g: G, c: string, path: () => void): void => { g.beginPath(); path(); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); };
const FLASH: readonly Sketch[] = [
  // A rose.
  (g) => { for (const s of [-1, 1]) inked(g, LEAF, () => { g.moveTo(s * 8, 12); g.quadraticCurveTo(s * 28, 6, s * 25, 24); g.quadraticCurveTo(s * 10, 26, s * 8, 12); }); inked(g, ROSE, () => g.arc(0, -3, 17, 0, 7)); for (const [q, t] of [[12, 0.3], [8, 2.2], [4, 4.2]] as const) { g.beginPath(); g.arc(0, -3, q, t, t + 4.4); g.stroke(); } },
  // A heart with a ribbon over it.
  (g) => { inked(g, ROSE, () => { g.moveTo(0, 23); g.bezierCurveTo(-38, -4, -18, -32, 0, -12); g.bezierCurveTo(18, -32, 38, -4, 0, 23); }); inked(g, '#f4e8c8', () => { g.moveTo(-27, -4); g.lineTo(25, -10); g.lineTo(27, 3); g.lineTo(-25, 9); }); g.lineWidth = 1.4; line(g, [-18, 3], [-6, 1], [-3, 2], [8, -1], [18, -3]); },
  // A dagger.
  (g) => { inked(g, '#cfd8dc', () => { g.moveTo(-5, -8); g.lineTo(5, -8); g.lineTo(0, 27); }); inked(g, SUN, () => g.rect(-14, -13, 28, 5)); inked(g, SEA, () => g.rect(-3.5, -26, 7, 13)); },
  // An anchor.
  (g) => { g.strokeStyle = INK; g.lineWidth = 6; line(g, [0, -14], [0, 22]); line(g, [-12, -8], [12, -8]); curve(g, -20, 6, -18, 24, 0, 23); curve(g, 0, 23, 18, 24, 20, 6); g.lineWidth = 3.5; g.beginPath(); g.arc(0, -20, 5, 0, 7); g.stroke(); },
  // A swallow.
  (g) => { inked(g, SEA, () => { g.moveTo(22, -14); g.quadraticCurveTo(8, -20, 0, -6); g.quadraticCurveTo(-12, -28, -26, -24); g.quadraticCurveTo(-16, -10, -10, 2); g.lineTo(-24, 24); g.lineTo(-8, 14); g.lineTo(-6, 26); g.quadraticCurveTo(12, 14, 14, -4); }); inked(g, ROSE, () => g.ellipse(12, -5, 5, 7, 0.5, 0, 7)); },
  // A skull.
  (g) => { inked(g, '#f4ecd6', () => { g.moveTo(-10, 22); g.lineTo(-10, 12); g.bezierCurveTo(-30, 2, -20, -26, 0, -25); g.bezierCurveTo(20, -26, 30, 2, 10, 12); g.lineTo(10, 22); }); for (const s of [-1, 1]) oval(g, s * 8, -3, 5, 6, INK); poly(g, INK, [0, 4], [-3, 10], [3, 10]); g.lineWidth = 1.5; for (const x of [-4, 0, 4]) line(g, [x, 14], [x, 21]); },
  // A telephone with wings.
  (g) => { for (const s of [-1, 1]) inked(g, '#f0ead8', () => { g.moveTo(s * 8, -6); g.quadraticCurveTo(s * 20, -26, s * 29, -16); g.quadraticCurveTo(s * 28, 2, s * 8, 10); }); handset(g, 0, 0, 20, INK, SUN); },
  // A crown.
  (g) => { crown(g, 0, 12, 21, INK); crown(g, 0, 11, 17, SUN); },
  // The moon, asleep.
  (g) => { inked(g, SUN, () => { g.arc(0, 0, 24, 0.7, 5.6); g.quadraticCurveTo(-6, -2, 18, 15); }); g.lineWidth = 1.6; curve(g, -16, -2, -12, 3, -8, -2); curve(g, -14, 11, -9, 14, -5, 10); },
  // A star of the sort sailors have.
  (g) => { for (let i = 0; i < 10; i++) { const at = (n: number, q: number): [number, number] => [Math.sin((n * Math.PI) / 5) * q, -Math.cos((n * Math.PI) / 5) * q]; poly(g, i % 2 ? INK : ROSE, [0, 0], at(i, i % 2 ? 10 : 26), at(i + 1, i % 2 ? 26 : 10)); } },
  // A kettle, for those who mean it.
  (g) => { inked(g, SEA, () => { g.moveTo(-18, 20); g.quadraticCurveTo(-20, -12, 0, -12); g.quadraticCurveTo(20, -12, 18, 20); }); inked(g, SEA, () => { g.moveTo(16, 4); g.lineTo(29, -10); g.lineTo(24, -13); g.lineTo(14, -4); }); g.lineWidth = 3.5; curve(g, -13, -10, 0, -34, 13, -10); oval(g, 0, -14, 3, 3, INK); },
  // A snake.
  (g) => { for (const [c, w] of [[INK, 10], [LEAF, 6]] as const) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-18, 24); g.bezierCurveTo(30, 24, 22, 2, 0, 0); g.bezierCurveTo(-28, -4, -16, -26, 12, -20); g.stroke(); } oval(g, 15, -20, 7, 5, LEAF); oval(g, 17, -22, 1.6, 1.6, INK); g.strokeStyle = ROSE; g.lineWidth = 1.6; line(g, [22, -19], [28, -17]); },
  // Step 498. The pigeon, with intent.
  (g) => { pigeon(g, -3, 4, 14, INK, '#8a94a4'); g.strokeStyle = INK; g.lineWidth = 2; line(g, [-6, 13], [-8, 24]); line(g, [2, 13], [2, 24]); },
  // A butterfly.
  (g) => { for (const s of [-1, 1]) { inked(g, SUN, () => { g.moveTo(s * 2, -4); g.bezierCurveTo(s * 10, -30, s * 34, -24, s * 26, -4); g.quadraticCurveTo(s * 20, 4, s * 2, 2); }); inked(g, ROSE, () => { g.moveTo(s * 2, 2); g.bezierCurveTo(s * 26, 0, s * 24, 24, s * 12, 22); g.quadraticCurveTo(s * 4, 18, s * 2, 6); }); oval(g, s * 17, -13, 4, 4, INK); } oval(g, 0, 2, 2.6, 15, INK); g.lineWidth = 1.5; curve(g, 0, -12, -2, -22, -8, -25); curve(g, 0, -12, 2, -22, 8, -25); },
  // Two cherries.
  (g) => { g.strokeStyle = INK; g.lineWidth = 2.5; curve(g, -11, 6, -8, -14, 5, -24); curve(g, 12, 9, 12, -10, 5, -24); inked(g, LEAF, () => { g.moveTo(5, -24); g.quadraticCurveTo(18, -32, 27, -18); g.quadraticCurveTo(14, -12, 5, -24); }); for (const [x, y] of [[-11, 13], [12, 16]] as const) { inked(g, ROSE, () => g.arc(x, y, 9.5, 0, 7)); oval(g, x - 3, y - 3, 2.4, 2, '#f6d8d0'); } },
  // An eye that has seen it.
  (g) => { g.strokeStyle = INK; g.lineWidth = 2.5; for (let q = -3; q <= 3; q++) line(g, [q * 7, -15 + Math.abs(q) * 2], [q * 10, -26 + Math.abs(q) * 3]); inked(g, '#f6f0e0', () => { g.moveTo(-27, 2); g.quadraticCurveTo(0, -26, 27, 2); g.quadraticCurveTo(0, 24, -27, 2); }); inked(g, SEA, () => g.arc(0, 1, 10, 0, 7)); oval(g, 0, 1, 4.5, 4.5, INK); oval(g, 3, -3, 2, 2, '#ffffff'); inked(g, SEA, () => { g.moveTo(-14, 15); g.quadraticCurveTo(-22, 27, -14, 28); g.quadraticCurveTo(-7, 27, -14, 15); }); },
  // Two dice.
  (g) => { for (const [x, y, t, n] of [[-10, 7, -0.3, 6], [12, -9, 0.4, 1]] as const) { g.save(); g.translate(x, y); g.rotate(t); inked(g, n > 1 ? '#f6f0e0' : ROSE, () => g.roundRect(-13, -13, 26, 26, 4)); for (let q = 0; q < n; q++) oval(g, n > 1 ? (q % 2 ? 6 : -6) : 0, n > 1 ? -8 + Math.floor(q / 2) * 8 : 0, n > 1 ? 2.4 : 4, n > 1 ? 2.4 : 4, n > 1 ? INK : '#f6f0e0'); g.restore(); } },
  // A ship, for people who have been to an office.
  (g) => { g.strokeStyle = INK; g.lineWidth = 2.5; line(g, [0, -28], [0, 12]); inked(g, '#f6f0e0', () => { g.moveTo(3, -26); g.quadraticCurveTo(26, -10, 22, 7); g.lineTo(3, 7); }); inked(g, ROSE, () => { g.moveTo(-3, -22); g.quadraticCurveTo(-20, -8, -20, 7); g.lineTo(-3, 7); }); inked(g, SUN, () => { g.moveTo(-26, 11); g.lineTo(27, 11); g.lineTo(18, 22); g.lineTo(-17, 22); }); g.strokeStyle = SEA; g.lineWidth = 3; curve(g, -28, 26, -14, 20, 0, 26); curve(g, 0, 26, 14, 32, 28, 26); },
  // A candle at both ends.
  (g) => { g.save(); g.rotate(0.5); inked(g, '#f6f0e0', () => g.rect(-6, -13, 12, 26)); for (const s of [-1, 1]) { inked(g, ROSE, () => { g.moveTo(0, s * 28); g.quadraticCurveTo(-10, s * 20, 0, s * 14); g.quadraticCurveTo(10, s * 20, 0, s * 28); }); oval(g, 0, s * 18, 2.4, 3.4, SUN); } g.restore(); },
  // A cup of tea.
  (g) => { g.strokeStyle = INK; g.lineWidth = 7; curve(g, 14, -4, 31, -4, 13, 11); g.strokeStyle = ROSE; g.lineWidth = 3; curve(g, 14, -4, 30, -4, 13, 11); inked(g, ROSE, () => { g.moveTo(-19, -9); g.lineTo(17, -9); g.quadraticCurveTo(16, 17, 6, 18); g.lineTo(-8, 18); g.quadraticCurveTo(-18, 17, -19, -9); }); inked(g, '#f6f0e0', () => g.ellipse(-1, 21, 23, 4, 0, 0, 7)); g.strokeStyle = INK; g.lineWidth = 2; for (const x of [-9, 0, 9]) curve(g, x, -14, x + 7, -20, x, -27); },
  // Toadstools.
  (g) => { for (const [x, y, s] of [[-7, 2, 1.15], [15, 11, 0.7]] as const) { g.save(); g.translate(x, y); g.scale(s, s); inked(g, '#f6f0e0', () => { g.moveTo(-5, -3); g.lineTo(5, -3); g.lineTo(8, 19); g.lineTo(-8, 19); }); inked(g, ROSE, () => { g.moveTo(-20, -2); g.bezierCurveTo(-17, -29, 17, -29, 20, -2); }); for (const [a, b] of [[-9, -10], [1, -17], [9, -8]] as const) oval(g, a, b, 3, 2.6, '#f6f0e0'); g.restore(); } },
  // A telephone, broken, and still loved.
  (g) => { g.save(); g.rotate(-0.25); handset(g, 0, 0, 25, INK, '#cfe0ea'); g.strokeStyle = INK; g.lineWidth = 1.4; for (const [x, y] of [[-10, -14], [9, -18], [10, 4], [-3, 17], [-10, 6]] as const) line(g, [1, -5], [x, y]); g.restore(); inked(g, ROSE, () => { g.moveTo(14, 27); g.bezierCurveTo(-6, 13, 5, -1, 14, 9); g.bezierCurveTo(23, -1, 34, 13, 14, 27); }); },
  // A horseshoe, the right way up.
  (g) => { for (const [c, w] of [[INK, 13], ['#a8b4bc', 8]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-15, -22); g.bezierCurveTo(-27, 32, 27, 32, 15, -22); g.stroke(); } for (const s of [-1, 1]) for (const [x, y] of [[16, -14], [17.5, -2], [13, 10]] as const) oval(g, s * x, y, 1.6, 1.6, INK); },
  // Lightning out of a cloud.
  (g) => { inked(g, SUN, () => { g.moveTo(4, -4); g.lineTo(-10, 13); g.lineTo(-1, 12); g.lineTo(-7, 29); g.lineTo(12, 7); g.lineTo(3, 8); g.lineTo(12, -4); }); inked(g, SEA, () => { g.moveTo(-20, 1); g.bezierCurveTo(-34, -8, -20, -22, -11, -16); g.bezierCurveTo(-6, -32, 14, -30, 14, -17); g.bezierCurveTo(30, -20, 30, 1, 18, 1); }); },
];
export const FLASH_KINDS = FLASH.length;
/** How a sheet is laid out, and what of: `big`, one with four small ones round it; `line`, six in black alone; `small`, nine; `six`. */
export function flashPlan(i: number): { way: 'six' | 'big' | 'line' | 'small'; of: number[] } {
  const way = (['six', 'big', 'line', 'small'] as const)[i % 4]!;
  const n = { six: 6, big: 5, line: 6, small: 9 }[way];
  // (By sevens, which shares nothing with twenty-four, so that a sheet has none twice.)
  return { way, of: Array.from({ length: n }, (_, q) => (i * 5 + q * 7) % FLASH.length) };
}
/** A sheet of them on old paper. */
const flashSheet = (i: number) => (g: G, w: number, h: number, r: Rng): void => {
  const { way, of } = flashPlan(i);
  ground(g, w, h, { six: ['#efe6d0', '#f3ecda', '#e8dcc0'][i % 3]!, big: ['#e4d2a8', '#d8c8a4', '#ecdcc0'][i % 3]!, line: '#f6f3ea', small: ['#ddd0b0', '#cfdcd4', '#ecd8cc'][i % 3]! }[way]);
  of.forEach((kind, q) => {
    const [x, y, s] =
      way === 'big' ? (q ? [24 + ((q - 1) % 2) * 80, 27 + (q > 2 ? 116 : 0), 0.62] : [w / 2, h / 2, 1.75]) : way === 'small' ? [24 + (q % 3) * 40, 30 + Math.floor(q / 3) * 55, 0.62] : [34 + (q % 2) * 60, 32 + Math.floor(q / 2) * 53, 0.9];
    g.save();
    g.translate(x!, y!);
    g.rotate((r.next() - 0.5) * (way === 'big' && !q ? 0.1 : 0.3));
    g.scale(s!, s!);
    g.lineCap = g.lineJoin = 'round';
    FLASH[kind]!(g);
    g.restore();
  });
  if (way !== 'line') return;
  // Black ink alone: the colour is taken out of it, and the paper's put back.
  g.save();
  g.globalCompositeOperation = 'saturation';
  g.fillStyle = '#808080';
  g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = '#f4ead2';
  g.fillRect(0, 0, w, h);
  g.restore();
};

/** The front of a book: its title, a picture, and whose it is. */
const cover = (i: number) => (g: G, w: number, h: number): void => {
  const [a, b, c] = ([['#1f3a5a', '#f2d9a0', '#d8503a'], ['#d8482e', '#fbeed2', '#1c1c22'], ['#f0e8d6', '#2a4a3c', '#c8902c'], ['#2c5a44', '#f0d070', '#f4ecd8'], ['#e2b03a', '#1e1c22', '#b8362a'], ['#141420', '#d8dce4', '#c43a3a']] as const)[(i * 5) % 6]!;
  const m = w / 2;
  ground(g, w, h, a);
  const y = 118;
  const pictures: readonly (() => void)[] = [
    () => { oval(g, m, y, 36, 36, b); poly(g, c, [m - 50, y + 46], [m - 12, y - 14], [m + 22, y + 46]); poly(g, a, [m - 4, y + 46], [m + 26, y + 4], [m + 52, y + 46]); },
    () => { handset(g, m, y, 40, b, c, 0.2); },
    () => { g.fillStyle = b; g.fillRect(m - 26, y - 40, 52, 84); g.fillStyle = a; g.fillRect(m - 19, y - 33, 38, 70); poly(g, c, [m - 19, y + 37], [m + 8, y - 20], [m + 8, y + 37]); },
    () => pigeon(g, m - 6, y + 6, 32, b, c),
    () => { for (let q = 0; q < 6; q++) { g.fillStyle = q % 2 ? c : b; const bh = 30 + ((q * 29) % 46); g.fillRect(14 + q * 17, y + 46 - bh, 15, bh); } oval(g, 98, y - 34, 11, 11, b); },
    () => { g.strokeStyle = b; g.lineWidth = 7; curve(g, m - 40, y + 40, m + 60, y + 14, m - 10, y - 4); curve(g, m - 10, y - 4, m - 50, y - 26, m + 30, y - 42); oval(g, m + 30, y - 42, 8, 8, c); },
    () => { crown(g, m, y + 24, 32, b); },
    () => { oval(g, m, y - 14, 20, 24, b); poly(g, b, [m - 44, y + 46], [m - 20, y + 14], [m + 20, y + 14], [m + 44, y + 46]); poly(g, c, [m - 28, y - 22], [m + 28, y - 22], [m + 15, y - 44], [m - 15, y - 44]); },
    () => { oval(g, m, y + 4, 44, 26, b); oval(g, m, y + 4, 18, 22, c); oval(g, m, y + 4, 8, 10, a); },
    () => { g.save(); g.translate(m, y + 6); g.scale(1.5, 1.5); FLASH[0]!(g); g.restore(); },
    () => { g.save(); g.translate(m, y + 6); g.scale(1.5, 1.5); FLASH[2]!(g); g.restore(); },
    () => { for (let q = 0; q < 4; q++) { g.strokeStyle = q % 2 ? c : b; g.lineWidth = 5; curve(g, 10, y - 20 + q * 18, m, y - 44 + q * 18, m, y - 20 + q * 18); curve(g, m, y - 20 + q * 18, m, y + 4 + q * 18, w - 10, y - 20 + q * 18); } },
  ];
  pictures[i % 12]!();
  g.textAlign = 'left';
  const [one, two, of] = BOOKS[i]!;
  type(g, one, 14, 30, w - 24, 22, b);
  type(g, two, 14, 53, w - 24, 22, b);
  type(g, of, 14, h - 10, w - 24, 13, b, 'italic');
  // Where the spine bends.
  g.fillStyle = 'rgba(0,0,0,0.2)';
  g.fillRect(6, 0, 3, h);
};

const [SEPIA, UMBER] = ['#d9c08e', '#4a3018'];
/** Brown with age and smoke, darker to its corners, in a cream mount. */
const aged = (caption: string, draw: (g: G, w: number, h: number, r: Rng) => void) => (g: G, w: number, h: number, r: Rng): void => {
  ground(g, w, h, '#cbb68c');
  g.save();
  g.translate(18, 20);
  g.beginPath();
  g.rect(0, 0, w - 36, h - 44);
  g.clip();
  ground(g, w, h, SEPIA);
  g.lineCap = g.lineJoin = 'round';
  draw(g, w - 36, h - 44, r);
  const dark = g.createRadialGradient((w - 36) / 2, (h - 44) / 2, 40, (w - 36) / 2, (h - 44) / 2, 140);
  dark.addColorStop(0, 'rgba(60,34,10,0)');
  dark.addColorStop(1, 'rgba(60,34,10,0.6)');
  g.fillStyle = dark;
  g.fillRect(0, 0, w, h);
  g.restore();
  g.textAlign = 'center';
  type(g, caption, w / 2, h - 8, w - 40, 14, UMBER, 'italic');
};
/** A ship, the street in the rain, a barrel, whoever had the first telephone, the pigeon that was here before the pub. */
const OLD: readonly ((g: G, w: number, h: number, r: Rng) => void)[] = [
  aged(OLD_CAPTIONS[0]!, (g, w, h) => { g.fillStyle = '#a88a58'; g.fillRect(0, h * 0.72, w, h); poly(g, UMBER, [22, 134], [136, 134], [118, 162], [40, 162]); g.strokeStyle = UMBER; g.lineWidth = 4; for (const x of [52, 82, 112]) line(g, [x, 134], [x, 30]); g.fillStyle = '#efe0b8'; for (const x of [52, 82, 112]) for (const [y, s] of [[96, 17], [64, 14], [38, 10]] as const) poly(g, '#efe0b8', [x - s, y], [x + s, y], [x + s * 1.2, y + 24], [x - s * 1.2, y + 24]); g.strokeStyle = '#efe0b8'; g.lineWidth = 2; for (let i = 0; i < 6; i++) curve(g, i * 28 - 6, 172, i * 28 + 8, 164, i * 28 + 22, 172); }),
  aged(OLD_CAPTIONS[1]!, (g, w, h, r) => { for (const s of [0, 1]) for (let i = 0; i < 4; i++) { const t = i / 4; const [x0, x1] = [t * w * 0.4, (t + 0.25) * w * 0.4]; const at = (x: number): number => (s ? w - x : x); poly(g, ['#6a4a28', '#7c5a32'][i % 2]!, [at(x0), 20 + t * 60], [at(x1), 20 + (t + 0.25) * 60], [at(x1), h - 20 - (t + 0.25) * 50], [at(x0), h - 20 - t * 50]); g.fillStyle = '#e8c878'; for (let q = 0; q < 3; q++) g.fillRect(Math.min(at(x0 + 4), at(x1 - 4)), 50 + t * 50 + q * 28, 7, 12 - i * 2); } g.strokeStyle = UMBER; g.lineWidth = 3; for (const x of [58, 88, 100]) { oval(g, x, 130, 4, 5, UMBER); poly(g, UMBER, [x - 5, 136], [x + 5, 136], [x + 7, 166], [x - 7, 166]); curve(g, x - 14, 124, x, 104, x + 14, 124); } g.strokeStyle = 'rgba(74,48,24,0.35)'; g.lineWidth = 1; for (let i = 0; i < 60; i++) { const [x, y] = [r.next() * w, r.next() * h]; line(g, [x, y], [x - 4, y + 14]); } }),
  aged(OLD_CAPTIONS[2]!, (g) => { oval(g, 78, 104, 54, 66, '#7a5228'); g.fillStyle = '#7a5228'; g.strokeStyle = UMBER; g.lineWidth = 3; for (const x of [-34, -12, 12, 34]) curve(g, 78 + x, 48 + Math.abs(x) * 0.4, 78 + x * 1.35, 104, 78 + x, 160 - Math.abs(x) * 0.4); g.lineWidth = 8; for (const y of [68, 140]) curve(g, 34, y, 78, y + 14, 122, y); oval(g, 78, 108, 8, 8, UMBER); }),
  aged(OLD_CAPTIONS[3]!, (g) => { poly(g, UMBER, [14, 180], [36, 132], [66, 120], [92, 120], [122, 132], [144, 180]); oval(g, 78, 82, 28, 36, '#b98c58'); poly(g, '#efe0b8', [66, 116], [92, 116], [78, 146]); poly(g, UMBER, [46, 50], [110, 50], [110, 57], [46, 57]); g.fillStyle = UMBER; g.fillRect(56, 14, 44, 38); for (const x of [68, 88]) oval(g, x, 80, 3, 3, UMBER); g.strokeStyle = UMBER; g.lineWidth = 6; curve(g, 62, 100, 70, 92, 78, 98); curve(g, 78, 98, 86, 92, 94, 100); handset(g, 118, 92, 20, '#efe0b8', UMBER, 0.15); }),
  aged(OLD_CAPTIONS[4]!, (g, w) => { rays(g, w / 2, 96, 16, 'rgba(255,240,200,0.35)'); pigeon(g, 72, 112, 42, UMBER, '#a07c48'); g.strokeStyle = UMBER; g.lineWidth = 5; line(g, [66, 138], [66, 162]); line(g, [82, 138], [82, 162]); line(g, [30, 163], [126, 163]); crown(g, 105, 66, 13, '#8a6428'); }),
];
/** What there is today: a drawing, and six lines in chalk with what they cost. */
const today = (i: number) => (g: G, w: number, h: number, r: Rng): void => {
  ground(g, w, h, '#1e2624');
  for (let q = 0; q < 14; q++) { g.strokeStyle = `rgba(255,255,255,${0.012 + r.next() * 0.03})`; g.lineWidth = 14 + r.next() * 20; const y = r.next() * h; curve(g, r.next() * w, y, w / 2, y + 24, r.next() * w, y); }
  g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = '#efe9da';
  g.lineWidth = 4;
  g.save();
  g.translate(w / 2, 52);
  g.scale(0.62, 0.62);
  ([
    () => { line(g, [-34, -50], [34, -50], [28, 50], [-28, 50], [-34, -50]); line(g, [-32, -30], [32, -30]); curve(g, -32, -44, -16, -62, 0, -48); curve(g, 0, -48, 18, -62, 32, -44); },
    () => { g.beginPath(); g.ellipse(0, 20, 78, 22, 0, 0, 7); g.stroke(); curve(g, -48, 16, -40, -40, 0, -40); curve(g, 0, -40, 40, -40, 48, 16); for (const x of [-20, 0, 20]) line(g, [x - 6, -18], [x + 6, -4]); g.save(); g.translate(0, -8); g.restore(); },
    () => { curve(g, -70, 0, -10, -46, 40, 0); curve(g, 40, 0, -10, 46, -70, 0); line(g, [40, 0], [72, -26], [72, 26], [40, 0]); g.beginPath(); g.arc(-42, -6, 4, 0, 7); g.stroke(); for (const x of [-20, 0, 18]) curve(g, x, -16, x + 10, 0, x, 16); },
  ] as const)[i]!();
  g.restore();
  BOARDS.chalk[i]!.forEach(([what, cost], q) => {
    const y = 121 + q * 28;
    g.fillStyle = q ? '#efe9da' : '#f0ca6a';
    g.textAlign = 'left';
    g.font = `19px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    g.fillText(what, 16, y, w - 84);
    g.textAlign = 'right';
    g.font = `bold 20px 'Gill Sans', 'Gill Sans MT', sans-serif`;
    g.fillText(cost, w - 14, y);
  });
};

/** What a looking glass has in it: a dim warm room, its lamps, the shop's own window with the street beyond, somebody's head; all of it soft. */
const lookingGlass = (g: G, w: number, h: number, r: Rng): void => {
  const long = h > w;
  const top = long ? h * 0.3 : h * 0.26;
  const foot = long ? h * 0.66 : h * 0.84;
  g.filter = 'blur(3px)';
  const wall = g.createLinearGradient(0, 0, 0, h);
  wall.addColorStop(0, '#5a4836');
  wall.addColorStop(0.3, '#7a6248');
  wall.addColorStop(1, '#33281f');
  g.fillStyle = wall;
  g.fillRect(-9, -9, w + 18, h + 18);
  // The window: a pale street, roofs over it, bars.
  const x0 = w * (0.1 + r.next() * 0.1);
  const x1 = w * (0.8 + r.next() * 0.15);
  const street = g.createLinearGradient(0, top, 0, foot);
  street.addColorStop(0, '#a9b8c0');
  street.addColorStop(0.4, '#8c8f8a');
  street.addColorStop(1, '#5c5a56');
  g.fillStyle = street;
  g.fillRect(x0, top, x1 - x0, foot - top);
  for (let x = x0; x < x1; ) {
    const bw = 26 + r.next() * 40;
    const y = top + (foot - top) * (0.08 + r.next() * 0.2);
    g.fillStyle = ['#7a5a48', '#8f8672', '#6a5650', '#9a9282'][r.int(4)]!;
    g.fillRect(x, y, Math.min(bw, x1 - x), foot - y - (foot - top) * 0.22);
    g.fillStyle = '#46423e';
    for (let q = x + 6; q < Math.min(x + bw, x1) - 8; q += 15) for (let v = y + 10; v < foot - (foot - top) * 0.36; v += 24) g.fillRect(q, v, 7, 13);
    x += bw;
  }
  g.fillStyle = '#241c18';
  for (let i = 0; i <= 3; i++) g.fillRect(x0 + ((x1 - x0) * i) / 3 - 4, top, 8, foot - top);
  g.fillRect(x0, top + (foot - top) * 0.2, x1 - x0, 6);
  g.fillRect(x0 - 5, top - 7, x1 - x0 + 10, 9);
  g.fillRect(x0 - 5, foot - 3, x1 - x0 + 10, h * 0.1);
  // Whoever is in the room, from the back or not at all.
  for (let i = 0; i < (long ? 1 : 2); i++) {
    const x = w * (0.2 + 0.55 * r.next());
    const s = long ? w * 0.13 : h * 0.1;
    const y = long ? h * 0.42 : h * 0.6;
    oval(g, x, y, s * 0.8, s, '#2a1e18');
    g.fillStyle = ['#3a4452', '#5c3a34', '#4a4a40'][r.int(3)]!;
    g.beginPath();
    g.roundRect(x - s * 1.7, y + s * 0.95, s * 3.4, h, s);
    g.fill();
  }
  g.filter = 'none';
  // The lamps, and light along the bevel.
  for (let i = 0; i < (long ? 2 : 4); i++) {
    const [x, y] = [w * ((i + 0.5 + (r.next() - 0.5) * 0.4) / (long ? 2 : 4)), top * (0.45 + r.next() * 0.3)];
    const glow = g.createRadialGradient(x, y, 1, x, y, 26);
    glow.addColorStop(0, '#fff3d4');
    glow.addColorStop(0.22, 'rgba(255,214,140,0.85)');
    glow.addColorStop(1, 'rgba(255,190,100,0)');
    g.fillStyle = glow;
    g.fillRect(x - 26, y - 26, 52, 52);
  }
  g.save();
  g.rotate(-0.5);
  for (const [x, t] of [[-0.2, 40], [0.02, 12], [0.3, 26]] as const) { g.fillStyle = 'rgba(235,244,250,0.07)'; g.fillRect(x * w, -h, t, h * 4); }
  g.restore();
  g.strokeStyle = 'rgba(235,244,250,0.35)';
  g.lineWidth = 5;
  g.strokeRect(7, 7, w - 14, h - 14);
};

/** The lit board over a box office: the shows by their own names, and when; whichever is sold out in red. */
const showings = (g: G, w: number, h: number): void => {
  const lit = g.createLinearGradient(0, 0, 0, h);
  lit.addColorStop(0, '#f6dfa8');
  lit.addColorStop(0.5, '#fff0c8');
  lit.addColorStop(1, '#edcf90');
  g.fillStyle = lit;
  g.fillRect(0, 0, w, h);
  g.textBaseline = 'middle';
  ([[2, ['2.30', '7.30', '9.45']], [5, ['3.00', '6.15', '8.00']], [1, ['7.00', '7.40', '8.20']]] as const).forEach(([show, at], i) => {
    const y = h * (i + 0.5) / 3;
    g.fillStyle = 'rgba(90,40,16,0.35)';
    if (i) g.fillRect(0, y - h / 6 - 1, w, 2);
    // Letters slid along rails, none quite level.
    g.font = `bold 44px 'Arial Narrow', 'Gill Sans', sans-serif`;
    let x = 190;
    for (const [n, c] of [...SHOWS[show]!.title].entries()) {
      g.fillStyle = '#1c1310';
      g.fillText(c, x, y + 2 + ((n * 7 + i) % 3) - 1);
      x += Math.min(g.measureText(c).width + 5, (560 / SHOWS[show]!.title.length));
    }
    at.forEach((t, n) => {
      g.fillStyle = (n + i) % 3 === 1 ? '#c4202a' : '#1c1310';
      g.fillText(t, 700 + n * 96, y + 2);
    });
  });
};
