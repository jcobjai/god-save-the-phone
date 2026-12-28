import * as THREE from 'three';
import type { Kit } from './kit';

/**
 * GFX-MAP, step 591: the bracket (ancon) at either end of a shop's board, some eight thousand of them on the two maps. It was three
 * rounded blocks; now it is one scroll, far out above and curled in at the foot, with a raised edge, a leaf down its front
 * and the eye of the curl on its cheeks.
 */
type P2 = readonly [number, number];

/** The front of it from the foot up: [out, up], for one 0.46 out and 0.68 high; `n` steps round the great curl. */
function outline(n: number): P2[] {
  const line: P2[] = [[0.17, 0]];
  const few = Math.max(3, Math.round(n * 0.6));
  for (let i = 0; i <= few; i++) {
    const t = -1.35 + (2.45 * i) / few;
    line.push([0.195 + Math.cos(t) * 0.055, 0.06 + Math.sin(t) * 0.055]);
  }
  line.push([0.203, 0.165], [0.222, 0.27], [0.262, 0.36]);
  for (let i = 0; i <= n; i++) {
    const t = -1.0 + (2.57 * i) / n;
    line.push([0.335 + Math.cos(t) * 0.125, 0.53 + Math.sin(t) * 0.125]);
  }
  line.push([0.3, 0.68]);
  return line;
}

/** Which way each point of it looks, the mean of the two pieces it is between. */
const looks = (l: readonly P2[]): P2[] => l.map((_, i) => {
  const [a, b] = [l[Math.max(0, i - 1)]!, l[Math.min(l.length - 1, i + 1)]!];
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[1] - a[1]) / d, (a[0] - b[0]) / d];
});

/** Its middle at x, its foot at y, its back at z; `w` wide, `h` high, `out` from the wall. */
export function ancon(k: Kit, mat: string, x: number, y: number, z: number, w: number, h: number, out: number, color: number): void {
  const [sx, sz, sy] = [w / 0.34, out / 0.46, h / 0.68];
  // Dark in the waist and under the foot.
  const depth = (p: THREE.Vector3): number => {
    const u = (p.y - y) / h;
    return 0.68 + 0.32 * Math.min(1, Math.abs(u - 0.33) * 2.6) - (u < 0.03 ? 0.2 : 0);
  };
  const strip = (l: readonly P2[], off: number, half: (i: number) => readonly [number, number], c: number, tip = 0): void => {
    const n = looks(l);
    const [pos, nor, uv]: [number[], number[], number[]] = [[], [], []];
    const put = (i: number, s: number): void => {
      const [a, b] = half(i);
      const px = s ? b : a;
      pos.push(x + px, y + (l[i]![1] + n[i]![1] * off) * sy, z + (l[i]![0] + n[i]![0] * off) * sz);
      nor.push(tip, n[i]![1] * Math.sqrt(1 - tip * tip), n[i]![0] * Math.sqrt(1 - tip * tip));
      uv.push(px, l[i]![1]);
    };
    for (let i = 1; i < l.length; i++) for (const [j, s] of [[i - 1, 0], [i - 1, 1], [i, 1], [i - 1, 0], [i, 1], [i, 0]] as const) put(j, s);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    k.add(mat, g, c, depth);
  };
  const cheeks = (l: readonly P2[]): void => {
    const flat = [new THREE.Vector2(0, l[0]![1]), ...l.map(([a, b]) => new THREE.Vector2(a, b)), new THREE.Vector2(0, 0.68)];
    const pos: number[] = [];
    for (const [side, order] of [[-1, [0, 2, 1]], [1, [0, 1, 2]]] as const)
      for (const t of THREE.ShapeUtils.triangulateShape(flat, [])) {
        const q = order.map((i) => flat[t[i]!]!);
        // (Whichever way round they come, they look outward.)
        const turn = (q[1]!.x - q[0]!.x) * (q[2]!.y - q[0]!.y) - (q[2]!.x - q[0]!.x) * (q[1]!.y - q[0]!.y);
        for (const v of (turn < 0) === (side > 0) ? q : [q[0]!, q[2]!, q[1]!]) pos.push(x + (side * w) / 2, y + v.y * sy, z + v.x * sz);
      }
    k.add(mat, new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), color, (p) => depth(p) * 0.92);
  };
  k.twice(true, (lite) => {
    const l = outline(lite ? 4 : 9);
    strip(l, 0, () => [-w / 2, w / 2], color);
    cheeks(l);
  });
  k.fine(() => {
    const l = outline(7);
    const pale = new THREE.Color(color).multiplyScalar(1.14).getHex();
    // An edge down either side of the front.
    for (const s of [-1, 1]) strip(l.slice(3, -1), 0.012, () => (s < 0 ? [-w / 2, -w / 2 + 0.04 * sx] : [w / 2 - 0.04 * sx, w / 2]), pale);
    for (const s of [-1, 1]) strip(l.slice(3, -1), 0.004, () => (s < 0 ? [-w / 2 + 0.04 * sx, -w / 2 + 0.05 * sx] : [w / 2 - 0.05 * sx, w / 2 - 0.04 * sx]), new THREE.Color(color).multiplyScalar(0.45).getHex());
    // A leaf, from under the great curl to the waist, three lobes a side.
    const leaf: P2[] = [[0.205, 0.15], [0.21, 0.2], [0.218, 0.25], [0.238, 0.31], [0.268, 0.37], [0.335 + Math.cos(-0.8) * 0.125, 0.53 + Math.sin(-0.8) * 0.125], [0.335 + Math.cos(-0.35) * 0.125, 0.53 + Math.sin(-0.35) * 0.125], [0.46, 0.53]];
    const wide = [0.004, 0.036, 0.024, 0.062, 0.04, 0.084, 0.054, 0.07].map((u) => u * sx);
    strip(leaf, 0.02, (i) => [-wide[i]!, 0], new THREE.Color(color).multiplyScalar(1.7).getHex(), -0.6);
    strip(leaf, 0.02, (i) => [0, wide[i]!], new THREE.Color(color).multiplyScalar(1.1).getHex(), 0.6);
    // The eye of the curl, on each cheek.
    for (const s of [-1, 1]) k.add(mat, new THREE.CylinderGeometry(0.036 * sy, 0.052 * sy, 0.014, 8).rotateZ((-s * Math.PI) / 2).translate(x + s * (w / 2 + 0.007), y + 0.53 * sy, z + 0.335 * sz), pale);
  });
}
