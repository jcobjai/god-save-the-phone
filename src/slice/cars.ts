import * as THREE from 'three';
import type { Kit, V3 } from './kit';

type P2 = readonly [number, number];
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Smooth curve through [x, y] points (monotone enough for bodywork). */
export function curve(pts: readonly P2[], x: number): number {
  if (x <= pts[0]![0]) return pts[0]![1];
  const last = pts[pts.length - 1]!;
  if (x >= last[0]) return last[1];
  let i = 0;
  while (pts[i + 1]![0] < x) i++;
  const p0 = pts[Math.max(0, i - 1)]!;
  const p1 = pts[i]!;
  const p2 = pts[i + 1]!;
  const p3 = pts[Math.min(pts.length - 1, i + 2)]!;
  const h = p2[0] - p1[0];
  const t = (x - p1[0]) / h;
  const m = (a: P2, b: P2): number => (b[0] - a[0] > 1e-6 ? (b[1] - a[1]) / (b[0] - a[0]) : 0);
  const s = m(p1, p2);
  const lim = (v: number): number => (v * s <= 0 ? 0 : Math.abs(v) > 3 * Math.abs(s) ? 3 * s : v);
  const m1 = i === 0 ? s : lim((m(p0, p1) + s) / 2);
  const m2 = i + 2 >= pts.length ? s : lim((s + m(p2, p3)) / 2);
  const t2 = t * t;
  const t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p1[1] + (t3 - 2 * t2 + t) * h * m1 + (-2 * t3 + 3 * t2) * p2[1] + (t3 - t2) * h * m2;
}

export interface CarSpec {
  length: number;
  half: number;
  wheel: number;
  axles: readonly [number, number];
  sill: number;
  paint: string;
  /** Along the car from nose (0) to tail (length). */
  deck: readonly P2[];
  belt: readonly P2[];
  plan: readonly P2[];
  /** Cabin: windscreen foot and head, rear window head and foot. */
  cabin: { a0: number; a1: number; c1: number; c0: number; roof: readonly P2[]; tuck: number; pillars: readonly number[] };
  doors: readonly number[];
  cab?: boolean;
  plate: string;
  /** Colour of the paintwork itself (white takes a fleet's tint). */
  body?: number;
  /** A van: behind this the body goes up to the roof and the cabin stops. */
  box?: number;
  /** Height of the tail lamps' middle, if not just under the waist. */
  tail?: number;
}

/** What a body is, for things stuck on it afterwards (livery, a roof light). */
export interface CarShape {
  L: number;
  z: (u: number) => number;
  section: (u: number, q: number) => [number, number];
  cut: (u: number, y: number) => number;
  planAt: (u: number) => number;
  roofAt: (u: number) => number;
}

