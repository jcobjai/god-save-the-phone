import * as THREE from 'three';
import { PLAY } from '../config';
import { type PlayThing, layPlay } from '../map/play';
import type { NavData, NavPlay } from '../map/types';
import { Kit, type V3 } from './kit';
import type { Piece } from './signature';
import type { MergePlan } from './merge';

/**
 * GFX-MAP, step 170: the playground, the basketball court and the table-tennis tables the map has in its gardens. Each thing
 * is built facing +z, on the ground at its middle; what they are made of is what the street's own things are.
 */
const [RED, YELLOW, BLUE, GREEN, WHITE, BLACK] = [0xb8322c, 0xe0a828, 0x2b5d92, 0x3c7a4c, 0xe9e6de, 0x1b1c1e];
const STEEL = 0xb4b8bb;

const MAKE: Record<PlayThing['what'], (k: Kit, sign: string) => void> = {
  swings(k, sign) {
    const [half, high] = [1.72, 2.25];
    k.rod('gloss', [-half - 0.08, high, 0], [half + 0.08, high, 0], 0.045, BLUE, 12);
    for (const s of [-1, 1]) for (const q of [-1, 1]) k.rod('gloss', [s * half, high, 0], [s * (half + 0.12), 0, q * 0.78], 0.04, BLUE, 10);
    for (const [x, back] of [[-0.82, 0], [0.82, 0.12]] as const)
      k.move(x, high, 0, () => {
        // (Step 199) From the bar down they swing.
        k.swinging(0, () => {
          for (const s of [-0.21, 0.21]) {
            k.rod('swing', [s, 0, 0], [s, -1.72, 0], 0.009, STEEL, 5);
            k.box('swing', s, -0.05, 0, 0.05, 0.07, 0.07, STEEL);
          }
          k.box('swing', 0, -1.76, 0, 0.46, 0.045, 0.2, BLACK);
        }, true);
      }, 0, back);
    // What it says on the bar.
    for (const s of [0, Math.PI]) k.move(0, high + 0.05, 0, () => {
      k.box('gloss', 0, 0, 0, 1.96, 0.24, 0.03, 0x1f3d2c);
      k.sheet(sign, 0, 0.022, 0.018, 1.9, 0.19);
    }, s);
  },
  slide(k) {
    const floor = 1.35;
    k.move(0, 0, -0.95, () => {
      for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) k.rod('gloss', [x, 0, z], [x, 2.35, z], 0.045, YELLOW, 10);
      k.box('timber', 0, floor - 0.06, 0, 1.06, 0.06, 1.06, 0x8a6a48);
      for (const x of [-0.5, 0.5]) k.box('gloss', x, floor, 0, 0.03, 0.6, 0.92, RED);
      // A little roof of two boards.
      for (const s of [-1, 1]) k.move(s * 0.33, 2.52, 0, () => k.box('gloss', 0, -0.02, 0, 0.82, 0.04, 1.3, GREEN), 0, 0, -s * 0.62);
      // The ladder up the back.
      for (const x of [-0.24, 0.24]) k.rod('gloss', [x, 0, -0.95], [x, floor + 0.5, -0.5], 0.025, YELLOW, 8);
      for (let i = 1; i < 6; i++) k.rod('gloss', [-0.24, i * 0.24, -0.95 + i * 0.058], [0.24, i * 0.24, -0.95 + i * 0.058], 0.02, YELLOW, 6);
    });
    // The chute: down, and level at the foot.
    const line: [number, number][] = [[floor, -0.45], [floor - 0.12, -0.2], [0.5, 1.05], [0.36, 1.35], [0.33, 1.75]];
    for (let i = 1; i < line.length; i++) {
      const [[y0, z0], [y1, z1]] = [line[i - 1]!, line[i]!];
      k.poly('chrome', [[-0.24, y1, z1], [0.24, y1, z1], [0.24, y0, z0], [-0.24, y0, z0]], STEEL);
      for (const s of [-1, 1]) {
        const x = s * 0.24;
        const wall: V3[] = [[x, y1, z1], [x, y1 + 0.16, z1], [x, y0 + 0.16, z0], [x, y0, z0]];
        k.poly('gloss', wall, RED);
        k.poly('gloss', [...wall].reverse(), RED);
        k.rod('gloss', [x, y1 + 0.16, z1], [x, y0 + 0.16, z0], 0.018, RED, 6);
      }
      k.poly('gloss', [[-0.24, y0 - 0.02, z0], [0.24, y0 - 0.02, z0], [0.24, y1 - 0.02, z1], [-0.24, y1 - 0.02, z1]], RED);
    }
    for (const s of [-0.2, 0.2]) k.rod('gloss', [s, 0, 1.5], [s, 0.34, 1.5], 0.025, YELLOW, 8);
  },
  dome(k) {
    // The bars of a ball cut in half, each once.
    const g = new THREE.IcosahedronGeometry(1.55, 1).getAttribute('position');
    const seen = new Set<string>();
    const v = (i: number): V3 => [g.getX(i), g.getY(i), g.getZ(i)];
    const key = (p: V3): string => p.map((q) => Math.round(q * 50)).join();
    for (let t = 0; t < g.count; t += 3)
      for (const [i, j] of [[0, 1], [1, 2], [2, 0]] as const) {
        const [a, b] = [v(t + i), v(t + j)];
        const id = [key(a), key(b)].sort().join('|');
        if (seen.has(id) || Math.min(a[1], b[1]) < -0.05) continue;
        seen.add(id);
        k.rod('gloss', [a[0], Math.max(0, a[1]), a[2]], [b[0], Math.max(0, b[1]), b[2]], 0.022, [RED, YELLOW, BLUE][seen.size % 3]!, 6);
      }
  },
  roundabout(k) {
    k.tube('iron', 0, 0, 0, 0.2, 0.16, 0.12, BLACK, 16);
    k.tube('gloss', 0, 0.12, 0, 1.08, 1.08, 0.07, RED, 40);
    k.tube('chrome', 0, 0.191, 0, 1.0, 1.0, 0.004, STEEL, 40);
    k.tube('gloss', 0, 0.19, 0, 0.06, 0.06, 0.72, YELLOW, 14);
    for (let i = 0; i < 6; i++) k.move(0, 0, 0, () => {
      k.rod('gloss', [0.06, 0.88, 0], [0.9, 0.88, 0], 0.02, YELLOW, 8);
      k.rod('gloss', [0.9, 0.88, 0], [0.98, 0.19, 0], 0.02, YELLOW, 8);
    }, (i / 6) * Math.PI * 2);
  },
  // Two things on springs to sit on: a pigeon, and a corgi.
  pigeon(k) {
    spring(k);
    k.move(0, 0.62, 0, () => {
      k.move(0, 0, 0, () => k.add('gloss', new THREE.SphereGeometry(0.24, 14, 10).scale(0.85, 0.85, 1.55), 0x7d8894), 0, -0.18);
      k.add('gloss', new THREE.SphereGeometry(0.13, 12, 8).translate(0, 0.33, 0.33), 0x5b6b74);
      k.add('gloss', new THREE.CylinderGeometry(0.09, 0.16, 0.26, 12).rotateX(0.35).translate(0, 0.18, 0.28), 0x4d8a78);
      k.add('gloss', new THREE.ConeGeometry(0.035, 0.12, 8).rotateX(Math.PI / 2).translate(0, 0.32, 0.5), YELLOW);
      for (const s of [-1, 1]) {
        k.ball('gloss', s * 0.1, 0.37, 0.39, 0.022, 0xe0702a, 1, 8);
        k.box('gloss', s * 0.2, -0.1, -0.12, 0.03, 0.2, 0.5, 0x5f6973);
      }
      k.box('gloss', 0, -0.02, -0.46, 0.24, 0.05, 0.26, 0x4a525a);
      k.rod('chrome', [-0.24, 0.24, 0.22], [0.24, 0.24, 0.22], 0.018, STEEL, 8);
    });
  },
  corgi(k) {
    spring(k);
    k.move(0, 0.6, 0, () => {
      k.add('gloss', new THREE.CapsuleGeometry(0.19, 0.5, 4, 14).rotateX(Math.PI / 2), 0xc98338);
      k.add('gloss', new THREE.SphereGeometry(0.17, 12, 8).translate(0, -0.04, 0.34), WHITE);
      k.add('gloss', new THREE.SphereGeometry(0.16, 12, 8).translate(0, 0.27, 0.42), 0xc98338);
      k.add('gloss', new THREE.CapsuleGeometry(0.06, 0.1, 3, 10).rotateX(Math.PI / 2).translate(0, 0.22, 0.56), WHITE);
      k.ball('gloss', 0, 0.24, 0.655, 0.026, BLACK, 1, 8);
      for (const s of [-1, 1]) {
        k.add('gloss', new THREE.ConeGeometry(0.06, 0.17, 8).translate(s * 0.09, 0.46, 0.4), 0xc98338);
        k.ball('gloss', s * 0.07, 0.31, 0.56, 0.018, BLACK, 1, 8);
        for (const z of [-0.26, 0.26]) k.box('gloss', s * 0.12, -0.3, z, 0.08, 0.18, 0.1, WHITE);
      }
      k.ball('gloss', 0, 0.12, -0.44, 0.07, WHITE, 1, 10);
      k.rod('chrome', [-0.24, 0.2, 0.24], [0.24, 0.2, 0.24], 0.018, STEEL, 8);
    });
  },
  hoop(k) {
    k.tube('gloss', 0, 0, -0.5, 0.075, 0.06, 3.3, BLACK, 14);
    k.rod('gloss', [0, 3.2, -0.5], [0, 3.35, 0.42], 0.04, BLACK, 10);
    k.rod('gloss', [0, 2.6, -0.5], [0, 3.1, 0.42], 0.03, BLACK, 10);
    k.box('gloss', 0, 2.9, 0.46, 1.8, 1.05, 0.04, WHITE);
    // The board's border and its square.
    for (const [w, h, y] of [[1.72, 0.97, 2.94], [0.59, 0.45, 3.05]] as const) {
      for (const s of [-1, 1]) k.box('gloss', (s * w) / 2, y, 0.483, 0.05, h, 0.004, RED);
      for (const q of [0, h - 0.05]) k.box('gloss', 0, y + q, 0.483, w, 0.05, 0.004, RED);
    }
    const [y, z, r] = [3.05, 0.76, 0.23];
    k.add('gloss', new THREE.TorusGeometry(r, 0.014, 6, 24).rotateX(Math.PI / 2).translate(0, y, z), 0xd8571e);
    k.box('gloss', 0, y - 0.05, 0.51, 0.16, 0.1, 0.07, 0xd8571e);
    for (let i = 0; i < 10; i++)
      for (const s of [-1, 1]) {
        const on = (t: number, q: number, down: number): V3 => [Math.cos(t) * q, y - down, z + Math.sin(t) * q];
        const t = (i / 10) * Math.PI * 2;
        k.rod('canvas', on(t, r, 0), on(t + s * 0.31, r * 0.78, 0.2), 0.005, WHITE, 4);
        k.rod('canvas', on(t + s * 0.31, r * 0.78, 0.2), on(t, r * 0.62, 0.42), 0.005, WHITE, 4);
      }
  },
  table(k) {
    const [w, l, high] = [1.525, 2.74, 0.76];
    k.box('concrete', 0, high - 0.07, 0, w, 0.07, l, 0xc8c6c0);
    k.box('gloss', 0, high, 0, w - 0.02, 0.004, l - 0.02, 0x2c6650);
    for (const x of [-1, 0, 1]) k.box('gloss', x * (w / 2 - 0.02), high + 0.004, 0, x ? 0.022 : 0.006, 0.002, l - 0.02, WHITE);
    for (const z of [-1, 1]) {
      k.box('gloss', 0, high + 0.004, z * (l / 2 - 0.02), w - 0.02, 0.002, 0.022, WHITE);
      k.box('concrete', 0, 0, z * 0.82, w * 0.62, high - 0.07, 0.16, 0xb4b2ac);
    }
    // A steel plate for a net, as they have out of doors.
    k.box('chrome', 0, high + 0.004, 0, w + 0.2, 0.15, 0.008, STEEL);
  },
};

