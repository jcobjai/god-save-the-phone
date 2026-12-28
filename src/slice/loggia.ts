import * as THREE from 'three';
import { GFX } from '../config';
import type { Underside } from '../map/undersides';
import { isPost } from './behind';
import { Kit, wallFrame } from './kit';
import type { MergePlan } from './merge';
import { inRing } from './over';
import type { Piece } from './signature';

/**
 * GFX-MAP, step 502: where storeys stand out over the pavement on a row of posts, an arcade of stone: a square pier round
 * each post, a round arch from each to the next, and wall over the arches up to the storey. Its posts are what is solid.
 */
type XZ = readonly [number, number];
interface Volume {
  y0: number;
  y1: number;
  ring: readonly number[];
}
export interface Arcade {
  /** The underside over it (m), and its posts in order. */
  y: number;
  at: readonly XZ[];
}

const STONE = 0xe4dac4;
const SHADE = 0xcfc3a8;

/** How far (x, z) is outside them, at most: true within `d`. */
function near(tris: Underside['tris'], [x, z]: XZ, d: number): boolean {
  return tris.some((t) => {
    if (inRing(t.flat(), x, z)) return true;
    return t.some((a, i) => {
      const b = t[(i + 1) % 3]!;
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const s = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - a[0] - dx * s, z - a[1] - dz * s) < d;
    });
  });
}

/** The rows of posts under each of these, with open ground on both sides. */
export function rowsOf(all: readonly Underside[], walls: readonly Volume[]): Arcade[] {
  const A = GFX.loggia;
  const low = walls.filter((w) => w.y0 <= 1 && w.y1 >= 2.5);
  const posts = low.filter((w) => isPost(w, GFX.behind)).map((w) => {
    const n = w.ring.length / 2;
    let [x, z] = [0, 0];
    for (let i = 0; i < n; i++) [x, z] = [x + w.ring[i * 2]! / n, z + w.ring[i * 2 + 1]! / n];
    return { at: [x, z] as XZ, top: w.y1 };
  });
  const houses = low.filter((w) => !isPost(w, GFX.behind));
  const inside = (x: number, z: number): boolean => houses.some((w) => inRing(w.ring, x, z));
  /** From one to the next, nothing before or behind the opening. */
  const open = (a: XZ, b: XZ): boolean => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [nx, nz] = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
    return [0.25, 0.5, 0.75].every((t) => [-A.clear, 0, A.clear].every((d) => !inside(a[0] + (b[0] - a[0]) * t + nx * d, a[1] + (b[1] - a[1]) * t + nz * d)));
  };
  return all.flatMap((u): Arcade[] => {
    const left: XZ[] = [];
    for (const p of posts) if (p.top > u.y - 0.5 && near(u.tris, p.at, 0.7) && !left.some((q) => Math.hypot(q[0] - p.at[0], q[1] - p.at[1]) < A.apart)) left.push(p.at);
    const out: Arcade[] = [];
    const link = (p: XZ): XZ | undefined => {
      const d = (q: XZ): number => Math.hypot(q[0] - p[0], q[1] - p[1]);
      return left.filter((q) => d(q) <= A.most && open(p, q)).sort((a, b) => d(a) - d(b))[0];
    };
    while (left.length) {
      const row: XZ[] = [left.shift()!];
      for (const end of [false, true])
        for (let next = link(end ? row[0]! : row.at(-1)!); next; next = link(end ? row[0]! : row.at(-1)!)) {
          left.splice(left.indexOf(next), 1);
          if (end) row.unshift(next);
          else row.push(next);
        }
      if (row.length >= 3) out.push({ y: u.y, at: row });
    }
    return out;
  });
}

/** One of them, about (0, 0). */
export function loggia(k: Kit, { y, at }: Arcade): void {
  const { pier, thick, room, stones } = GFX.loggia;
  const top = y - 0.02;
  const span = (i: number): { spring: number; rx: number; ry: number } => {
    const [a, b] = [at[i]!, at[i + 1]!];
    const rx = (Math.hypot(b[0] - a[0], b[1] - a[1]) - pier) / 2;
    const ry = Math.min(rx, top - 0.42 - (room - 0.7));
    return { spring: top - 0.42 - ry, rx, ry };
  };
  for (const [i, p] of at.entries()) {
    const [a, b] = i ? [at[i - 1]!, p] : [p, at[1]!];
    const impost = Math.min(...[i - 1, i].filter((j) => j >= 0 && j + 1 < at.length).map((j) => span(j).spring));
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    k.at(wallFrame(a, b, 0).frame, () => {
      const x = i ? L : 0;
      k.box('portland', x, 0, 0, pier + 0.16, 0.5, pier + 0.16, SHADE, 0.02);
      // In courses, every joint cut back.
      const n = Math.max(1, Math.round((impost - 0.68) / 0.46));
      const h = (impost - 0.68) / n;
      k.box('portland', x, 0.5, 0, pier - 0.06, impost - 0.5, pier - 0.06, SHADE);
      k.fine(() => { for (let c = 0; c < n; c++) k.box('portland', x, 0.5 + c * h, 0, pier, h - 0.035, pier, STONE, 0.012); });
      k.box('portland', x, impost - 0.18, 0, pier + 0.14, 0.18, pier + 0.14, STONE, 0.015);
      k.box('portland', x, impost, 0, pier - 0.02, top - impost, pier - 0.02, STONE);
    });
  }
  for (let i = 0; i + 1 < at.length; i++) {
    const [a, b] = [at[i]!, at[i + 1]!];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const { spring, rx, ry } = span(i);
    k.at(wallFrame(a, b, 0).frame, () => {
      const arch = (n: number): THREE.Vector2[] => Array.from({ length: n + 1 }, (_, q) => new THREE.Vector2(L / 2 - Math.cos((q / n) * Math.PI) * rx, spring + Math.sin((q / n) * Math.PI) * ry));
      k.twice(true, (lite) => {
        const s = new THREE.Shape([new THREE.Vector2(L / 2 - rx, top), ...arch(lite ? 8 : 20), new THREE.Vector2(L / 2 + rx, top)]);
        k.add('portland', new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2), STONE);
      });
      // The stones of the arch, on both faces, the middle one longer.
      const on = (t: number, out: number): THREE.Vector2 => new THREE.Vector2(L / 2 - Math.cos(t * Math.PI) * (rx + out), spring + Math.sin(t * Math.PI) * (ry + out));
      for (let q = 0; q < stones; q++) {
        const key = q === (stones - 1) / 2;
        const [t0, t1] = [(q + 0.03) / stones, (q + 0.97) / stones];
        const deep = key ? 0.4 : 0.32;
        const w = new THREE.Shape([on(t0, 0.002), on((t0 + t1) / 2, 0.002), on(t1, 0.002), on(t1, deep), on((t0 + t1) / 2, deep), on(t0, deep)]);
        const d = thick + (key ? 0.2 : 0.08);
        k.add('portland', new THREE.ExtrudeGeometry(w, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2), key || q % 2 ? STONE : SHADE);
      }
    });
  }
}

export function buildLoggias(all: readonly Arcade[], kerb: number, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece[] {
  return all.map(({ y, at }) => {
    const [x, z] = [at.reduce((s, p) => s + p[0], 0) / at.length, at.reduce((s, p) => s + p[1], 0) / at.length];
    const k = new Kit();
    loggia(k, { y: y - kerb, at: at.map((p): XZ => [p[0] - x, p[1] - z]) });
    const group = k.build(mats, plan);
    group.position.set(x, kerb, z);
    group.name = 'loggia';
    return { id: 'loggia', x, z, group, see: GFX.loggia.see };
  });
}
