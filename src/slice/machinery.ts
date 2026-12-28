import * as THREE from 'three';
import type { Kit, V3 } from './kit';

/**
 * What the player's rides (`playerRides.ts`) are made of: butted tubes, turned parts, hulls, sprockets, chain, brake discs,
 * tyres. Every surface carries its own normals and its faces are turned to agree with them. Axles run along x, nose towards -z.
 */
const v = (p: V3): THREE.Vector3 => new THREE.Vector3(...p);

/** How many sides and steps things are given, to the full number. */
let fineness = 1;
/** Whatever `build` makes comes out plainer: for rides that are looked at in passing. */
export function plainer(build: () => void): void {
  const was = fineness;
  fineness = 0.42;
  try {
    build();
  } finally {
    fineness = was;
  }
}
const some = (n: number, least: number): number => (fineness === 1 ? n : Math.max(Math.min(n, least), Math.round(n * fineness)));

/** A sheet of `rows` by `cols` points with a normal each, faces turned to agree with the normals. */
function sheet(rows: number, cols: number, at: (i: number, j: number) => { p: THREE.Vector3; n: THREE.Vector3; uv?: readonly [number, number] }): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const P: THREE.Vector3[] = [];
  const N: THREE.Vector3[] = [];
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const o = at(i, j);
      P.push(o.p);
      N.push(o.n.normalize());
      pos.push(o.p.x, o.p.y, o.p.z);
      nor.push(o.n.x, o.n.y, o.n.z);
      uv.push(...(o.uv ?? [j / (cols - 1), i / (rows - 1)]));
    }
  // A corner whose neighbours are all in one place looks the way the row beside it does.
  for (let q = 0; q < N.length; q++) if (N[q]!.lengthSq() < 0.5) {
    const beside = N[q + cols]?.lengthSq() ? N[q + cols]! : N[q - cols]?.lengthSq() ? N[q - cols]! : new THREE.Vector3(0, 1, 0);
    N[q]!.copy(beside);
    nor.splice(q * 3, 3, beside.x, beside.y, beside.z);
  }
  const [e, f] = [new THREE.Vector3(), new THREE.Vector3()];
  const tri = (a: number, b: number, c: number): void => {
    e.subVectors(P[b]!, P[a]!).cross(f.subVectors(P[c]!, P[a]!));
    if (e.lengthSq() < 1e-18) return;
    if (e.dot(N[a]!) + e.dot(N[b]!) + e.dot(N[c]!) >= 0) idx.push(a, b, c);
    else idx.push(a, c, b);
  };
  for (let i = 0; i + 1 < rows; i++)
    for (let j = 0; j + 1 < cols; j++) {
      const a = i * cols + j;
      tri(a, a + 1, a + cols);
      tri(a + 1, a + cols + 1, a + cols);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** Turned on a lathe about the line from `at` along `axis`: `profile` is [radius, metres along]; it starts at the near end and corners of over 35 degrees stay sharp. */
export function turned(k: Kit, mat: string, at: V3, axis: V3, profile: readonly (readonly [number, number])[], color: number, sides = 28): void {
  const n = sides <= 6 ? sides : some(sides, 8);
  const o = v(at);
  const d = v(axis).normalize();
  const u = new THREE.Vector3(0, 1, 0).addScaledVector(d, -d.y);
  if (u.lengthSq() < 1e-4) u.set(0, 0, 1).addScaledVector(d, -d.z);
  u.normalize();
  const w = new THREE.Vector3().crossVectors(d, u);
  const face = profile.slice(1).map((q, i) => {
    const [dr, ds] = [q[0] - profile[i]![0], q[1] - profile[i]![1]];
    const l = Math.hypot(dr, ds) || 1;
    return [ds / l, -dr / l] as const; // (out, along)
  });
  let from = 0;
  for (let i = 1; i <= face.length; i++) {
    const cut = i === face.length || face[i]![0] * face[i - 1]![0] + face[i]![1] * face[i - 1]![1] < 0.82;
    if (!cut) continue;
    const run = profile.slice(from, i + 1);
    const f0 = from;
    k.add(mat, sheet(run.length, n + 1, (r, j) => {
      const a = (j / n) * Math.PI * 2;
      const out = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
      const [A, B] = [face[Math.max(f0, f0 + r - 1)]!, face[Math.min(i - 1, f0 + r)]!];
      return { p: o.clone().addScaledVector(out, run[r]![0]).addScaledVector(d, run[r]![1]), n: out.clone().multiplyScalar(A[0] + B[0]).addScaledVector(d, A[1] + B[1]) };
    }), color);
    from = i;
  }
}

/** A tube through points, `half(t)` its half width across x and half height there: butted, tapered or flattened. `lid`: closed ends. */
export function tube(k: Kit, mat: string, pts: readonly V3[], half: number | ((t: number) => readonly [number, number]), color: number, sides = 16, steps = 0, lid = true): void {
  const n = some(sides, 6);
  const c = pts.length === 2 ? new THREE.LineCurve3(v(pts[0]!), v(pts[1]!)) : new THREE.CatmullRomCurve3(pts.map(v), false, 'centripetal');
  const m = pts.length === 2 && typeof half === 'number' ? 1 : some(steps || (pts.length === 2 ? 8 : pts.length * 7), 4);
  const H = typeof half === 'number' ? () => [half, half] as const : half;
  const X = new THREE.Vector3(1, 0, 0);
  const row = (t: number): { p: THREE.Vector3; x: THREE.Vector3; y: THREE.Vector3 } => {
    const T = c.getTangentAt(t);
    const x = (Math.abs(T.x) > 0.9 ? new THREE.Vector3(0, 0, 1) : X.clone()).addScaledVector(T, -(Math.abs(T.x) > 0.9 ? T.z : T.x)).normalize();
    return { p: c.getPointAt(t), x, y: new THREE.Vector3().crossVectors(T, x) };
  };
  const rows = Array.from({ length: m + 1 }, (_, i) => row(i / m));
  k.add(mat, sheet(m + 1, n + 1, (i, j) => {
    const a = (j / n) * Math.PI * 2;
    const [rx, ry] = H(i / m);
    const r = rows[i]!;
    return { p: r.p.clone().addScaledVector(r.x, Math.cos(a) * rx).addScaledVector(r.y, Math.sin(a) * ry), n: r.x.clone().multiplyScalar(Math.cos(a) / rx).addScaledVector(r.y, Math.sin(a) / ry) };
  }), color);
  if (lid) for (const i of [0, m]) {
    const [rx, ry] = H(i / m);
    const r = rows[i]!;
    const out = c.getTangentAt(i / m).multiplyScalar(i ? 1 : -1);
    k.add(mat, sheet(2, n + 1, (q, j) => {
      const a = (j / n) * Math.PI * 2;
      return { p: r.p.clone().addScaledVector(r.x, Math.cos(a) * rx * q).addScaledVector(r.y, Math.sin(a) * ry * q), n: out.clone() };
    }), color);
  }
}

/** A cable or a wire: round, thin. */
export function cable(k: Kit, mat: string, pts: readonly V3[], r: number, color: number, n = 6): void {
  k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v), false, 'centripetal'), some(pts.length * 8, pts.length * 3), r, some(n, 4)), color);
}

