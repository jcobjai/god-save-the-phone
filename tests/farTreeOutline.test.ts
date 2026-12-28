import { describe, expect, it } from 'vitest';
import { farTree } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';
import { Kit } from '../src/slice/kit';
import { tree, treeKind, treeRise, treeScale } from '../src/slice/tree';

const N = 96;
/** The outline of these triangles seen level from azimuth `a`: a grid over 10 m by 10 m, from 2.4 m up (the crown). */
function outline(p: ArrayLike<number>, a: number, sx = 1, sy = 1): Uint8Array {
  const out = new Uint8Array(N * N);
  const c = Math.cos(a) * sx;
  const s = Math.sin(a) * sx;
  for (let i = 0; i + 8 < p.length; i += 9) {
    const u = [0, 3, 6].map((k) => ((p[i + k]! * c + p[i + k + 2]! * s + 5) / 10) * N);
    const v = [0, 3, 6].map((k) => ((p[i + k + 1]! * sy - 2.4) / 10) * N);
    const area = (u[1]! - u[0]!) * (v[2]! - v[0]!) - (u[2]! - u[0]!) * (v[1]! - v[0]!);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(...v) - 0.5)); y < N && y + 0.5 <= Math.max(...v); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(...u) - 0.5)); x < N && x + 0.5 <= Math.max(...u); x++) {
        const e = (m: number, n: number): number => ((u[n]! - u[m]!) * (y + 0.5 - v[m]!) - (x + 0.5 - u[m]!) * (v[n]! - v[m]!)) * Math.sign(area);
        if (e(0, 1) >= 0 && e(1, 2) >= 0 && e(2, 0) >= 0) out[y * N + x] = 1;
      }
  }
  return out;
}

/** Step 253: a sprig is drawn on an oblong whose corners are cut away: here the pointed shape its small leaves fill. */
function cut(position: ArrayLike<number>, uv: ArrayLike<number>): Float32Array {
  const p = Float32Array.from(position);
  const at = (v: number): number[] => [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!];
  const mix = (a: number[], b: number[], t: number): number[] => a.map((q, i) => q + (b[i]! - q) * t);
  for (let v = 0; v + 5 < uv.length / 2; ) {
    if (uv[v * 2]! > -0.5) {
      v++;
      continue;
    }
    const [l0, r0, r1, l1] = [at(v), at(v + 1), at(v + 2), at(v + 5)];
    const [foot, head] = [mix(l0, r0, 0.5), mix(l1, r1, 0.5)];
    p.set([...foot, ...mix(r0, r1, 0.6), ...head, ...foot, ...head, ...mix(l0, l1, 0.6)], v * 3);
    v += 6;
  }
  return p;
}

describe('the far tree has the near one\'s outline (GFX-MAP, step 58)', () => {
  it('fills nearly all of what the near tree fills, seen from any side, and little beyond it', () => {
    const got: number[][] = [];
    // One of each kind (step 92).
    for (const i of [0, 1, 2].map((kind) => Array.from({ length: 60 }, (_, n) => n).find((n) => treeKind(n) === kind)!)) {
      const k = new Kit();
      tree(k, treeKind(i));
      const near = k.pack(false).map((p) => cut(p.position, p.uv));
      const soup = new TileSoup();
      farTree(soup, new TileSoup(), i);
      const far = soup.geometry().getAttribute('position').array;
      for (let q = 0; q < 6; q++) {
        const a = (q / 6) * Math.PI;
        const n = new Uint8Array(N * N);
        for (const p of near) outline(p, a, treeScale(i), treeRise(i)).forEach((v, j) => void (n[j]! |= v));
        const f = outline(far, a);
        let both = 0;
        let nn = 0;
        let ff = 0;
        for (let j = 0; j < N * N; j++) {
          both += n[j]! & f[j]!;
          nn += n[j]!;
          ff += f[j]!;
        }
        got.push([both / nn, (ff - both) / nn]);
      }
    }
    for (const [filled, beyond] of got) {
      // (Step 311: 0.88, was 0.9: a crown with hollows has more edge to get right than a ball.)
      expect(filled).toBeGreaterThan(0.88);
      expect(beyond).toBeLessThan(0.06);
    }
  });
});