/** Roundish lofted body with true wheel arches, a glazed cabin with seats in it, lamps, wheels and trim. Nose towards -z. */
export function car(k: Kit, c: CarSpec, o: { wheels?: boolean; decor?: (s: CarShape) => void } = {}): void {
  const L = c.length;
  const z = (u: number): number => u - L / 2;
  const arch = c.wheel + 0.07;
  const NZ = 150;
  const NY = 30;
  const paint = c.paint;
  const tone = c.body ?? 0xffffff;
  const stations = Array.from({ length: NZ + 1 }, (_, i) => (i / NZ) * L);

  const planAt = (u: number): number => curve(c.plan, u) * c.half;
  /** Half section from the sill up and over the top to the middle. */
  const section = (u: number, q: number): [number, number] => {
    const w = planAt(u);
    const belt = curve(c.belt, u);
    const deck = Math.max(belt + 0.005, curve(c.deck, u));
    const sill = c.sill + 0.16 * Math.max(0, 1 - u / 0.35) ** 2 + 0.14 * Math.max(0, 1 - (L - u) / 0.35) ** 2;
    if (q < 0.62) {
      const t = q / 0.62;
      const y = lerp(sill, belt, t);
      // Tumblehome at the foot, a soft shoulder line two thirds of the way up, and a crease.
      const bulge = 1 - 0.055 * (1 - t) ** 2.2 - 0.028 * Math.max(0, t - 0.72) * 3.6 + 0.012 * Math.exp(-(((t - 0.66) / 0.06) ** 2));
      return [w * bulge, y];
    }
    const t = (q - 0.62) / 0.38;
    const e = Math.sin((t * Math.PI) / 2);
    const x = w * 0.972 * Math.cos((t * Math.PI) / 2) ** 0.62;
    return [x, lerp(belt, deck, e ** 0.8)];
  };
  const cut = (u: number, y: number): number => {
    let out = y;
    for (const a of c.axles) {
      const d = Math.abs(u - a);
      if (d < arch) out = Math.max(out, c.wheel + Math.sqrt(arch * arch - d * d));
    }
    return out;
  };
  for (const side of [-1, 1]) {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    stations.forEach((u) => {
      for (let j = 0; j <= NY; j++) {
        const [x, y] = section(u, j / NY);
        pos.push(side * x, j / NY < 0.75 ? cut(u, y) : y, z(u));
        uv.push(u, y);
      }
    });
    for (let i = 0; i < NZ; i++)
      for (let j = 0; j < NY; j++) {
        const a = i * (NY + 1) + j;
        const b = a + NY + 1;
        if (side > 0) idx.push(a, a + 1, b, b, a + 1, b + 1);
        else idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.add(paint, g, tone);
    // Close the ends.
    for (const [u, dir] of [[0, -1], [L, 1]] as const) {
      const ring: V3[] = [[0, section(u, 0)[1], z(u) + dir * 0.004]];
      for (let j = 0; j <= NY; j++) {
        const [x, y] = section(u, j / NY);
        ring.push([side * x, y, z(u)]);
      }
      ring.push([0, section(u, 1)[1], z(u)]);
      k.poly(paint, ring, tone);
    }
    // Arch lips and liners.
    for (const a of c.axles) {
      const x = planAt(a);
      const lip = new THREE.TorusGeometry(arch, 0.022, 8, 40, Math.PI).rotateY(Math.PI / 2).translate(side * (x * 0.985), c.wheel, z(a));
      k.add(c.cab ? paint : 'trim', lip, 0x1a1b1d);
      k.add('trim', new THREE.CylinderGeometry(arch, arch, 0.36, 28, 1, true, Math.PI * 0.5, Math.PI).rotateZ(Math.PI / 2).translate(side * (x - 0.2), c.wheel, z(a)), 0x0b0b0c);
    }
    // Shut lines, handles, rubbing strip, mirror.
    for (const d of c.doors) {
      const pts: THREE.Vector3[] = [];
      for (let q = 0.04; q <= 0.6; q += 0.04) {
        const [x, y] = section(d, q);
        pts.push(new THREE.Vector3(side * (x + 0.001), Math.max(y, cut(d, y)), z(d)));
      }
      k.add('trim', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.0055, 4), 0x050505);
    }
    for (const d of c.doors.slice(1)) {
      const [x, y] = section(d - 0.18, 0.5);
      k.box('chrome', side * (x + 0.02), y - 0.015, z(d - 0.18), 0.03, 0.03, 0.2, c.cab ? 0xdddddd : 0x1b1b1d, 0.012);
    }
    const line: THREE.Vector3[] = [];
    for (let u = c.axles[0] + arch + 0.04; u < c.axles[1] - arch - 0.02; u += 0.12) line.push(new THREE.Vector3(side * (section(u, 0.2)[0] + 0.008), section(u, 0.2)[1], z(u)));
    k.add('trim', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 40, 0.02, 6), 0x16171a);
    const mu = c.cabin.a0 + 0.32;
    const [mx, my] = section(mu, 0.62);
    k.rod('trim', [side * mx * 0.98, my + 0.03, z(mu)], [side * (mx + 0.12), my + 0.1, z(mu)], 0.022, 0x16171a);
    k.box(paint, side * (mx + 0.16), my + 0.03, z(mu), 0.2, 0.15, 0.1, tone, 0.045);
    k.sheet('mirror', side * (mx + 0.16), my + 0.05, z(mu) + 0.052, 0.16, 0.11);
  }
  // Floor and shadow gap.
  k.box('trim', 0, c.sill - 0.04, 0, c.half * 1.7, 0.1, L * 0.86, 0x0a0a0b);

  // --- cabin
  const { a0, a1, c1, c0, roof, tuck, pillars } = c.cabin;
  const beltAt = (u: number): number => Math.max(curve(c.belt, u), curve(c.deck, u)) - 0.02;
  const roofAt = (u: number): number => curve(roof, u);
  /** Side glass plane: foot on the shoulder, head tucked in. */
  const foot = (u: number): V3 => [planAt(u) * 0.925, curve(c.belt, u) - 0.01, z(u)];
  const head = (u: number): V3 => [planAt(u) * tuck, roofAt(u) - 0.05, z(u)];
  const M = 40;
  // Roof skin, crowned, with its drip rail.
  const rp: number[] = [];
  const ri: number[] = [];
  const ru: number[] = [];
  const W = 16;
  for (let i = 0; i <= M; i++) {
    const u = lerp(a1 - 0.03, c1 + 0.03, i / M);
    for (let j = 0; j <= W; j++) {
      const t = (j / W) * 2 - 1;
      const h = head(u);
      rp.push(t * h[0], roofAt(u) - 0.055 * Math.abs(t) ** 3.2, z(u));
      ru.push(u, t);
    }
  }
  for (let i = 0; i < M; i++)
    for (let j = 0; j < W; j++) {
      const a = i * (W + 1) + j;
      const b = a + W + 1;
      ri.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setAttribute('uv', new THREE.Float32BufferAttribute(ru, 2));
  rg.setIndex(ri);
  rg.computeVertexNormals();
  k.add(paint, rg, tone);
  const bar = (pts: readonly V3[], r: number, mat = paint, color = tone): void => k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10), color);
  for (const s of [-1, 1]) {
    const f = (p: V3): V3 => [s * p[0], p[1], p[2]];
    // Pillars, rails.
    bar([f(foot(a0)), f(head(a1))], 0.034);
    bar([f(foot(c0)), f(head(c1))], c.cab ? 0.06 : 0.07);
    for (const u of pillars) bar([f(foot(u)), f(head(u))], 0.032, 'trim', 0x121315);
    bar(Array.from({ length: 10 }, (_, i) => f(head(lerp(a1, c1, i / 9)))), 0.03);
    bar(Array.from({ length: 10 }, (_, i) => f(foot(lerp(a0, c0, i / 9)))), 0.014, c.cab ? 'chrome' : 'trim', c.cab ? 0xdddddd : 0x141517);
    // Side glass.
    const n = 20;
    for (let i = 0; i < n; i++) {
      const at = (t: number): [V3, V3] => [foot(lerp(a0, c0, t)), head(lerp(a1, c1, t))];
      const [p, q] = at(i / n);
      const [p2, q2] = at((i + 1) / n);
      k.poly('carGlass', [f(p), f(p2), f(q2), f(q)]);
    }
  }
  const screen = (u0: number, u1: number, bow: number): void => {
    const n = 12;
    for (let i = 0; i < n; i++)
      for (let j = 0; j < 6; j++) {
        const P = (ti: number, tj: number): V3 => {
          const t = ti * 2 - 1;
          const a = foot(u0);
          const b = head(u1);
          const b2: V3 = [lerp(a[0], b[0], tj) * t, lerp(beltAt(u0) + 0.0, roofAt(u1) - 0.03, tj) - 0.02 * t * t, lerp(a[2], b[2], tj) + bow * (1 - t * t)];
          return b2;
        };
        k.poly('carGlass', [P(i / n, j / 6), P((i + 1) / n, j / 6), P((i + 1) / n, (j + 1) / 6), P(i / n, (j + 1) / 6)]);
      }
    const a = foot(u0);
    bar(Array.from({ length: 9 }, (_, i): V3 => {
      const t = i / 4 - 1;
      return [a[0] * t, beltAt(u0) - 0.01 - 0.02 * t * t, a[2] + bow * (1 - t * t)];
    }), 0.018, 'trim', 0x0d0d0e);
  };
  screen(a0, a1, -0.12);
  if (c.box === undefined) screen(c0, c1, 0.06);
  for (const x of [-0.32, 0.22]) {
    const y = beltAt(a0) + 0.02;
    k.rod('trim', [x, y, z(a0) - 0.07], [x + 0.46, y + 0.2, z(a0) + 0.06], 0.009, 0x0a0a0a, 6);
  }
  // Inside: dash, wheel, seats.
  const floorY = c.sill + 0.1;
  const seat = (x: number, u: number, w: number, color: number): void => {
    k.box('trim', x, floorY + 0.12, z(u), w, 0.16, 0.5, color, 0.05);
    k.move(x, floorY + 0.24, z(u) + 0.26, () => {
      k.box('trim', 0, 0, 0, w, 0.58, 0.14, color, 0.06);
      k.box('trim', 0, 0.6, 0, w * 0.5, 0.16, 0.1, color, 0.04);
    }, 0, -0.2);
  };
  k.box('trim', 0, floorY + 0.35, z(a0 + 0.42), c.half * 1.6, 0.16, 0.36, 0x17181a, 0.05);
  k.add('trim', new THREE.TorusGeometry(0.17, 0.016, 8, 28).rotateX(-0.5).translate(0.34, floorY + 0.52, z(a0 + 0.72)), 0x0c0c0d);
  const front = c.box === undefined ? a0 + 1.15 : Math.min(a0 + 1.15, c.box - 0.4);
  seat(0.34, front, 0.48, c.cab ? 0x33271f : 0x2a2d33);
  if (!c.cab) seat(-0.34, front, 0.48, 0x2a2d33);
  if (c.box === undefined) seat(0, c0 - 0.75, c.half * 1.45, c.cab ? 0x33271f : 0x2a2d33);
  if (c.cab) k.box('carGlass', 0, floorY + 0.3, z(a0 + 1.75), c.half * 1.5, 0.8, 0.02);

  // --- wheels
  if (o.wheels !== false) for (const a of c.axles) for (const s of [-1, 1]) wheel(k, s * (planAt(a) - 0.115), c.wheel, z(a), c.wheel, s, c.cab === true);

  // --- nose and tail
  const noseY = curve(c.belt, 0.12);
  const tailY = c.tail ?? curve(c.belt, L - 0.12);
  const nw = planAt(0.06);
  const tw = planAt(L - 0.06);
  const bumper = (u: number, dir: number, w: number): void => {
    const pts: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 6 - 1;
      pts.push([t * (w + 0.05), c.sill + 0.2, z(u) + dir * (0.06 - 0.2 * Math.abs(t) ** 3.4)]);
    }
    bar(pts, 0.085, c.cab ? 'chrome' : 'trim', c.cab ? 0xd8d8d8 : 0x1b1c1f);
    bar(pts.map((p): V3 => [p[0], p[1] - 0.12, p[2] - dir * 0.02]), 0.05, 'trim', 0x101113);
  };
  bumper(0, -1, nw);
  bumper(L, 1, tw);
  // Grille.
  k.box('trim', 0, c.sill + 0.32, z(0.02), nw * (c.cab ? 0.9 : 1.1), noseY - c.sill - 0.36, 0.1, 0x0a0a0b, 0.03);
  const rows = c.cab ? 1 : 5;
  if (c.cab) for (let i = -9; i <= 9; i++) k.box('chrome', (i * nw * 0.84) / 20, c.sill + 0.34, z(0) - 0.035, 0.014, noseY - c.sill - 0.4, 0.03, 0xdddddd);
  else for (let i = 0; i < rows; i++) k.box('chrome', 0, c.sill + 0.36 + (i * (noseY - c.sill - 0.46)) / rows, z(0) - 0.035, nw, 0.012, 0.03, 0x777777);
  k.add('chrome', new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24).rotateX(Math.PI / 2).translate(0, noseY - 0.05, z(0) - 0.05), 0xdddddd);
  // A van's nose and back are flat to the corners, and would swallow lamps set where a car's are (step 61).
  const out = c.box === undefined ? 0 : 0.08;
  const outBack = c.box === undefined ? 0 : 0.025;
  for (const s of [-1, 1]) {
    const hx = s * nw * 0.78;
    const hy = noseY - 0.14;
    if (c.cab) {
      k.add('chrome', new THREE.TorusGeometry(0.115, 0.016, 10, 32).translate(hx, hy, z(0.02) - 0.02), 0xdddddd);
      k.ball('frontlamp', hx, hy, z(0.1), 0.115, 0xffffff, 1, 24);
    } else {
      k.add('frontlamp', new THREE.SphereGeometry(0.13, 28, 18).scale(1.25, 0.72, 0.8).translate(hx, hy, z(0.11) - out), 0xffffff);
      k.add('chrome', new THREE.SphereGeometry(0.1, 20, 14).scale(1.2, 0.66, 0.5).translate(hx, hy, z(0.16) - out), 0xdddddd);
    }
    k.box('amber', s * nw * 0.86, c.sill + 0.28, z(0.03) - 0.02, 0.1, 0.05, 0.04, 0xffa040, 0.015);
    k.box('taillamp', s * tw * 0.86, tailY - 0.3, z(L) - 0.06 + outBack, 0.15, 0.27, 0.12, 0xc01820, 0.04);
    k.box('amber', s * tw * 0.86, tailY - 0.23, z(L) + 0.002 + outBack, 0.14, 0.11, 0.02, 0xff9a30, 0.008);
    k.box('headlamp', s * tw * 0.86, tailY - 0.3, z(L) - 0.002 + outBack, 0.13, 0.05, 0.02, 0xffffff, 0.008);
  }
  k.sheet(`${c.plate}F`, 0, c.sill + 0.15, 0, 0.0001, 0.0001);
  const pf = new THREE.PlaneGeometry(0.52, 0.112).rotateY(Math.PI).translate(0, c.sill + 0.2, z(0) - 0.152);
  k.add(`${c.plate}F`, pf);
  k.add(`${c.plate}R`, new THREE.PlaneGeometry(0.52, 0.112).translate(0, tailY - 0.2, z(L) + 0.03));
  k.box('trim', 0, tailY - 0.27, z(L) + 0.01, 0.56, 0.15, 0.03, 0x111111, 0.01);
  // Tail shut line and handle.
  bar(Array.from({ length: 9 }, (_, i): V3 => [(i / 4 - 1) * tw * 0.8, tailY - 0.02, z(L - 0.03) + 0.005]), 0.006, 'trim', 0x050505);
  k.tube('chrome', -0.5, c.sill - 0.02, 0, 0, 0, 0.001);
  k.add('chrome', new THREE.CylinderGeometry(0.03, 0.03, 0.16, 16, 1, true).rotateX(Math.PI / 2).translate(-0.48, c.sill + 0.0, z(L) - 0.02), 0x999999);
  if (c.cab) {
    const ry = roofAt(a1 + 0.12);
    k.box('trim', 0, ry - 0.02, z(a1 + 0.14), 0.62, 0.04, 0.2, 0x111111, 0.01);
    k.box('hire', 0, ry + 0.01, z(a1 + 0.14), 0.58, 0.15, 0.16, 0xffffff, 0.03);
    k.add('hireText', new THREE.PlaneGeometry(0.5, 0.11).rotateY(Math.PI).translate(0, ry + 0.085, z(a1 + 0.14) - 0.083));
  } else {
    k.rod('trim', [0, roofAt(c1 - 0.2), z(c1 - 0.2)], [0, roofAt(c1 - 0.2) + 0.3, z(c1 + 0.1)], 0.005, 0x111111, 6);
  }
  o.decor?.({ L, z, section, cut, planAt, roofAt });
}

