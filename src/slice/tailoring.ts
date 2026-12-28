import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
import { falls, type Ring } from './mannequin';

/**
 * GFX-MAP, step 649: how a dummy's clothes are made. Its coats were smooth shells with two flaps and three buttons on them.
 * Now they are cut: lapels over a shirt and a tie, two rows of buttons, or a belt with a buckle; a frock falls in pleats from a
 * sash; a shirt has a collar. All of it lies on the body it is given (`Ring`s from the neck down) and follows it.
 */
const TIES = [0x7a1f2a, 0xc89a34, 0x24406a, 0x3a6a4a, 0xb8a8c8, 0x1c1c20];
const PALE = 0xf0ebe0;
type P2 = readonly [x: number, y: number];

/** The front of a body: how far forward it is at (x, y). */
function frontOf(body: readonly Ring[]): (x: number, y: number) => number {
  return (x, y) => {
    let i = 1;
    while (i < body.length - 1 && body[i]![1] > y) i++;
    const [[, y0, z0, w0, d0], [, y1, z1, w1, d1]] = [body[i - 1]!, body[i]!];
    const t = Math.min(1, Math.max(0, (y0 - y) / Math.max(1e-6, y0 - y1)));
    const [z, w, d] = [z0 + (z1 - z0) * t, w0 + (w1 - w0) * t, d0 + (d1 - d0) * t];
    return z + d * Math.sqrt(Math.max(0.05, 1 - (x / w) ** 2));
  };
}

/** The part of an outline over (`way` 1) or under (-1) a level line. */
function cutAt(at: readonly P2[], y: number, way: number): P2[] {
  const out: P2[] = [];
  at.forEach((p, i) => {
    const q = at[(i + 1) % at.length]!;
    const [d, e] = [(p[1] - y) * way, (q[1] - y) * way];
    if (d >= 0) out.push(p);
    if ((d > 1e-6 && e < -1e-6) || (d < -1e-6 && e > 1e-6)) out.push([p[0] + ((q[0] - p[0]) * d) / (d - e), y]);
  });
  return Math.max(...out.map((p) => Math.abs(p[1] - y)), 0) < 1e-4 ? [] : out;
}

/** Which way a coat is cut: 0 one row of buttons, 1 two, 2 a belt. */
export const cutOf = (top: number, pose: number): number => (((top >> 3) ^ (top >> 13)) + pose) % 3;

