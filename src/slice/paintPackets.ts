import { type Art, BARGAINS, BEANS, CAKE_BOXES, LABELS, PACKETS, type Pack, PRESENTS, REMEDIES, TINS } from './packets';
import { PICTURES, type Place } from './prints';

/** GFX-MAP, step 544: paints the packets, tins and labels of `packets.ts` on the prints' sheet. */
type G = CanvasRenderingContext2D;
const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

const ARTS: { readonly [K in Art]: (g: G, r: number) => void } = {
  crown: (g, r) => {
    g.beginPath();
    for (const [i, [x, y]] of ([[-0.75, 0.6], [0.75, 0.6], [1, -0.5], [0.45, 0.05], [0, -0.85], [-0.45, 0.05], [-1, -0.5]] as const).entries()) (i ? g.lineTo : g.moveTo).call(g, x * r, y * r);
    g.fill();
  },
  sun: (g, r) => {
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      g.beginPath();
      g.moveTo(Math.cos(a - 0.13) * r * 0.62, Math.sin(a - 0.13) * r * 0.62);
      g.lineTo(Math.cos(a) * r * 1.1, Math.sin(a) * r * 1.1);
      g.lineTo(Math.cos(a + 0.13) * r * 0.62, Math.sin(a + 0.13) * r * 0.62);
      g.fill();
    }
    g.beginPath();
    g.arc(0, 0, r * 0.55, 0, 7);
    g.fill();
  },
  stripes: (g, r) => { for (let i = -2; i <= 2; i++) g.fillRect(i * r * 0.42 - r * 0.11, -r * 0.8, r * 0.22, r * 1.6); },
  bowl: (g, r) => {
    g.beginPath();
    g.arc(0, 0, r * 0.95, 0, Math.PI);
    g.fill();
    g.fillRect(-r * 0.35, r * 0.85, r * 0.7, r * 0.16);
    for (const x of [-0.4, 0, 0.4]) { g.beginPath(); g.ellipse(x * r, -r * 0.45, r * 0.07, r * 0.28, 0.3, 0, 7); g.fill(); }
  },
  dots: (g, r) => { for (const [x, y] of [[0, -0.55], [-0.6, -0.1], [0.6, -0.1], [-0.32, 0.55], [0.32, 0.55]] as const) { g.beginPath(); g.arc(x * r, y * r, r * 0.29, 0, 7); g.fill(); } },
  leaf: (g, r) => { for (const a of [-0.7, 0, 0.7]) { g.save(); g.rotate(a); g.beginPath(); g.ellipse(0, -r * 0.35, r * 0.24, r * 0.7, 0, 0, 7); g.fill(); g.restore(); } },
  wave: (g, r) => {
    g.lineWidth = r * 0.24;
    g.strokeStyle = g.fillStyle;
    for (const y of [-0.5, 0, 0.5]) { g.beginPath(); for (let i = -10; i <= 10; i++) g.lineTo((i / 10) * r, y * r + Math.sin(i * 0.63) * r * 0.16); g.stroke(); }
  },
  phone: (g, r) => {
    g.fillRect(-r * 0.45, -r * 0.85, r * 0.9, r * 1.7);
    g.globalCompositeOperation = 'destination-out';
    g.fillRect(-r * 0.35, -r * 0.65, r * 0.7, r * 1.2);
    g.globalCompositeOperation = 'source-over';
  },
};

function front(g: G, p: Pack, w: number, h: number, i: number, bend: boolean): void {
  g.fillStyle = css(p.bg);
  g.fillRect(0, 0, w, h);
  const art = document.createElement('canvas');
  art.width = art.height = 160;
  const a = art.getContext('2d')!;
  a.translate(80, 80);
  a.fillStyle = css(p.ink);
  ARTS[p.art](a, 62);
  // Three ways to lay one out: a band across, a panel, a picture over the name.
  const way = i % 3;
  const [ty, size] = [way === 0 ? h * 0.27 : way === 1 ? h * 0.36 : h * 0.8, Math.min(h * 0.17, 30)];
  if (way === 0) { g.fillStyle = css(p.ink); g.fillRect(0, h * 0.12, w, h * 0.23); }
  if (way === 1) { g.strokeStyle = css(p.ink); g.lineWidth = Math.max(2, w * 0.025); g.strokeRect(w * 0.07, h * 0.06, w * 0.86, h * 0.88); }
  const [ay, as] = way === 0 ? [h * 0.62, Math.min(w, h) * 0.56] : way === 1 ? [h * 0.66, Math.min(w, h) * 0.46] : [h * 0.36, Math.min(w, h) * 0.66];
  g.drawImage(art, w / 2 - as / 2, ay - as / 2, as, as);
  g.fillStyle = css(way === 0 ? p.bg : p.ink);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${way === 1 ? 'italic 700' : '800'} ${size}px ${way === 1 ? 'Georgia, serif' : "'Gill Sans', Futura, 'Trebuchet MS', sans-serif"}`;
  g.fillText(p.name, w / 2, ty, w * 0.8);
  if (p.sub) {
    g.fillStyle = css(p.ink);
    g.font = `600 ${Math.max(9, size * 0.42)}px Georgia, serif`;
    g.fillText(p.sub, w / 2, way === 0 ? h * 0.92 : way === 1 ? h * 0.17 : h * 0.92, w * 0.84);
  }
  // Its edges, and the light along its top.
  const shade = g.createLinearGradient(0, 0, w, 0);
  const e = bend ? 0.02 : 0.05;
  for (const [t, o] of [[0, 0.42], [e, 0.1], [0.3, 0], [0.7, 0], [1 - e, 0.12], [1, 0.46]] as const) shade.addColorStop(t, `rgba(12,8,6,${o})`);
  g.fillStyle = shade;
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.22)';
  g.fillRect(0, 0, w, 4);
  if (bend) for (const y of [0, h - 8]) { g.fillStyle = '#b9bdbf'; g.fillRect(0, y, w, 8); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y ? y : 7, w, 1.5); }
}

export function paintPackets(g: G): void {
  const each = (l: readonly Place[], packs: readonly Pack[], bend: boolean): void => l.forEach((p, i) => {
    g.save();
    g.beginPath();
    g.rect(p.x, p.y, p.w, p.h);
    g.clip();
    g.translate(p.x, p.y);
    front(g, packs[i]!, p.w, p.h, i, bend);
    g.restore();
  });
  each(PICTURES.packet, PACKETS, false);
  each(PICTURES.remedy, REMEDIES, false);
  each(PICTURES.bargain, BARGAINS, false);
  each(PICTURES.bean, BEANS, false);
  each(PICTURES.cakebox, CAKE_BOXES, false);
  each(PICTURES.present, PRESENTS, false);
  each(PICTURES.tin, TINS, true);
  each(PICTURES.label, LABELS, false);
}