export function wheel(k: Kit, x: number, y: number, z: number, r: number, side: number, steel: boolean): void {
  k.move(x, y, z, () => {
    // Tyre: a lathe with shoulders and grooves.
    const t = 0.105;
    const rim = r * 0.66;
    const prof: [number, number][] = [[rim, -t * 0.85], [rim + 0.02, -t], [r * 0.86, -t * 1.06], [r * 0.96, -t * 0.92], [r, -t * 0.7], [r, -t * 0.36], [r - 0.01, -t * 0.33], [r - 0.01, -t * 0.25], [r, -t * 0.22], [r, t * 0.22], [r - 0.01, t * 0.25], [r - 0.01, t * 0.33], [r, t * 0.36], [r, t * 0.7], [r * 0.96, t * 0.92], [r * 0.86, t * 1.06], [rim + 0.02, t], [rim, t * 0.85]];
    k.add('tyre', new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 56).rotateZ(Math.PI / 2), 0x1a1a1b);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      k.move(0, 0, 0, () => k.box('tyre', 0, r - 0.004, 0, t * 1.5, 0.007, 0.012, 0x0c0c0c), 0, a);
    }
    const face = side * t * 0.7;
    k.add('chrome', new THREE.CylinderGeometry(rim, rim, t * 1.7, 48, 1, true).rotateZ(Math.PI / 2), 0x8a8d90);
    k.add('chrome', new THREE.TorusGeometry(rim * 0.98, 0.012, 8, 48).rotateY(Math.PI / 2).translate(side * t * 0.86, 0, 0), 0xc8ccd0);
    // Brake disc and hub.
    k.add('chrome', new THREE.CylinderGeometry(rim * 0.78, rim * 0.78, 0.02, 40).rotateZ(Math.PI / 2).translate(-side * 0.01, 0, 0), 0x6f7276);
    if (steel) {
      k.add('chrome', new THREE.SphereGeometry(rim * 0.94, 40, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.17, 1).rotateZ((-side * Math.PI) / 2).translate(side * t * 0.52, 0, 0), 0xe4e6e8);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        k.add('trim', new THREE.CylinderGeometry(0.011, 0.011, 0.02, 8).rotateZ(Math.PI / 2).translate(side * t * 0.66, Math.cos(a) * rim * 0.74, Math.sin(a) * rim * 0.74), 0x0a0a0a);
      }
    } else {
      for (let i = 0; i < 5; i++)
        k.move(0, 0, 0, () => {
          for (const q of [-0.09, 0.09]) k.move(face, 0, 0, () => k.box('chrome', 0, 0.03, 0, 0.03, rim - 0.035, 0.045, 0xb9bec4, 0.012), 0, q);
        }, 0, (i / 5) * Math.PI * 2);
      k.add('chrome', new THREE.CylinderGeometry(0.06, 0.07, 0.05, 28).rotateZ(Math.PI / 2).translate(face, 0, 0), 0xc8ccd0);
      for (let i = 0; i < 5; i++) {
        const a = ((i + 0.5) / 5) * Math.PI * 2;
        k.add('trim', new THREE.CylinderGeometry(0.009, 0.009, 0.06, 8).rotateZ(Math.PI / 2).translate(face, Math.cos(a) * 0.045, Math.sin(a) * 0.045), 0x222222);
      }
    }
  });
}