/** What is laid on a coat (its hem at `hem`), a frock or a shirt. */
export function tailored(k: Kit, body: readonly Ring[], dress: { top: number; pose: number; hem: number; kind: 'coat' | 'shirt' | 'frock'; skin?: number }): void {
  const { top, pose, hem, kind, skin = PALE } = dress;
  const z = frontOf(body);
  const o = new Faces();
  // Lit as the body under it is.
  const tone = (x: number, c: number, by: number): THREE.Color => col(c, by * falls(new THREE.Vector3(x * 4.6, 0.12, 0.9).normalize()));
  const flat = (at: readonly P2[], lift: number, c: number, by = 1): void => {
    // Cut where the body bends, or it would sink into the chest.
    let rest = at;
    for (const [, bend] of body.slice(1, -1)) {
      // (Under a coat's collar it does not show.)
      if (bend > 1.45 && kind !== 'frock') continue;
      const [over, below] = [cutAt(rest, bend, 1), cutAt(rest, bend, -1)];
      if (over.length < 3 || below.length < 3) continue;
      lay(over, lift, c, by);
      rest = below;
    }
    lay(rest, lift, c, by);
  };
  const lay = (at: readonly P2[], lift: number, c: number, by: number): void => {
    const p = at.map(([x, y]) => [x, y, z(x, y) + lift]);
    for (let i = 2; i < p.length; i++) {
      // (Anticlockwise from the front, whichever side it is on.)
      const [a, b, d] = [p[0]!, p[i - 1]!, p[i]!];
      const turn = (b[0]! - a[0]!) * (d[1]! - a[1]!) - (b[1]! - a[1]!) * (d[0]! - a[0]!);
      const three = turn > 0 ? [a, b, d] : [a, d, b];
      o.tri(three[0]!, three[1]!, three[2]!, ...three.map((q) => tone(q[0]!, c, by)));
    }
  };
  const button = (x: number, y: number, c = 0x1a1818): void => flat([[x - 0.012, y], [x, y - 0.012], [x + 0.012, y], [x, y + 0.012]], 0.012, c, 1);
  const deep = col(top, 0.62).getHex();
  if (kind === 'frock') {
    // Cut low at the neck.
    flat([[-0.055, 1.5], [0.055, 1.5], [0, 1.385]], 0.007, skin, 0.92);
    o.put(k);
    return;
  }
  if (kind === 'shirt') {
    // A collar's two points.
    for (const s of [-1, 1]) flat([[s * 0.006, 1.492], [s * 0.05, 1.5], [s * 0.066, 1.452], [s * 0.036, 1.432]], 0.012, top, 1.22);
    o.put(k);
    return;
  }
  const cut = cutOf(top, pose);
  const low = cut === 1 ? 1.2 : 1.14;
  const tie = TIES[((top >> 5) + pose) % TIES.length]!;
  // In the opening a shirt, and a tie down it.
  flat([[-0.055, 1.488], [0.055, 1.488], [0.05, 1.36], [0, low], [-0.05, 1.36]], 0.005, PALE, 0.9);
  flat([[-0.015, 1.467], [0.015, 1.467], [0.01, 1.426], [-0.01, 1.426]], 0.013, tie, 0.85);
  flat([[-0.01, 1.425], [0.01, 1.425], [0.02, low + 0.07], [-0.02, low + 0.07]], 0.011, tie);
  const wide = cut === 1 ? 0.125 : cut === 2 ? 0.115 : 0.1;
  for (const s of [-1, 1]) {
    // The collar behind, the lapel with its notch, and the shadow along its edge.
    flat([[s * 0.05, 1.5], [s * 0.085, 1.478], [s * (wide - 0.008), 1.408], [s * 0.066, 1.402]], 0.013, top, 0.86);
    flat([[0, low - 0.016], [s * wide * 0.8, 1.262], [s * (wide + 0.008), 1.355], [s * (wide + 0.008), 1.392]], 0.008, deep, 0.7);
    flat([[s * 0.06, 1.392], [s * 0.044, 1.36], [0, low], [s * wide * 0.72, 1.27], [s * wide, 1.36], [s * wide, 1.385]], 0.013, top, 1.18);
    // A pocket's flap on either hip.
    if (!cut) flat([[s * 0.075, 0.955], [s * 0.147, 0.946], [s * 0.149, 0.906], [s * 0.076, 0.915]], 0.008, top, 0.74);
  }
  // Where it is closed, down to the hem.
  const edge = cut === 1 ? 0.062 : 0.012;
  flat([[edge, low - 0.01], [edge + 0.007, low - 0.01], [edge + 0.007, hem + 0.02], [edge, hem + 0.02]], 0.007, deep, 0.75);
  if (cut === 1) for (const s of [-1, 1]) for (let i = 0; i < 2; i++) button(s * 0.052, 1.12 - i * 0.13, 0xb8924a);
  else if (cut === 0) for (let i = 0; i < 3; i++) button(0, low - 0.035 - i * 0.12);
  else {
    // The belt from side to side, a hand's breadth over the hips, and its buckle.
    const at = (a: number, y: number): number[] => {
      const [, , cz, w, d] = body.find((r) => r[1] < 1.13)!;
      return [Math.cos(a) * (w + 0.012), y, cz + Math.sin(a) * (d + 0.012)];
    };
    for (let i = 0; i < 5; i++) {
      const [a, b] = [(i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2];
      const by = [a, b].map((t) => col(deep, falls(new THREE.Vector3(Math.cos(t), 0, Math.sin(t)))));
      o.tri(at(a, 1.098), at(a, 1.142), at(b, 1.142), by[0]!, by[0]!, by[1]!);
      o.tri(at(a, 1.098), at(b, 1.142), at(b, 1.098), by[0]!, by[1]!, by[1]!);
    }
    flat([[-0.024, 1.092], [0.024, 1.092], [0.024, 1.148], [-0.024, 1.148]], 0.018, 0xb8924a);
    flat([[-0.012, 1.106], [0.012, 1.106], [0.012, 1.134], [-0.012, 1.134]], 0.021, deep);
  }
  o.put(k);
}

/** A skirt from the waist to its hem, in pleats that open as they fall, and a sash with its ends hanging. */
export function pleated(k: Kit, waist: number, hem: number, wide: number, top: number, look: number): void {
  const o = new Faces();
  const n = k.lean ? 16 : 40;
  const rows = [[waist + 0.03, 0.134, 0.099], [waist - 0.045, 0.142, 0.104], [waist - (waist - hem) * 0.5, 0.205 * wide, 0.155 * wide], [hem, 0.27 * wide, 0.205 * wide]] as const;
  const at = (i: number, j: number): number[] => {
    const [y, w, d] = rows[j]!;
    const a = (i / n) * Math.PI * 2;
    const out = 1 + (i % 2 ? -0.1 : 0.05) * (j / 3);
    return [Math.cos(a) * w * out, y, 0.004 + Math.sin(a) * d * out];
  };
  // (Its first row is the sash.)
  const sash = col([0x1c1a1c, 0xd8b45a, 0xf0e8dc][look % 3]!, 0.86);
  const tone = (i: number, j: number, c: number | THREE.Color = top): THREE.Color => {
    const a = (i / n) * Math.PI * 2;
    return new THREE.Color(c).multiplyScalar(falls(new THREE.Vector3(Math.cos(a), 0.12, Math.sin(a)).normalize()) * (1 + (i % 2 ? -0.38 : 0.1) * (j / 3)) * (1 - 0.07 * j));
  };
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
    const c = j === 1 ? sash : top;
    o.tri(at(i, j), at(i, j - 1), at(i + 1, j - 1), tone(i, j, c), tone(i, j - 1, c), tone(i + 1, j - 1, c));
    o.tri(at(i, j), at(i + 1, j - 1), at(i + 1, j), tone(i, j, c), tone(i + 1, j - 1, c), tone(i + 1, j, c));
  }
  // It is tied to one side.
  const s = look % 2 ? 1 : -1;
  const [x, z] = [s * 0.06, 0.112];
  for (const [e, l] of [[-0.012, 0.3], [0.022, 0.24]] as const) o.quad(x + e - 0.013, waist - l, x + e + 0.013, waist + 0.01, z + 0.062, sash);
  for (const e of [-1, 1]) o.tri([x, waist + 0.02, z + 0.006], [x + e * 0.05, waist - 0.002, z + 0.004], [x + e * 0.05, waist + 0.045, z + 0.004], sash);
  o.put(k);
}
