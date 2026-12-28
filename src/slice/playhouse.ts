import * as THREE from 'three';
import { coffers } from './coffers';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 115: a theatre. The bake gives one a row of shop fronts; together they get one canopy from end to end with
 * bulbs under it and round its edge, the name up the wall at either end, and this season's bill, large, between the ends.
 * What is printed is on one sheet (`playbills`), so all of it is a draw.
 */
export interface Playhouse {
  /** Which of its `n` fronts this is, from the left as seen from the wall. */
  i: number;
  n: number;
  show: number;
  /** How far out the canopy comes (m). */
  out: number;
}

type XZ = readonly [number, number];
interface Along {
  id: number;
  a: XZ;
  b: XZ;
}

/** Where `f` stands in the row of fronts of its name, end to end on one line; `first` is the id of the leftmost. */
export function runOf<F extends Along>(f: F, near: (f: F) => readonly F[], name: (f: F) => string | null): { i: number; n: number; first: number } {
  const own = name(f);
  const way = (q: F): XZ => {
    const l = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]) || 1;
    return [(q.b[0] - q.a[0]) / l, (q.b[1] - q.a[1]) / l];
  };
  const next = (q: F, back: boolean): F | undefined => {
    const [p, u] = [back ? q.a : q.b, way(q)];
    return near(q).find((o) => {
      const [e, v] = [back ? o.b : o.a, way(o)];
      return Math.hypot(e[0] - p[0], e[1] - p[1]) < 0.6 && u[0] * v[0] + u[1] * v[1] > 0.97 && name(o) === own;
    });
  };
  const walk = (back: boolean): F[] => {
    const seen = [f];
    for (let q = next(f, back); q && !seen.includes(q) && seen.length < 16; q = next(q, back)) seen.push(q);
    return seen;
  };
  const [left, right] = [walk(true), walk(false)];
  return { i: left.length - 1, n: left.length + right.length - 1, first: left[left.length - 1]!.id };
}

/**
 * Is this triangle, in the frame of a front `length` long, of the canopy the bake put there (a board 2 m out along the whole
 * building, its underside and its top)? It is too long to lie in the fronts built so far, so it was never taken away.
 */
export function oldCanopy(p: readonly { x: number; y: number; z: number }[], length: number): boolean {
  const [ys, zs] = [p.map((q) => q.y), p.map((q) => q.z)];
  const mid = p.reduce((s, q) => s + q.x, 0) / p.length;
  return mid >= 0 && mid <= length && Math.min(...ys) > 2.8 && Math.max(...ys) < 5.4 && Math.min(...zs) > -0.4 && Math.max(...zs) > 1.4 && Math.max(...zs) < 2.6;
}

