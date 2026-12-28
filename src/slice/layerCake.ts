import type { Color } from 'three';
import { Faces, col } from './faces';
import { dome } from './pastries';

/**
 * GFX-MAP, step 711: the cakes in a cake shop's window: round, iced, the icing run over the edge, some with a slice gone so
 * that one sees what they are made of, some with shells piped round the foot. (They were eight-sided drums.)
 */
const N = 14;
type P3 = readonly [number, number, number];
export const WITH = ['drip', 'cut', 'shells', 'cutdrip'] as const;
/** Its foot's middle at (x, y, z), of radius R and `high`; its sides in `ice`, `over` run down from the top, `sponge` within. */
export function layerCake(o: Faces, x: number, y: number, z: number, R: number, high: number, ice: number, over: number, sponge: number, n: number): void {
  const what = WITH[n % WITH.length]!;
  // The gap is turned to the street, a little to one side.
  const gone = what === 'cut' || what === 'cutdrip' ? 2 : 0;
  const from = Math.PI / 2 + (n % 3) * 0.35 - 0.1;
  const at = (i: number, r: number, h: number): P3 => { const t = from + (i / N) * Math.PI * 2; return [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r]; };
  const lit = (i: number): number => 0.86 + 0.16 * Math.sin(from + (i / N) * Math.PI * 2) + 0.06 * Math.cos(from + (i / N) * Math.PI * 2);
  const tint = (hex: number, i: number, by: number): Color => col(hex, lit(i) * by);
  for (let i = gone; i < N; i++) {
    const [a, b] = [i, i + 1];
    o.tri(at(a, R, 0), at(b, R, 0), at(b, R, high), tint(ice, a, 0.78), tint(ice, b, 0.78), tint(ice, b, 1.02));
    o.tri(at(a, R, 0), at(b, R, high), at(a, R, high), tint(ice, a, 0.78), tint(ice, b, 1.02), tint(ice, a, 1.02));
    // A soft edge, then the top.
    o.tri(at(a, R, high), at(b, R, high), at(b, R * 0.92, high + 0.008), tint(over, a, 0.95), tint(over, b, 0.95), col(over, 1.08));
    o.tri(at(a, R, high), at(b, R * 0.92, high + 0.008), at(a, R * 0.92, high + 0.008), tint(over, a, 0.95), col(over, 1.08), col(over, 1.08));
    o.tri(at(a, R * 0.92, high + 0.008), at(b, R * 0.92, high + 0.008), [x, y + high + 0.008, z], col(over, 1.08), col(over, 1.08), col(over, 1));
    if (what === 'drip' || what === 'cutdrip') {
      const long = high * (0.24 + (((i * 5 + n) % 4) / 4) * 0.5);
      o.tri(at(a, R + 0.0015, high), at(b, R + 0.0015, high), at(a + 0.5, R + 0.0015, high - long * 0.5), tint(over, a, 0.95), tint(over, b, 0.95), tint(over, a, 0.85));
      o.tri(at(a + 0.18, R + 0.002, high - 0.004), at(a + 0.82, R + 0.002, high - 0.004), at(a + 0.5, R + 0.002, high - long), tint(over, a, 0.95), tint(over, a, 0.95), tint(over, a, 0.75));
    } else if (what === 'shells') dome(o, ...at(a + 0.5, R + 0.004, 0), 0.0155, 0.022, over === ice ? 0xd8c0b0 : over, 0xffffff, 4);
  }
  if (gone) for (const e of [0, gone]) {
    // Sponge, cream, sponge, cream, sponge.
    const [c0, c1] = [col(sponge, e ? 0.92 : 0.8), col(0xfff2dc, e ? 1 : 0.88)];
    [0.02, 0.3, 0.37, 0.64, 0.71, 1].forEach((h1, j, l) => {
      if (!j) return;
      const h0 = l[j - 1]!;
      o.tri(at(e, 0, h0 * high), at(e, R, h0 * high), at(e, R, h1 * high), j % 2 ? c0 : c1);
      o.tri(at(e, 0, h0 * high), at(e, R, h1 * high), at(e, 0, h1 * high), j % 2 ? c0 : c1);
    });
  }
  const [b0, b1] = ([[0x9a1420, 0xf0505a], [0xe8d8c4, 0xfffaf0], [0x2c2c5c, 0x6a70b8]] as const)[n % 3]!;
  for (let i = gone + 0.7; i < N - 0.4; i += 2) dome(o, ...at(i, R * 0.72, high + 0.007), 0.019, 0.032, b0, b1, 4);
}

/** What it stands on: a foot, a stem, a plate with a rim. */
export function cakeStand(o: Faces, x: number, y: number, z: number, high: number, R: number): void {
  const c = (by: number): Color => col(0xf6f6f2, by);
  o.turned(x, z, [[0.075, y, c(0.66)], [0.03, y + high * 0.3, c(0.85)], [0.026, y + high * 0.8, c(0.7)], [0.05, y + high, c(0.6)]], 9);
  o.turned(x, z, [[0.05, y + high, c(0.55)], [R, y + high + 0.004, c(0.75)], [R + 0.004, y + high + 0.014, c(1.02)], [0, y + high + 0.0135, c(0.95)]], N);
}