export const CAB: CarSpec = {
  length: 4.55, half: 0.9, wheel: 0.335, axles: [0.86, 3.64], sill: 0.24, paint: 'carBlack', plate: 'plateA', cab: true,
  deck: [[0, 0.82], [0.1, 0.93], [0.5, 1.0], [1.2, 1.06], [1.45, 1.06], [3.9, 1.07], [4.3, 1.03], [4.5, 0.92], [4.55, 0.84]],
  belt: [[0, 0.74], [0.12, 0.84], [0.5, 0.91], [1.2, 0.97], [2.5, 1.0], [3.9, 0.99], [4.4, 0.92], [4.55, 0.78]],
  plan: [[0, 0.66], [0.06, 0.8], [0.25, 0.9], [0.8, 0.97], [2.2, 1], [3.6, 0.99], [4.2, 0.93], [4.48, 0.82], [4.55, 0.7]],
  cabin: { a0: 1.32, a1: 1.78, c1: 3.75, c0: 4.22, roof: [[1.5, 1.66], [1.9, 1.74], [2.8, 1.78], [3.5, 1.74], [3.9, 1.62]], tuck: 0.8, pillars: [2.35, 3.35] },
  doors: [1.34, 2.36, 3.36],
};
export const HATCH: CarSpec = {
  length: 4.05, half: 0.88, wheel: 0.315, axles: [0.78, 3.28], sill: 0.23, paint: 'carPaint', plate: 'plateB',
  deck: [[0, 0.7], [0.1, 0.8], [0.45, 0.9], [1.0, 0.97], [1.3, 0.99], [3.4, 0.99], [3.85, 0.96], [4.0, 0.9], [4.05, 0.84]],
  belt: [[0, 0.62], [0.12, 0.73], [0.5, 0.83], [1.1, 0.91], [2.2, 0.95], [3.4, 0.98], [3.9, 0.93], [4.05, 0.8]],
  plan: [[0, 0.62], [0.07, 0.8], [0.3, 0.92], [0.8, 0.985], [2.0, 1], [3.3, 0.985], [3.8, 0.93], [4.0, 0.84], [4.05, 0.74]],
  cabin: { a0: 1.08, a1: 1.78, c1: 3.3, c0: 3.86, roof: [[1.5, 1.38], [1.9, 1.46], [2.5, 1.49], [3.1, 1.45], [3.5, 1.36]], tuck: 0.72, pillars: [2.22, 3.02] },
  doors: [1.12, 2.24, 3.06],
};