export const SHOWS = [
  { title: 'QUEUE!', sub: 'THE MUSICAL', line: 'TWO HOURS. THEN THE SHOW.', paper: '#c8282e', ink: '#fff1cf', art: 'queue' },
  { title: 'HAMLET, BRIEFLY', sub: 'HE DIES', line: 'HOME BY TWENTY PAST EIGHT', paper: '#15161c', ink: '#e8dcc0', art: 'skull' },
  { title: 'THE INTERVAL', sub: 'A PLAY ABOUT A GIN', line: 'BOTH HALVES ARE VERY SHORT', paper: '#1d4a45', ink: '#f4e2a0', art: 'glass' },
  { title: 'THE UNDERSTUDY', sub: 'STARRING SOMEBODY ELSE', line: 'EVERY NIGHT, APPARENTLY', paper: '#3a1c56', ink: '#ffd76a', art: 'spot' },
  { title: 'A PIGEON CALLED DESTINY', sub: 'IT COMES BACK', line: 'THE FRONT ROW MAY GET WET', paper: '#2b5f8c', ink: '#f6f0e0', art: 'bird' },
  { title: "SOMEBODY'S PHONE", sub: 'A TRAGEDY IN EIGHT SECONDS', line: 'PLEASE LEAVE YOURS ON', paper: '#e09a26', ink: '#1c130c', art: 'phone' },
] as const;
/** Step 453: what was said of it, and by whom. */
export const NOTICES = [
  ['“I WAS THERE.”', 'A MAN WHO WAS THERE'],
  ['★★★★★', 'OUT OF HOW MANY, THEY WOULD NOT SAY'],
  ['“MY PHONE WAS TAKEN. I APPLAUDED.”', 'ROW F'],
  ['“LONG.”', 'THE EVENING NOTICE'],
  ['“THE SEATS FACE THE RIGHT WAY.”', 'AN USHER'],
  ['“BETTER THAN OUTSIDE.”', 'IT WAS RAINING'],
  ['“I CAME BACK FOR MY COAT.”', 'THE CLOAKROOM'],
] as const;
const NAMES = ['LAST ACT', 'A PILLAR', 'TONIGHT'] as const;
/** Which of the words up the wall go with a fascia: the end of its own name, or none in particular. */
export function bladeOf(sign: string): number {
  const i = NAMES.findIndex((n) => sign.endsWith(n));
  return i < 0 ? NAMES.length - 1 : i;
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** What is where on the sheet (px, from the top left). */
export const ART = {
  size: 2048,
  title: (s: number): Rect => ({ x: 0, y: s * 96, w: 2048, h: 96 }),
  bill: (s: number): Rect => ({ x: s * 341, y: 576, w: 341, h: 800 }),
  blade: (j: number): Rect => ({ x: j * 190, y: 1376, w: 190, h: 672 }),
  notice: (q: number): Rect => ({ x: 600, y: 1376 + q * 96, w: 1448, h: 96 }),
};

/** A flat piece of the sheet facing +z, by its middle and its foot. */
function piece(k: Kit, r: Rect, x: number, y: number, z: number, w: number, h: number): void {
  const [u0, u1, v0, v1] = [(r.x + 2) / ART.size, (r.x + r.w - 2) / ART.size, 1 - (r.y + r.h - 2) / ART.size, 1 - (r.y + 2) / ART.size];
  k.poly('playbills', [[x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]], 0xffffff, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]);
}

const FOOT = 3.95;
const DEEP = 0.44;
const LAMP = 0xffe2a8;
const GOLD = 0xb8924a;