/** Ring of a hull: where along z, half width, foot, top, and how square (2 round, more is squarer). */
export type Ring = readonly [z: number, w: number, y0: number, y1: number, p?: number];
/** Smooth interpolation through values at places (Catmull-Rom on uneven steps, no overshoot at the ends). */
export function through(at: readonly number[], val: readonly number[], x: number): number {
  if (x <= at[0]!) return val[0]!;
  const e = at.length - 1;
  if (x >= at[e]!) return val[e]!;
  let i = 0;
  while (x > at[i + 1]!) i++;
  const h = at[i + 1]! - at[i]!;
  const t = (x - at[i]!) / h;
  const s = (q: number): number => {
    if (q === 0 || q === e) return 0;
    const [l, r] = [(val[q]! - val[q - 1]!) / (at[q]! - at[q - 1]!), (val[q + 1]! - val[q]!) / (at[q + 1]! - at[q]!)];
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  };
  const end = (q: number, inner: number): number => (q === 0 || q === e ? 1.5 * ((val[i + 1]! - val[i]!) / h) - inner / 2 : inner);
  const [a, b] = [s(i), s(i + 1)];
  const [m0, m1] = [end(i, b), end(i + 1, a)];
  const [t2, t3] = [t * t, t * t * t];
  return (2 * t3 - 3 * t2 + 1) * val[i]! + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * val[i + 1]! + (t3 - t2) * h * m1;
}