function spring(k: Kit): void {
  k.tube('iron', 0, 0, 0, 0.16, 0.16, 0.02, BLACK, 12);
  const pts = Array.from({ length: 41 }, (_, i) => new THREE.Vector3(Math.cos((i / 8) * Math.PI * 2) * 0.09, 0.02 + (i / 40) * 0.42, Math.sin((i / 8) * Math.PI * 2) * 0.09));
  k.add('gloss', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.018, 5), BLACK);
}

export function playThing(k: Kit, what: PlayThing['what'], sign: string, _seed: number): void {
  MAKE[what](k, sign);
}

/** Its ground, `y` high: soft tiles with a round of another colour under each thing, or a court with its lines. */
export function playGround(k: Kit, a: NavPlay, things: readonly PlayThing[], y: number): void {
  if (a.kind === 'table') return;
  const G = PLAY.ground;
  const flat = (mat: string, ring: readonly (readonly [number, number])[], up: number, color: number): void => {
    for (const f of THREE.ShapeUtils.triangulateShape(ring.map(([x, z]) => new THREE.Vector2(x, z)), [])) {
      const [p, q, r] = f.map((i) => ring[i]!) as [readonly [number, number], readonly [number, number], readonly [number, number]];
      const up1 = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      const l = up1 ? [p, q, r] : [p, r, q];
      k.poly(mat, l.map(([x, z]): V3 => [x, y + up, z]), color, l.map(([x, z]) => [x, z] as const));
    }
  };
  const court = a.kind === 'court';
  flat('concrete', a.ring, G.up, court ? G.court : G.soft);
  a.ring.forEach((p, i) => {
    const q = a.ring[(i + 1) % a.ring.length]!;
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (l > 0.05) k.move((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, () => k.box('timber', 0, 0, 0, l + 0.06, 0.07, 0.08, 0x6e5a44), -Math.atan2(q[1] - p[1], q[0] - p[0]));
  });
  if (!court) {
    for (const t of things) {
      const r = PLAY.things[t.what].r * 0.96;
      flat('concrete', Array.from({ length: 28 }, (_, i) => [t.x + Math.cos((i / 28) * Math.PI * 2) * r, t.z + Math.sin((i / 28) * Math.PI * 2) * r] as const), G.up + 0.006, G.rounds[t.what.length % G.rounds.length]!);
    }
    return;
  }
  // The lines, from under the hoop: the key, the round at its end, the three-point arc where there is court for it.
  const t = things[0]!;
  const [ax, az, ox, oz] = [Math.cos(t.h), Math.sin(t.h), Math.sin(t.h), -Math.cos(t.h)];
  const at = (u: number, v: number): [number, number] => [t.x + ax * u + ox * v, t.z + az * u + oz * v];
  const inside = (p: readonly [number, number]): boolean => {
    let odd = false;
    for (let i = 0, j = a.ring.length - 1; i < a.ring.length; j = i++) {
      const [[xi, zi], [xj, zj]] = [a.ring[i]!, a.ring[j]!];
      if (zi > p[1] !== zj > p[1] && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) odd = !odd;
    }
    return odd;
  };
  const line = (pts: readonly (readonly [number, number])[]): void => {
    for (let i = 1; i < pts.length; i++) {
      const [[u0, v0], [u1, v1]] = [pts[i - 1]!, pts[i]!];
      const n = Math.max(1, Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 0.5));
      for (let q = 0; q < n; q++) {
        const [p, r] = [q / n, (q + 1) / n].map((s) => [u0 + (u1 - u0) * s, v0 + (v1 - v0) * s] as const) as [readonly [number, number], readonly [number, number]];
        if (!inside(at(...p)) || !inside(at(...r))) continue;
        const l = Math.hypot(r[0] - p[0], r[1] - p[1]);
        const [nu, nv] = [(-(r[1] - p[1]) / l) * 0.03, ((r[0] - p[0]) / l) * 0.03];
        flat('roadPaint', [at(p[0] - nu, p[1] - nv), at(r[0] - nu, r[1] - nv), at(r[0] + nu, r[1] + nv), at(p[0] + nu, p[1] + nv)], G.up + 0.006, WHITE);
      }
    }
  };
  const round = (v: number, r: number, from: number, to: number): [number, number][] => Array.from({ length: 33 }, (_, i) => [Math.cos(from + ((to - from) * i) / 32) * r, v + Math.sin(from + ((to - from) * i) / 32) * r]);
  line([[-1.8, -0.5], [-1.8, 4.6], [1.8, 4.6], [1.8, -0.5]]);
  line(round(4.6, 1.8, 0, Math.PI * 2));
  line(round(0.76, 4.6, 0, Math.PI));
}

/** All the map's, each a piece. */
export function playAreas(nav: NavData, mats: Map<string, THREE.Material>, sign: (text: string, board: number, ink: number, serif: boolean) => string, plan?: MergePlan): Piece[] {
  return (nav.play ?? []).map((a, i) => {
    const things = layPlay(a, nav);
    const k = new Kit();
    k.lean = true;
    const words = a.kind === 'playground' ? sign(PLAY.words, 0x1f3d2c, 0xf0e6cc, true) : '';
    playGround(k, a, things, nav.kerbHeight);
    for (const t of things) k.move(t.x, nav.kerbHeight, t.z, () => playThing(k, t.what, words, i), Math.PI - t.h);
    const group = k.build(mats, plan);
    group.name = `play_${i}`;
    return { id: 'play', x: things[0]?.x ?? a.ring[0]![0], z: things[0]?.z ?? a.ring[0]![1], group };
  });
}