/** On a front `w` long and `h` high whose fascia is `sign` and whose woodwork is `paint`. */
export function playhouse(k: Kit, w: number, h: number, p: Playhouse, sign: string, paint: number): void {
  const bulb = (x: number, y: number, z: number, r: number): void => k.add('bulb', new THREE.OctahedronGeometry(r).translate(x, y, z), LAMP);
  // The canopy: butted against the next front's, so the row has one.
  k.box('gloss', w / 2, FOOT, p.out / 2, w, DEEP, p.out, paint);
  for (const y of [FOOT - 0.02, FOOT + DEEP - 0.03]) k.box('brass', w / 2, y, p.out - 0.02, w, 0.05, 0.08, GOLD);
  // (Step 688: coffered, a bulb to a pan.)
  const pans = coffers(k, w, FOOT - 0.05, p.out);
  const step = (n: number, d: number): number => w / Math.max(1, Math.round(w / d)) * n;
  k.fine(() => {
    for (let i = 0; step(i + 0.5, 0.24) < w; i++) for (const y of [FOOT + 0.005, FOOT + DEEP - 0.005]) bulb(step(i + 0.5, 0.24), y, p.out + 0.035, 0.034);
    // (Seen from below only: the lower half of each, six-sided.)
    for (const [x, z] of pans) k.add('bulb', new THREE.ConeGeometry(0.044, 0.05, 6, 1, true).rotateX(Math.PI).translate(x, FOOT - 0.045, z), LAMP);
  });
  for (const x of [w * 0.2, w * 0.8]) k.rod('iron', [x, FOOT + DEEP, p.out - 0.2], [x, FOOT + DEEP + 1.7, 0.05], 0.022, 0x17181a, 6);
  // Along its edge the show and what was said of it, turn about.
  if (p.i % 2 || p.n === 1) {
    const s = Math.min(1, (w - 0.3) / 7.6);
    piece(k, ART.title(p.show), w / 2, FOOT + DEEP / 2 - 0.17 * s, p.out + 0.006, 7.25 * s, 0.34 * s);
  } else {
    const s = Math.min(1, (w - 0.3) / 5.2);
    piece(k, ART.notice((p.show * 3 + p.i / 2) % NOTICES.length), w / 2, FOOT + DEEP / 2 - 0.17 * s, p.out + 0.006, 5.13 * s, 0.34 * s);
  }

  // Up the wall at each end, on both sides of a box of its own.
  const top = h - 1.6;
  const up = Math.min(3.9, top - 4.65);
  const name = bladeOf(sign);
  const ends = [...(p.i === 0 ? [0.3] : []), ...(p.i === p.n - 1 && p.n > 1 ? [w - 0.3] : [])];
  if (up > 2.1)
    for (const x of ends) {
      const d = Math.min(up * 0.27, p.out - 0.15);
      k.move(x, 4.65, 0.2 + d / 2, () => {
        k.box('paint', 0, 0, 0, 0.2, up, d, paint, 0.02);
        for (const s of [-1, 1]) {
          k.move(s * 0.106, 0, 0, () => piece(k, ART.blade(name), 0, 0.08, 0, d - 0.12, up - 0.16), (s * Math.PI) / 2);
          k.fine(() => {
            for (let y = 0.08; y < up; y += 0.24) for (const e of [-1, 1]) bulb(s * 0.115, y, e * (d / 2 - 0.03), 0.03);
          });
        }
        for (const y of [0.3, up - 0.3]) k.rod('iron', [0, y, -d / 2], [0, y, -d / 2 - 0.2], 0.03, 0x17181a, 6);
      });
    }

  // The bill over the windows, in a frame.
  if (p.i % 2 === 0 && p.n > 1) return;
  const room = w - (ends.length ? 2.2 : 1.2);
  const high = Math.min(7, top - 4.95, room / 0.426);
  if (high < 2.4) return;
  const wide = high * 0.426;
  k.box('paint', w / 2, 4.95, 0.36, wide + 0.18, high, 0.1, GOLD);
  piece(k, ART.bill(p.show), w / 2, 5.03, 0.416, wide, high - 0.16);
}

const FONT = "Didot, 'Bodoni 72', Georgia, serif";
const PLAIN = "'Gill Sans', 'Gill Sans MT', Futura, sans-serif";