/** A smooth body through rings along z, rounded off at both ends (`nose`, m). */
export function hull(k: Kit, mat: string, rings: readonly Ring[], color: number, sides = 32, long = 36, nose = 0.02): void {
  const [n, steps] = [some(sides, 12), some(long, 8)];
  const z = rings.map((r) => r[0]);
  // (Taken a little to either side as well: polish shows every change of bend.)
  const soft = ((z.at(-1)! - z[0]!) / (z.length - 1)) * 0.55;
  const f = (i: 1 | 2 | 3 | 4) => (q: number): number => {
    const val = rings.map((r) => r[i] ?? 2.6);
    const w = Math.min(soft, q - z[0]!, z.at(-1)! - q);
    if (w <= 0) return through(z, val, q);
    let sum = 0;
    for (const [d, by] of [[-1, 1], [-0.75, 2], [-0.5, 3], [-0.25, 4], [0, 4], [0.25, 4], [0.5, 3], [0.75, 2], [1, 1]] as const) sum += by * through(z, val, q + d * w);
    return sum / 24;
  };
  const [W, A, B, E] = [f(1), f(2), f(3), f(4)];
  const [z0, z1] = [z[0]!, z.at(-1)!];
  // Rows close together at the ends, where it rounds off.
  const cap = some(6, 3);
  const rows: [number, number][] = [];
  for (let i = 0; i <= cap; i++) { const a = (i / cap) * (Math.PI / 2); rows.push([z0 - Math.cos(a) * nose, Math.sin(a)]); }
  for (let i = 1; i < steps; i++) rows.push([z0 + ((z1 - z0) * i) / steps, 1]);
  for (let i = cap; i >= 0; i--) { const a = (i / cap) * (Math.PI / 2); rows.push([z1 + Math.cos(a) * nose, Math.sin(a)]); }
  const point = (i: number, j: number): THREE.Vector3 => {
    const [q, s] = rows[i]!;
    const a = (j / n) * Math.PI * 2;
    const [c, d] = [Math.cos(a), Math.sin(a)];
    const e = 2 / E(q);
    const [lo, hi] = [A(q), B(q)];
    const shy = Math.max(0, 1 - ((1 - s) * nose * 1.2) / Math.max(0.001, Math.min(W(q), (hi - lo) / 2)));
    return new THREE.Vector3(W(q) * shy * (s ? 1 : 0) * Math.sign(c) * Math.abs(c) ** e, (lo + hi) / 2 + ((hi - lo) / 2) * shy * (s ? 1 : 0) * Math.sign(d) * Math.abs(d) ** e, q);
  };
  const R = rows.length;
  const P = Array.from({ length: R }, (_, i) => Array.from({ length: n + 1 }, (_, j) => point(i, j % n)));
  k.add(mat, sheet(R, n + 1, (i, j) => {
    const p = P[i]![j]!;
    if (i === 0 || i === R - 1) return { p: p.clone(), n: new THREE.Vector3(0, 0, i ? 1 : -1) };
    const along = P[i + 1]![j]!.clone().sub(P[i - 1]![j]!);
    const round = P[i]![(j + 1) % n]!.clone().sub(P[i]![(j + n - 1) % n]!);
    const N = along.cross(round);
    const mid = new THREE.Vector3(0, (A(rows[i]![0]) + B(rows[i]![0])) / 2, p.z);
    if (N.dot(p.clone().sub(mid)) < 0) N.negate();
    return { p: p.clone(), n: N, uv: [p.z, j / n] };
  }), color);
}

