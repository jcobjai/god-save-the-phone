import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 594: a guitar standing on its foot at the origin, its strings to +z, about a metre tall. It was a flat, cornered
 * cut-out in one colour. All shapes are our own; the last one is cut as a crown.
 */
type P2 = readonly [number, number];
interface Shape { acoustic?: boolean; sharp?: boolean; out: readonly P2[] }

const mirrored = (half: readonly P2[]): P2[] => [...half, ...half.map(([x, y]): P2 => [-x, y]).reverse()];
const ROUND: readonly P2[] = [[0.1, 0.008], [0.16, 0.05], [0.185, 0.12], [0.17, 0.19], [0.125, 0.25], [0.118, 0.29], [0.135, 0.35], [0.13, 0.41], [0.09, 0.455]];
export const GUITARS: readonly Shape[] = [
  { acoustic: true, out: mirrored(ROUND) },
  // One shoulder cut away.
  { acoustic: true, out: [...ROUND.slice(0, 6), [0.142, 0.345], [0.122, 0.372], [0.075, 0.365], [0.045, 0.4], [0.03, 0.455], ...ROUND.map(([x, y]): P2 => [-x, y]).reverse()] },
  // Two horns.
  { out: [[0.09, 0.0], [0.15, 0.04], [0.165, 0.11], [0.14, 0.18], [0.105, 0.25], [0.118, 0.32], [0.15, 0.41], [0.115, 0.42], [0.06, 0.345], [0.03, 0.33], [-0.03, 0.33], [-0.07, 0.36], [-0.125, 0.47], [-0.16, 0.455], [-0.125, 0.33], [-0.105, 0.26], [-0.135, 0.19], [-0.17, 0.12], [-0.15, 0.04], [-0.09, 0.0]] },
  // One horn, round shoulders.
  { out: [[0.08, 0.0], [0.145, 0.035], [0.17, 0.105], [0.155, 0.17], [0.115, 0.23], [0.115, 0.28], [0.14, 0.34], [0.115, 0.365], [0.07, 0.33], [0.035, 0.34], [0.02, 0.4], [-0.03, 0.42], [-0.095, 0.415], [-0.135, 0.37], [-0.135, 0.31], [-0.112, 0.25], [-0.15, 0.18], [-0.172, 0.105], [-0.145, 0.035], [-0.08, 0.0]] },
  // Leaning: the waist higher on one side.
  { out: [[0.06, 0.012], [0.13, 0.05], [0.17, 0.13], [0.15, 0.215], [0.112, 0.28], [0.12, 0.35], [0.14, 0.42], [0.1, 0.42], [0.055, 0.35], [-0.03, 0.345], [-0.08, 0.41], [-0.13, 0.42], [-0.15, 0.35], [-0.118, 0.26], [-0.125, 0.19], [-0.17, 0.1], [-0.15, 0.025], [-0.07, 0.0]] },
  { sharp: true, out: [[0.12, 0.0], [0.15, 0.03], [0.135, 0.16], [0.195, 0.41], [0.12, 0.29], [0.075, 0.42], [0.03, 0.31], [-0.03, 0.31], [-0.075, 0.42], [-0.12, 0.29], [-0.195, 0.41], [-0.135, 0.16], [-0.15, 0.03], [-0.12, 0.0]] },
];