/** Prints the sheet. */
export function playbills(g: CanvasRenderingContext2D): void {
  const fit = (t: string, x: number, y: number, wide: number, size: number, font: string): void => {
    let s = size;
    do g.font = `bold ${s}px ${font}`;
    while (g.measureText(t).width > wide && (s -= 2) > 8);
    g.fillText(t, x, y);
  };
  const dot = (x: number, y: number, rx: number, ry = rx): void => {
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
  };
  const shape = (pts: readonly XZ[]): void => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
  };
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  NOTICES.forEach(([said, by], i) => {
    const t = ART.notice(i);
    g.fillStyle = '#120f14';
    g.fillRect(t.x, t.y, t.w, t.h);
    g.fillStyle = '#ffdf8a';
    fit(`${said}   ${by}`, t.x + t.w / 2, t.y + t.h / 2 + 4, t.w * 0.96, 62, PLAIN);
  });
  SHOWS.forEach((s, i) => {
    const t = ART.title(i);
    g.fillStyle = '#f7efd6';
    g.fillRect(t.x, t.y, t.w, t.h);
    g.fillStyle = '#17120c';
    fit(`${s.title}   ·   ${s.sub}   ·   ${s.line}`, t.x + t.w / 2, t.y + t.h / 2 + 4, t.w * 0.96, 74, PLAIN);
    const { x, y, w, h } = ART.bill(i);
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
    g.fillStyle = s.paper;
    g.fillRect(x, y, w, h);
    const m = x + w / 2;
    const glow = g.createRadialGradient(m, y + 440, 20, m, y + 440, 260);
    glow.addColorStop(0, 'rgba(255,236,190,0.35)');
    glow.addColorStop(1, 'rgba(255,236,190,0)');
    g.fillStyle = glow;
    g.fillRect(x, y, w, h);
    g.strokeStyle = g.fillStyle = s.ink;
    g.lineWidth = 4;
    g.strokeRect(x + 14, y + 14, w - 28, h - 28);
    // The title, a word a line where it is long.
    const words = s.title.split(' ').reduce<string[]>((l, q) => (l.length && (l[l.length - 1] + q).length < 9 ? [...l.slice(0, -1), `${l[l.length - 1]} ${q}`] : [...l, q]), []);
    words.forEach((q, n) => fit(q, m, y + 78 + n * 66, w - 56, words.length > 1 ? 62 : 84, FONT));
    const c = y + 470;
    if (s.art === 'queue')
      for (let q = 5; q >= 0; q--) {
        const [px, r] = [x + 52 + q * 47, 13 + q * 1.6];
        dot(px, c - 40 - q * 9, r);
        g.fillRect(px - r, c - 24 - q * 8, r * 2, 110 + q * 8);
      }
    else if (s.art === 'skull') {
      dot(m, c - 30, 78, 82);
      g.fillRect(m - 42, c + 30, 84, 56);
      g.fillStyle = s.paper;
      for (const q of [-1, 1]) dot(m + q * 32, c - 20, 21, 24);
      shape([[m, c + 4], [m - 11, c + 28], [m + 11, c + 28]]);
      for (const q of [-21, 0, 21]) g.fillRect(m + q - 3, c + 48, 6, 38);
    } else if (s.art === 'glass') {
      shape([[m - 88, c - 96], [m + 88, c - 96], [m, c + 14]]);
      g.fillRect(m - 5, c, 10, 92);
      g.fillRect(m - 50, c + 88, 100, 10);
      g.fillStyle = '#c83a3a';
      dot(m + 22, c - 68, 15);
    } else if (s.art === 'spot') {
      g.globalAlpha = 0.45;
      shape([[m - 16, c - 150], [m + 16, c - 150], [m + 110, c + 86], [m - 110, c + 86]]);
      g.globalAlpha = 1;
      dot(m, c + 86, 112, 24);
      g.fillStyle = s.paper;
      fit('?', m, c + 20, 90, 120, FONT);
    } else if (s.art === 'bird') {
      dot(m - 12, c, 82, 56);
      dot(m + 66, c - 56, 31);
      shape([[m + 92, c - 64], [m + 124, c - 52], [m + 92, c - 46]]);
      shape([[m - 80, c - 14], [m - 142, c + 34], [m - 66, c + 30]]);
      for (const q of [-22, 14]) g.fillRect(m + q, c + 48, 7, 44);
      g.fillStyle = s.paper;
      dot(m + 74, c - 62, 6);
    } else {
      g.save();
      g.translate(m, c - 14);
      g.rotate(0.22);
      g.fillRect(-46, -92, 92, 176);
      g.fillStyle = '#9fe0ff';
      g.fillRect(-38, -78, 76, 142);
      g.restore();
      g.fillStyle = s.ink;
      for (const q of [0, 1, 2]) g.fillRect(m - 136 - q * 6, c - 60 + q * 40, 58, 8);
    }
    g.fillStyle = s.ink;
    fit(s.sub, m, y + 640, w - 60, 40, PLAIN);
    fit(s.line, m, y + 690, w - 60, 28, PLAIN);
    fit('BOOK AT THE BACK', m, y + 748, w - 60, 24, PLAIN);
    g.restore();
  });
  NAMES.forEach((t, j) => {
    const { x, y, w, h } = ART.blade(j);
    // (Two theatres share a word: a ground that goes with either's paint.)
    g.fillStyle = '#120f14';
    g.fillRect(x, y, w, h);
    g.fillStyle = '#ffe2a0';
    const each = (h - 24) / t.length;
    [...t].forEach((c, i) => fit(c, x + w / 2, y + 12 + each * (i + 0.5) + 3, w * 0.8, Math.round(each * 1.02), FONT));
  });
}