/** A flat plate across x, `thick`, its middle at `x`: outline and holes in [z, y]. */
export function plate(k: Kit, mat: string, x: number, outline: readonly (readonly [number, number])[], thick: number, color: number, holes: readonly (readonly (readonly [number, number])[])[] = [], bevel = 0): void {
  const s = new THREE.Shape(outline.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([z, y]) => new THREE.Vector2(z, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth: thick - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
  k.add(mat, g.rotateY(-Math.PI / 2).translate(x + thick / 2 - bevel, 0, 0), color);
}
/** A ring of points round (z, y). */
export const round = (z: number, y: number, r: number, n = 20, from = 0): [number, number][] => Array.from({ length: n }, (_, i) => [z + Math.cos(from + (i / n) * Math.PI * 2) * r, y + Math.sin(from + (i / n) * Math.PI * 2) * r]);

/** A toothed wheel about x with a hole in the middle and windows between its arms. */
export function sprocket(k: Kit, mat: string, x: number, y: number, z: number, teeth: number, r: number, thick: number, color: number, arms = 5, hole = 0.3): void {
  if (fineness < 1) return void plate(k, mat, x, round(z, y, r, 16), thick, color, [round(z, y, r * 0.4, 8)]);
  const edge: [number, number][] = [];
  for (let i = 0; i < teeth; i++) for (const [q, h] of [[0.08, 1.045], [0.3, 1.045], [0.5, 0.965], [0.88, 0.965]] as const) {
    const a = ((i + q) / teeth) * Math.PI * 2;
    edge.push([z + Math.cos(a) * r * h, y + Math.sin(a) * r * h]);
  }
  const windows = Array.from({ length: arms }, (_, i) => {
    const a = (i / arms) * Math.PI * 2;
    const half = (Math.PI / arms) * 0.72;
    const arc = (rr: number, way: number, h: number): [number, number][] => Array.from({ length: 7 }, (_, q) => { const b = a + way * (-h + (2 * h * q) / 6); return [z + Math.cos(b) * rr, y + Math.sin(b) * rr]; });
    return [...arc(r * 0.84, 1, half), ...arc(r * (hole + 0.16), -1, half * 0.6)];
  });
  plate(k, mat, x, edge, thick, color, [round(z, y, r * hole * 0.6, 16), ...windows]);
}

/** Where the pins of a chain are, [y, z], round two wheels ([y, z, r] each; the first is the one in front). */
export function chainLoop(a: V3, b: V3, pitch: number): [number, number][] {
  const [dy, dz] = [b[0] - a[0], b[1] - a[1]];
  const l = Math.hypot(dy, dz);
  const way = Math.atan2(dy, dz);
  const lean = Math.acos((a[2] - b[2]) / l);
  const P: [number, number][] = [];
  const arc = (c: V3, from: number, to: number): void => { for (let i = 0; i <= 40; i++) { const q = from + ((to - from) * i) / 40; P.push([c[0] + Math.sin(q) * c[2], c[1] + Math.cos(q) * c[2]]); } };
  arc(a, way + lean, way + Math.PI * 2 - lean);
  arc(b, way - lean, way + lean);
  const len = P.map((p, i) => Math.hypot(P[(i + 1) % P.length]![0] - p[0], P[(i + 1) % P.length]![1] - p[1]));
  const all = len.reduce((s, q) => s + q, 0);
  const n = Math.round(all / pitch / 2) * 2;
  const out: [number, number][] = [];
  let [i, s] = [0, 0];
  for (let q = 0; q < n; q++) {
    const want = (q / n) * all;
    while (s + len[i]! < want) s += len[i++]!;
    const t = len[i]! ? (want - s) / len[i]! : 0;
    const [p, r] = [P[i]!, P[(i + 1) % P.length]!];
    out.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]);
  }
  return out;
}
/** A roller chain: plates in and out by turns, a roller at each pin. */
export function chain(k: Kit, mat: string, x: number, pins: readonly (readonly [number, number])[], color: number, high = 0.0085, wide = 0.0042): void {
  // (Plain: a dark band where it runs.)
  if (fineness < 1) {
    const few = pins.filter((_, i) => i % 6 === 0);
    few.forEach((p, i) => { const q = few[(i + 1) % few.length]!; k.rod(mat, [x, p[0], p[1]], [x, q[0], q[1]], high * 0.4, color, 4, true); });
    return;
  }
  pins.forEach((p, i) => {
    const q = pins[(i + 1) % pins.length]!;
    const [y, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const a = Math.atan2(q[0] - p[0], q[1] - p[1]);
    for (const s of [-1, 1]) k.add(mat, new THREE.BoxGeometry(0.0013, high * (i % 2 ? 1 : 0.88), l + high * 0.75).rotateX(-a).translate(x + s * (i % 2 ? wide : wide * 0.68), y, z), color);
    k.add(mat, new THREE.CylinderGeometry(high * 0.34, high * 0.34, wide * 2.3, 6).rotateZ(Math.PI / 2).translate(x, p[0], p[1]), 0x8d9096);
  });
}

/** A brake disc about x: a drilled band on thin arms. */
export function rotor(k: Kit, x: number, y: number, z: number, r: number, inner: number, holes: number, color: number, thick = 0.002): void {
  const drilled = Array.from({ length: fineness < 1 ? 0 : holes }, (_, i) => {
    const a = (i / holes) * Math.PI * 2;
    const rr = inner + (r - inner) * (0.28 + 0.22 * (i % 3));
    return round(z + Math.cos(a) * rr, y + Math.sin(a) * rr, (r - inner) * 0.13, 7);
  });
  plate(k, 'alloy', x, round(z, y, r, some(60, 24)), thick, color, [round(z, y, inner, some(40, 16)), ...drilled]);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    k.rod('blackened', [x, y + Math.sin(a) * inner * 0.32, z + Math.cos(a) * inner * 0.32], [x, y + Math.sin(a + 0.45) * inner * 1.03, z + Math.cos(a + 0.45) * inner * 1.03], thick * 1.6, 0x3a3c40, 5);
  }
}
/** A hexagon bolt head, facing `s` along x. */
export const bolt = (k: Kit, x: number, y: number, z: number, r = 0.006, s = 1, color = 0xb4b7bc): void => {
  if (fineness === 1) k.add('alloy', new THREE.CylinderGeometry(r, r, r * 0.9, 6).toNonIndexed().rotateZ(Math.PI / 2).translate(x + s * r * 0.45, y, z), color);
};