/** The body's front, from its foot round: through the points and, close to, half way between them on a curve. */
export function outlineOf(kind: number, plain: boolean): P2[] {
  const { out, sharp } = GUITARS[kind % GUITARS.length]!;
  if (plain || sharp) return [...out];
  const curve = new THREE.CatmullRomCurve3(out.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal');
  return Array.from({ length: out.length * 2 }, (_, i): P2 => {
    const p = curve.getPoint(i / (out.length * 2));
    return [p.x, Math.max(0, p.y)];
  });
}

/** Step 701: those finished in a burst: amber in the middle, their own colour round it, all but black at the edge. */
export const BURSTS: ReadonlySet<number> = new Set([0x8a4a22, 0x6a3a1c, 0xe8a23a, 0xc8202c, 0xd9a441]);
const [EBONY, IVORY, NICKEL] = [0x2a1a10, 0xe8dfc8, 0xb8bcc0];

export function guitar(k: Kit, kind: number, c: number): void {
  const shape = GUITARS[kind % GUITARS.length]!;
  const f = shape.acoustic ? 0.045 : 0.02;
  const body = (plain: boolean): void => {
    const l = outlineOf(kind, plain);
    const o = new Faces();
    const pale = shape.acoustic || c === 0xf2efe6;
    const heart = col(c, 1.12).lerp(new THREE.Color(0xf0c070), shape.acoustic ? 0.3 : 0.08);
    /** Dark at the rim, and light from above. */
    const rim = (y: number): THREE.Color => col(c, (pale ? 0.62 : 0.72) + y * 0.5);
    const trim = col(shape.sharp ? 0xd8b050 : IVORY, 0.85);
    const mid: P2 = [0, 0.2];
    const burst = !plain && !shape.sharp && BURSTS.has(c);
    const edge = plain ? 1 : burst ? 0.64 : 0.95;
    const [amber, dark] = [col(0xf2b14a, 1.05), col(0x1c0a06)];
    const own = ([, y]: P2): THREE.Color => col(c, 0.88 + y * 0.5).lerp(new THREE.Color(0xc0561c), 0.35);
    const inn = ([x, y]: P2): number[] => [mid[0] + (x - mid[0]) * edge, mid[1] + (y - mid[1]) * edge, f];
    for (const [i, a] of l.entries()) {
      const b = l[(i + 1) % l.length]!;
      if (burst) {
        o.tri([mid[0], mid[1], f], inn(a), inn(b), amber, own(a), own(b));
        o.tri(inn(a), [...a, f], [...b, f], own(a), dark, dark);
        o.tri(inn(a), [...b, f], inn(b), own(a), dark, own(b));
      } else o.tri([mid[0], mid[1], f], inn(a), inn(b), heart, rim(a[1]), rim(b[1]));
      if (!plain && !burst) {
        o.tri(inn(a), [...a, f], [...b, f], trim);
        o.tri(inn(a), [...b, f], inn(b), trim);
      }
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const side = col(burst ? 0x3a1a10 : c, 0.42 + 0.4 * Math.max(0, -(b[0] - a[0]) / long));
      o.tri([...a, f], [...a, -f], [...b, -f], side);
      o.tri([...a, f], [...b, -f], [...b, f], side);
    }
    o.put(k);
  };
  const [n0, n1] = shape.acoustic ? [0.36, 0.88] : [0.31, 0.93];
  const zn = f + 0.017;
  k.afar(() => {
    body(true);
    const o = new Faces();
    o.quad(-0.025, n0, 0.025, n1 + 0.13, zn, col(EBONY));
    if (shape.acoustic) o.quad(-0.045, 0.265, 0.045, 0.355, f + 0.003, col(0x16110c), 0.02);
    o.put(k);
  });
  k.fine(() => {
    body(false);
    k.box('shop', 0, n0, f + 0.006, 0.05, n1 - n0, 0.022, EBONY);
    const o = new Faces();
    if (shape.acoustic) {
      // The hole, its ring, the bridge, and a plate where the plectrum goes.
      for (const [r, z, t] of [[0.06, 0.002, IVORY], [0.051, 0.004, 0x16110c]] as const)
        for (let i = 0; i < 10; i++) {
          const [a, b] = [(i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2];
          o.tri([0, 0.31, f + z], [Math.cos(a) * r, 0.31 + Math.sin(a) * r, f + z], [Math.cos(b) * r, 0.31 + Math.sin(b) * r, f + z], col(t));
        }
      o.quad(-0.062, 0.122, 0.062, 0.146, f + 0.006, col(EBONY), 0.008);
      o.quad(-0.034, 0.138, 0.034, 0.142, f + 0.009, col(IVORY));
      o.tri([0.045, 0.27, f + 0.002], [0.1, 0.19, f + 0.002], [0.095, 0.275, f + 0.002], col(0x3a1a10));
      o.tri([0.045, 0.27, f + 0.002], [0.095, 0.275, f + 0.002], [0.06, 0.32, f + 0.002], col(0x3a1a10));
    } else {
      const plate = col(c === 0xf2efe6 ? 0x1c1c1e : shape.sharp ? 0xd8b050 : 0xf2efe6, 0.92);
      const l: P2[] = [[-0.06, 0.1], [0.05, 0.075], [0.115, 0.1], [0.095, 0.19], [0.075, 0.26], [0.04, 0.315], [-0.04, 0.315], [-0.075, 0.27]];
      if (!shape.sharp) for (let i = 1; i < l.length - 1; i++) o.tri([...l[0]!, f + 0.003], [...l[i]!, f + 0.003], [...l[i + 1]!, f + 0.003], plate);
      for (const y of kind % 2 ? [0.155, 0.255] : [0.135, 0.2, 0.265]) {
        const h = kind % 2 ? 0.019 : 0.01;
        o.quad(-0.04, y - h, 0.04, y + h, f + 0.008, col(kind % 2 ? NICKEL : 0x1c1c1e));
        o.quad(-0.03, y - 0.003, 0.03, y + 0.003, f + 0.01, col(kind % 2 ? 0x4a4c50 : NICKEL));
      }
      o.quad(-0.042, 0.085, 0.042, 0.105, f + 0.01, col(NICKEL));
      for (const [x, y] of [[0.085, 0.13], [0.09, 0.085]] as const) o.quad(x - 0.011, y - 0.011, x + 0.011, y + 0.011, f + 0.014, col(IVORY), 0.004);
    }
    // Frets, closer the nearer the body, dots between them, the nut.
    for (let i = 1; i < 11; i++) {
      const y = n1 - (n1 - 0.13) * (1 - 2 ** (-i / 12));
      o.quad(-0.024, y - 0.0015, 0.024, y + 0.0015, zn + 0.001, col(NICKEL, 0.7));
      if ([3, 5, 7, 9].includes(i)) o.quad(-0.005, y + 0.008, 0.005, y + 0.018, zn + 0.001, col(IVORY));
    }
    o.quad(-0.025, n1 - 0.004, 0.025, n1 + 0.004, zn + 0.002, col(IVORY));
    // The head, wider above; its pegs, three a side or six in a row.
    const wood = shape.acoustic ? col(0x4a2c18) : col(0xc89a5a);
    const [zh, skew] = [f + 0.008, shape.acoustic ? 0 : 0.012];
    const head: P2[] = shape.acoustic ? [[-0.026, 0], [0.026, 0], [0.037, 0.02], [0.034, 0.145], [0, 0.152], [-0.034, 0.145], [-0.037, 0.02]] : [[-0.026, 0], [0.026, 0], [0.03, 0.03], [0.048, 0.12], [0.02, 0.15], [-0.022, 0.14], [-0.03, 0.03]];
    for (let i = 1; i < head.length - 1; i++) o.tri([head[0]![0], n1 + head[0]![1], zh], [head[i]![0], n1 + head[i]![1], zh], [head[i + 1]![0], n1 + head[i + 1]![1], zh], wood);
    for (let i = 0; i < 6; i++) {
      const s = shape.acoustic && i > 2 ? 1 : -1;
      const y = n1 + (shape.acoustic ? 0.035 + (i % 3) * 0.042 : 0.03 + i * 0.02);
      o.quad(Math.min(s * 0.028, s * 0.056) + skew, y - 0.006, Math.max(s * 0.028, s * 0.056) + skew, y + 0.006, zh - 0.002, col(NICKEL));
    }
    o.put(k);
    const strings = new Faces();
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i - 2.5) * 0.0102, (i - 2.5) * 0.0074];
      const [y0, y1, z0, z1, t] = [shape.acoustic ? 0.14 : 0.095, n1 + 0.03, f + 0.02, zn + 0.004, 0.0014 - i * 0.0001];
      const c6 = col(i < 3 ? 0xc8a468 : 0xd8dade, 0.6);
      strings.tri([a - t, y0, z0], [a + t, y0, z0], [b + t, y1, z1], c6);
      strings.tri([a - t, y0, z0], [b + t, y1, z1], [b - t, y1, z1], c6);
    }
    strings.put(k);
  });
}