/** Mudguard over a wheel about (y, z): a domed strip with a rolled edge, `a0` to `a1` (0 straight back, pi/2 on top). */
export function mudguard(k: Kit, mat: string, y: number, z: number, r: number, half: number, a0: number, a1: number, color: number, dome = 0.35): void {
  const n = some(40, 16);
  const across = some(10, 4);
  const at = (i: number, j: number): THREE.Vector3 => {
    const a = a0 + ((a1 - a0) * i) / n;
    const b = ((j / across) * 2 - 1) * 1.35;
    const rr = r - half * dome * (1 - Math.cos(b)) * 1.6;
    return new THREE.Vector3((Math.sin(b) / Math.sin(1.35)) * half, y + Math.sin(a) * rr, z + Math.cos(a) * rr);
  };
  k.add(mat, sheet(n + 1, across + 1, (i, j) => {
    const p = at(i, j);
    const N = at(Math.min(n, i + 1), j).sub(at(Math.max(0, i - 1), j)).cross(at(i, Math.min(across, j + 1)).sub(at(i, Math.max(0, j - 1))));
    if (N.dot(p.clone().sub(new THREE.Vector3(0, y, z))) < 0) N.negate();
    return { p, n: N };
  }), color);
  for (const j of [0, across]) k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at((i / 12) * n, j))), some(36, 16), 0.0025, some(5, 3)), color);
}

/** A tyre about x: `r` to the tread, `t` its half width; `tread` rows of blocks round it. */
export function tyre(k: Kit, r: number, t: number, color: number, wall = color, tread: 'slick' | 'road' | 'block' = 'road'): void {
  const deep = tread === 'slick' || fineness < 1 ? 0 : tread === 'road' ? 0.0022 : 0.005;
  const R = r - deep;
  const p: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = -0.62 + (i / 12) * (Math.PI + 1.24);
    p.push([R - t + Math.sin(a) * t, -Math.cos(a) * t]);
  }
  turned(k, 'rubber', [0, 0, 0], [1, 0, 0], p.slice(0, 5), wall, 64);
  turned(k, 'rubber', [0, 0, 0], [1, 0, 0], p.slice(4, 9), color, 64);
  turned(k, 'rubber', [0, 0, 0], [1, 0, 0], p.slice(8), wall, 64);
  if (!deep) return;
  const [n, rows, long] = tread === 'road' ? [72, [-0.45, 0.45], 0.62] : [48, [-0.8, 0, 0.8], 0.6];
  for (const q of rows) for (let i = 0; i < n; i++) {
    const a = ((i + (q ? 0 : 0.5) + (q > 0 && tread === 'road' ? 0.5 : 0)) / n) * Math.PI * 2;
    const b = Math.asin(q);
    const g = new THREE.BoxGeometry(t * (tread === 'road' ? 0.5 : 0.56), deep * 2, ((Math.PI * 2 * r) / n) * long);
    if (tread === 'road') g.rotateY(q > 0 ? 0.55 : -0.55);
    g.translate(0, t, 0).rotateZ(-b).translate(0, R - t, 0).rotateX(a);
    k.add('rubber', g, color);
  }
}

/** Laced spokes about x, from hub flanges `out` apart and `hub` in radius to the rim at `rim`. */
export function spokes(k: Kit, all: number, hub: number, out: number, rim: number, r: number, color: number, lace = 0.5): void {
  const n = fineness < 1 ? all / 2 : all;
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1 : -1;
    const a = (i / n) * Math.PI * 2;
    const b = a + (Math.floor(i / 2) % 2 ? 1 : -1) * lace;
    const to: V3 = [0, Math.sin(a) * rim, Math.cos(a) * rim];
    const from: V3 = [s * out, Math.sin(b) * hub, Math.cos(b) * hub];
    k.rod('alloy', from, to, r, color, fineness < 1 ? 3 : 4, true);
    if (fineness < 1) continue;
    const e = 1 - 0.013 / (rim - hub);
    k.rod('alloy', [from[0] * (1 - e), from[1] + (to[1] - from[1]) * e, from[2] + (to[2] - from[2]) * e], to, r * 1.9, 0xc8a850, 5, true);
  }
}

/** A coil spring from a to b. */
export function coil(k: Kit, mat: string, a: V3, b: V3, r: number, turns: number, wire: number, color: number): void {
  const A = v(a);
  const d = v(b).sub(A);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  const pts = Array.from({ length: turns * 10 + 1 }, (_, i) => {
    const w = (i / 10) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(w) * r, (i / (turns * 10)) * len, Math.sin(w) * r).applyQuaternion(q).add(A);
  });
  k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), some(turns * 14, turns * 8), wire, some(6, 3)), color);
}
/** A round lamp looking along -z: bucket, bezel, reflector's dish and lens. */
export function headlight(k: Kit, x: number, y: number, z: number, r: number, deep: number, shell: number, mat = 'chrome'): void {
  turned(k, mat, [x, y, z + deep], [0, 0, -1], [[0, 0], [r * 0.35, deep * 0.03], [r * 0.7, deep * 0.2], [r * 0.93, deep * 0.55], [r, deep * 0.98]], shell, 32);
  turned(k, 'chrome', [x, y, z], [0, 0, -1], [[r, 0], [r * 1.08, 0.002], [r * 1.1, r * 0.1], [r * 1.02, r * 0.2], [r * 0.95, r * 0.17]], 0xd8dbde, 32);
  k.add('headlamp', new THREE.SphereGeometry(r * 0.97, 28, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(1, 1, 0.24).translate(x, y, z - r * 0.08), 0xffffff);
}
