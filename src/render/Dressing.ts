import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAKE, CUTS, DRESSING, EDGE, EFFECTS, GFX, PEOPLE_STREET, RIDE_SIGN, PEDICABS } from '../config';
import { flowerSpots, hedgeClumps, hedgeTop, plantingOf, FINGERS } from '../slice/fineList';
import { HIRED, VIOLET } from '../slice/hireBikes';
import { LEAN, LOCKED, type LockedPlan } from '../slice/locked';
import { farCrown, farShade, treeKind, treeRise } from '../slice/tree';
import { DISSOLVE_HASH } from './dissolve';
import { BLINK, CoronaSoup, shadowMaterial } from './Effects';
import { lampLit, lampPicture, lampUniforms, setLampLight, setLampPicture } from './lampMap';
import { lampGain, lampPools } from './softDisc';
import type { Cut } from '../map/cuts';
import { CUT_LIST } from '../map/cuts';
import { EDGE_PLAN, type EdgeSide } from '../map/edge';
import { CUT_ROWS, EDGE_ROWS, RIDE_ROWS } from '../map/tiles';
import type { NavData } from '../map/types';
import { applyLook } from './look';
import { nearHide } from './nearHide';
import { PARKED, parkedSpots } from './parked';
import { RIDES } from './rides';
import { AWAY_MARK, away } from '../map/putAway';
import { siteLamps } from '../map/siteLamps';
import { CHAIRS } from '../map/tables';
import { CRATES, KEGS } from '../slice/drops';
import { CAB, HOOD } from '../slice/pedicab';
import { BUNCH_TONE, standKind } from '../slice/flowers';
import { BLOOMS, FRUIT, SPINES, TIERS } from '../slice/stands';
import { atOnce } from '../core/breathe';
import { packGeometry } from './pack';
import { Growing, type P3, TileSoup } from './tileSoup';

/** Cheap stable 0..1 hash so trees differ without a random source. */
const hash = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

const C = DRESSING.colors;
const EDGE_LAMP = 0xffa52e;

const KIOSK_RED = 0xb3201b;

/** A turned shape: `profile` is height and radius from the ground up, closed at the top. */
function turned(s: TileSoup, sides: number, profile: readonly (readonly [y: number, r: number])[], color: number, tile = 'prop_white', x = 0, z = 0): void {
  for (let i = 0; i + 1 < profile.length; i++) s.tube(x, z, sides, profile[i]![0], profile[i]![1], profile[i + 1]![0], profile[i + 1]![1], color, tile, 1, i + 2 === profile.length);
}

/** Models stand at the current frame's origin and face -z (towards the road). */
/** Tall lamp for the big roads: slim column, twin globes. */
function tallLamp(s: TileSoup): void {
  s.tube(0, 0, 6, 0, 0.2, 1.1, 0.13, C.metal);
  s.tube(0, 0, 6, 1.1, 0.1, 7.2, 0.06, C.metal);
  s.box(0, 6.7, 0, 1.7, 0.06, 0.06, C.metal);
  for (const x of [-0.85, 0.85]) {
    // A globe in a dish under a cap, as the near one's (step 72; it was a bucket).
    s.tube(x, 0, 8, 6.18, 0.1, 6.32, 0.27, C.metal);
    s.tube(x, 0, 8, 6.32, 0.13, 6.5, 0.22, 0xf2f5ff, 'glow_white');
    s.tube(x, 0, 8, 6.5, 0.22, 6.71, 0.12, 0xf2f5ff, 'glow_white');
    s.tube(x, 0, 8, 6.7, 0.18, 6.8, 0.04, C.metal, 'prop_white', 1, true);
  }
}

/** A thin bar from a to b: three sides, no ends. */
function rod(s: TileSoup, a: P3, b: P3, r: number, color: number): void {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
  const u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize();
  const v = d.clone().cross(u);
  const at = (p: P3, i: number): P3 => {
    const [c, q] = [Math.cos((i * Math.PI * 2) / 3) * r, Math.sin((i * Math.PI * 2) / 3) * r];
    return [p[0] + u.x * c + v.x * q, p[1] + u.y * c + v.y * q, p[2] + u.z * c + v.z * q];
  };
  for (let i = 0; i < 3; i++) s.quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), 'prop_white', color);
}

/** Step 332: what is locked to a rack, from far off (`slice/locked.ts`). */
export function lockedFar(s: TileSoup, kind: number): void {
  cycleFar(s, LOCKED[kind - 1]!, LEAN);
}

/** Any bicycle far off, from the numbers of the near one: `off` out and `up`, leaning by `turn`. */
function cycleFar(s: TileSoup, P: LockedPlan, stands: { off: number; up?: number; turn: number }, more?: { thick: readonly (readonly [P3, P3, number, number])[]; blocks: readonly (readonly [P3, readonly [number, number, number], number])[] }): void {
  const [c, d] = [Math.cos(stands.turn), Math.sin(stands.turn)];
  const at = ([x, y, z]: P3): P3 => [x, (stands.up ?? 0) + y * c - z * d, stands.off + y * d + z * c];
  const flat = (a: P3, b: P3, e: P3, f: P3, color: number): void => {
    s.quad(at(a), at(b), at(e), at(f), 'prop_white', color);
    s.quad(at(b), at(a), at(f), at(e), 'prop_white', color);
  };
  const N = 10;
  for (const { x, r, t } of P.wheels)
    for (let i = 0; i < N; i++) {
      const [p, q] = [i, i + 1].map((n) => ((n + 0.5) / N) * Math.PI * 2 - Math.PI / 2) as [number, number];
      const on = (a: number, R: number): P3 => [x + Math.cos(a) * R, r + Math.sin(a) * R, 0];
      flat(on(p, r - t * 2.6), on(q, r - t * 2.6), on(q, r * 1.02), on(p, r * 1.02), 0x1c1c1e);
    }
  for (const [a, b, r, color] of P.tubes) {
    // A ribbon as wide as the tube: upright, or lying where it goes across.
    const across = Math.abs(b[2] - a[2]) > Math.hypot(b[0] - a[0], b[1] - a[1]);
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const n: P3 = across ? [0, r, 0] : [(-(b[1] - a[1]) / l) * r, ((b[0] - a[0]) / l) * r, 0];
    flat([a[0] - n[0], a[1] - n[1], a[2]], [b[0] - n[0], b[1] - n[1], b[2]], [b[0] + n[0], b[1] + n[1], b[2]], [a[0] + n[0], a[1] + n[1], a[2]], color);
  }
  if (more) {
    /** A box between two ends, each a square `r` to a side of the middle. */
    const bar = (a: P3, b: P3, u: P3, v: P3, color: number): void => {
      const q = (p: P3, i: number, j: number): P3 => at([p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j, p[2] + u[2] * i + v[2] * j]);
      for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]] as const) s.quad(q(a, i, j), q(b, i, j), q(b, k, l), q(a, k, l), 'prop_white', color);
    };
    for (const [a, b, r, color] of more.thick) {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      bar(a, b, [(-(b[1] - a[1]) / l) * r, ((b[0] - a[0]) / l) * r, 0], [0, 0, r], color);
    }
    for (const [[x, y, z], [w, h, e], color] of more.blocks) {
      bar([x, y, z], [x, y + h, z], [w / 2, 0, 0], [0, 0, -e / 2], color);
      s.quad(at([x - w / 2, y + h, z + e / 2]), at([x + w / 2, y + h, z + e / 2]), at([x + w / 2, y + h, z - e / 2]), at([x - w / 2, y + h, z - e / 2]), 'prop_white', color);
    }
    return;
  }
  const [saddle] = P.boxes;
  const block = ([x, y, z]: P3, [w, h, e]: readonly [number, number, number], color: number): void => {
    flat([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z], color);
    flat([x - w / 2, y + h, z - e / 2], [x + w / 2, y + h, z - e / 2], [x + w / 2, y + h, z + e / 2], [x - w / 2, y + h, z + e / 2], color);
  };
  if (saddle) block(saddle[0], saddle[1], saddle[2]);
  if (P.basket) for (const z of [-0.14, 0.14]) block([0.53, 0.74, z], [0.26, 0.22, 0.02], 0xb98a52);
}

/** GFX-MAP, step 476: a hired bicycle far off: the thin one, with what is thick on it as boxes. */
const hiredFar = (stands: { off: number; up: number; turn: number }) => (s: TileSoup): void =>
  cycleFar(s, HIRED.plan, stands, {
    thick: [[[0.36, 0.74, 0], [0.06, 0.34, 0], 0.048, VIOLET], [[0.06, 0.34, 0], [-0.12, 0.3, 0], 0.045, VIOLET], [[-0.1, 0.32, 0], [-0.2, 0.66, 0], 0.042, VIOLET], [[0.33, 0.95, 0], [0.36, 0.7, 0], 0.03, 0x17181a],
      // The guards, bent once.
      [[-0.84, 0.5, 0], [-0.6, 0.67, 0], 0.04, 0xe9e4d6], [[-0.6, 0.67, 0], [-0.27, 0.56, 0], 0.04, 0xe9e4d6], [[0.2, 0.42, 0], [0.42, 0.66, 0], 0.04, 0xe9e4d6], [[0.42, 0.66, 0], [0.76, 0.6, 0], 0.04, 0xe9e4d6]],
    blocks: [[[0.6, 0.76, 0], [0.29, 0.19, 0.34], 0x35323f], [[-0.25, 0.925, 0], [0.26, 0.055, 0.13], 0x17181a], [[-0.4, 0.66, 0], [0.13, 0.09, 0.12], 0x24262b], [[-0.52, 0.36, 0], [0.56, 0.28, 0.12], VIOLET], [[0.17, 1.03, 0.27], [0.18, 0.04, 0.04], 0x3a2618], [[0.17, 1.03, -0.27], [0.18, 0.04, 0.04], 0x3a2618],
      // The bars and what is on them, the pedals.
      [[0.34, 1.02, 0], [0.05, 0.07, 0.36], 0x8e9296], [[0.04, 0.16, 0.1], [0.1, 0.03, 0.08], 0x17181a], [[-0.2, 0.38, -0.1], [0.1, 0.03, 0.08], 0x17181a]],
  });

/** GFX-MAP, step 471: a pedicab far off, from the numbers of the near one (slice/pedicab.ts). */
function pedicabFar(s: TileSoup, d: { paint: number; cloth: number; fur: number }): void {
  const { back, side, front, r } = CAB;
  const disc = (x: number, z: number): void => {
    const at = (i: number, R: number): P3 => [x + Math.cos((i * Math.PI) / 4) * R, r + Math.sin((i * Math.PI) / 4) * R, z];
    for (let i = 0; i < 8; i++) {
      s.quad(at(i, r - 0.07), at(i, r), at(i + 1, r), at(i + 1, r - 0.07), 'prop_white', 0x26282a);
      s.quad(at(i + 1, r - 0.07), at(i + 1, r), at(i, r), at(i, r - 0.07), 'prop_white', 0x26282a);
    }
  };
  for (const z of [-side, side]) disc(back, z);
  disc(front, 0);
  s.box(-0.55, 0.37, 0, 0.98, 0.045, 0.78, d.paint);
  for (const z of [-0.415, 0.415]) s.box(-0.77, 0.4, z, 0.64, 0.54, 0.05, d.paint);
  s.box(-0.72, 0.415, 0, 0.5, 0.3, 0.78, d.fur);
  s.box(-1.03, 0.7, 0, 0.17, 0.48, 0.74, d.fur);
  s.box(-0.05, 0.94, 0, 0.27, 0.07, 0.17, 0x1c1a1a);
  const bar = (a: P3, b: P3, t: number, c: number, wide = t): void => {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const m = Math.hypot(dx, dy) || 1;
    const [px, py] = [(-dy / m) * t, (dx / m) * t];
    const c4 = (p: P3): P3[] => [[p[0] + px, p[1] + py, p[2] - wide], [p[0] + px, p[1] + py, p[2] + wide], [p[0] - px, p[1] - py, p[2] + wide], [p[0] - px, p[1] - py, p[2] - wide]];
    const [A, B] = [c4(a), c4(b)];
    for (let i = 0; i < 4; i++) s.quad(A[i]!, A[(i + 1) % 4]!, B[(i + 1) % 4]!, B[i]!, 'prop_white', c);
  };
  bar([0.14, 0.3, 0], [0.74, 0.78, 0], 0.024, d.paint);
  bar([0.02, 0.76, 0], [0.72, 0.88, 0], 0.02, d.paint);
  bar([0.14, 0.3, 0], [-0.03, 0.95, 0], 0.018, d.paint);
  bar([front, r, 0], [0.69, 1.03, 0], 0.016, d.paint, 0.05);
  s.box(0.6, 1.05, 0, 0.1, 0.035, 0.6, 0x9a9da0);
  s.box(0.72, 1.03, 0, 0.07, 0.07, 0.34, 0xf4a0b8);
  for (let i = 0; i + 1 < HOOD.length; i++) {
    const [[ax, ay], [bx, by]] = [HOOD[i]!, HOOD[i + 1]!];
    bar([ax, ay, 0], [bx, by, 0], 0.012, d.cloth, 0.48);
  }
  for (const z of [-0.46, 0.46]) bar([-0.16, 1.84, z], [-0.44, 0.93, z], 0.025, 0xf0c0c8);
  s.tube(-0.56, 0, 6, 1.93, 0.12, 2.08, 0.11, 0xd2a548);
}

export const MODELS: Record<string, (s: TileSoup, seed: number) => void> = {
  lamp1: tallLamp,
  // Painted island nose: kerbed stone under the bollard (the pair makes one island).
  keepleft: (s) => {
    const k = -0.14; // the dressing frame stands on the pavement; islands stand on the road
    s.box(0, k, 0.9, 1.24, 0.15, 2.04, 0x9aa0a6, 'gnd_kerb', 'gnd_paving', 0xffffff);
    const y = k + 0.158;
    s.box(0, y, 0, 0.5, 0.11, 0.36, 0x17181a);
    s.box(0, y + 0.11, 0, 0.4, 0.86, 0.26, 0xf1f0ea);
    s.box(0, y + 0.13, 0, 0.41, 0.1, 0.27, 0xe0b92c);
    s.quad([0.15, y + 0.3, -0.135], [-0.15, y + 0.3, -0.135], [-0.15, y + 0.42, -0.135], [0.15, y + 0.42, -0.135], 'prop_white', 0xd9c23a);
    // The blue disc alone out of the tile, on the white of the box.
    for (const d of [-1, 1])
      for (let i = 0; i < 12; i++) {
        const at = (n: number): [P3, [number, number]] => {
          const [c, q] = [Math.cos((n / 12) * Math.PI * 2), Math.sin((n / 12) * Math.PI * 2)];
          return [[c * 0.16 * d, y + 0.68 + q * 0.16, d * 0.134], [0.5 + c * 0.285, 0.61 + q * 0.285]];
        };
        const [[a, ta], [b, tb]] = [at(i), at(i + 1)];
        s.tri([0, y + 0.68, d * 0.134], a, b, [0.5, 0.61], ta, tb, 'keepleft', 0xffffff);
      }
  },
  newsstand: (s) => {
    s.box(0, 0, 0, 2.1, 1.1, 1.0, 0xffffff, 'newsstand', 'prop_white', 0x2c3b33);
    s.box(0, 1.1, 0.35, 2.1, 1.1, 0.3, 0xffffff, 'newsstand', 'prop_white', 0x2c3b33);
    s.box(0, 2.2, 0, 2.4, 0.1, 1.3, 0x24332b);
    for (const x of [-1.05, 1.05]) s.box(x, 1.1, -0.4, 0.06, 1.1, 0.06, C.metal);
  },
  fingerpost: (s) => {
    const F = GFX.furniture.finger;
    const iron = 0x17191b;
    turned(s, 6, [[0, 0.15], [0.3, 0.14], [0.52, 0.09], [F.top + 0.2, 0.055], [F.top + 0.35, 0.08], [F.top + 0.55, 0.01]], iron);
    FINGERS.forEach((f, i) => {
      // Turned as the near one's are (step 59: they pointed the other way about).
      const c = Math.cos(f.turn);
      const d = -Math.sin(f.turn);
      const [y0, y1] = [f.y - F.height / 2, f.y + F.height / 2];
      const end = F.length - 0.13;
      const at = (r: number, y: number, side: number): P3 => [c * r - d * 0.017 * side, y, d * r + c * 0.017 * side];
      const uv = [0, 1 - (i + 1) / 4 + 0.01, 1, 1 - i / 4 - 0.01] as const;
      s.quad(at(0.09, y0, 1), at(end, y0, 1), at(end, y1, 1), at(0.09, y1, 1), 'finger', 0xffffff, uv);
      s.quad(at(end, y0, -1), at(0.09, y0, -1), at(0.09, y1, -1), at(end, y1, -1), 'finger', 0xffffff, uv);
      for (const side of [1, -1]) {
        const [a, b] = side > 0 ? [y0, y1] : [y1, y0];
        s.tri(at(end, a, side), at(F.length, f.y, side), at(end, b, side), [0, 0], [0.1, 0], [0.1, 0.1], 'prop_white', 0x1d2a24);
      }
    });
  },
  aboard: (s) => {
    s.quad([0.335, 0, -0.27], [-0.335, 0, -0.27], [-0.335, 1.03, -0.02], [0.335, 1.03, -0.02], 'aboard');
    s.quad([-0.335, 0, 0.27], [0.335, 0, 0.27], [0.335, 1.03, 0.02], [-0.335, 1.03, 0.02], 'aboard');
  },
  // Glazed kiosk: plinth, four panelled sides, a projecting cornice, curved pediments and a shallow dome.
  phone_box: (s) => {
    s.box(0, 0, 0, 1.0, 0.12, 1.0, 0x3a1512);
    // Only the panes come from the tile (step 59): its lettering is three times the size of the near one's plate.
    s.box(0, 0.12, 0, 0.98, 0.26, 0.98, C.phoneBox);
    s.box(0, 2.04, 0, 0.98, 0.18, 0.98, C.phoneBox);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const wall = (x: number, y: number, z: number): P3 => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];
      s.quad(wall(0.49, 0.38, -0.49), wall(-0.49, 0.38, -0.49), wall(-0.49, 2.04, -0.49), wall(0.49, 2.04, -0.49), 'phonebox', 0xb0b0b0, [0.03, 0.14, 0.97, 0.79]);
      s.quad(wall(0.31, 2.13, -0.54), wall(-0.31, 2.13, -0.54), wall(-0.31, 2.26, -0.54), wall(0.31, 2.26, -0.54), 'phonebox', 0xffffff, [0.11, 0.82, 0.89, 0.94]);
    }
    s.box(0, 2.22, 0, 1.06, 0.12, 1.06, C.phoneBox);
    const r = 0.5;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const turn = (x: number, y: number, z: number): P3 => [x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)];
      const arc = [-0.48, -0.24, 0, 0.24, 0.48].map((x) => ({ x, y: 2.34 + 0.2 * (1 - (x / 0.48) ** 2) }));
      for (let i = 0; i + 1 < arc.length; i++) {
        const p = arc[i]!;
        const q = arc[i + 1]!;
        s.quad(turn(q.x, 2.34, -r), turn(p.x, 2.34, -r), turn(p.x, p.y, -r), turn(q.x, q.y, -r), 'prop_white', C.phoneBox);
        s.quad(turn(q.x, q.y, -r), turn(p.x, p.y, -r), turn(p.x * 0.35, 2.6, -0.18), turn(q.x * 0.35, 2.6, -0.18), 'prop_white', 0xc02a22);
      }
    }
    s.quad([-0.17, 2.6, 0.18], [0.17, 2.6, 0.18], [0.17, 2.6, -0.18], [-0.17, 2.6, -0.18], 'prop_white', C.phoneBox);
  },
  post_box: (s) => {
    turned(s, 10, [[0, 0.3], [0.2, 0.3]], 0x141414);
    turned(s, 10, [[0.2, 0.3], [0.24, 0.265], [1.2, 0.26], [1.3, 0.335], [1.37, 0.335], [1.5, 0.22], [1.58, 0.02]], KIOSK_RED);
    s.box(0, 1.01, -0.25, 0.24, 0.05, 0.05, 0x050505);
    s.box(0, 0.62, -0.25, 0.18, 0.22, 0.03, 0xeeeae0);
  },
  // Fluted post, curved arm over the road, hanging lantern.
  lamp: (s) => {
    s.tube(0, 0, 6, 0, 0.17, 0.9, 0.12, C.metal);
    s.tube(0, 0, 5, 0.9, 0.08, 5.1, 0.055, C.metal);
    const pts = [[0, 5.1], [-0.12, 5.55], [-0.5, 5.85], [-1.0, 5.85], [-1.3, 5.65]] as const;
    for (let i = 0; i + 1 < pts.length; i++) {
      const [z0, y0] = pts[i]!;
      const [z1, y1] = pts[i + 1]!;
      const t = 0.05;
      for (const x of [-t, t]) {
        s.quad([x, y0 - t, z0], [x, y1 - t, z1], [x, y1 + t, z1], [x, y0 + t, z0], 'prop_white', C.metal);
        s.quad([x, y0 + t, z0], [x, y1 + t, z1], [x, y1 - t, z1], [x, y0 - t, z0], 'prop_white', C.metal);
      }
      s.quad([-t, y0 - t, z0], [-t, y1 - t, z1], [t, y1 - t, z1], [t, y0 - t, z0], 'prop_white', C.metal);
      s.quad([t, y0 + t, z0], [t, y1 + t, z1], [-t, y1 + t, z1], [-t, y0 + t, z0], 'prop_white', C.metal);
    }
    s.tube(0, -1.3, 4, 5.2, 0.13, 5.58, 0.24, C.lampHead, 'glow_white');
    s.tube(0, -1.3, 4, 5.58, 0.28, 5.8, 0.05, C.metal, 'prop_white', 1, true);
  },
  // Step 319: a low post with a globe, in a garden.
  garden_lamp: (s) => {
    const T = GFX.gardenLamp.tall;
    s.tube(0, 0, 6, 0, 0.13, 0.55, 0.08, C.metal);
    s.tube(0, 0, 5, 0.55, 0.055, T - 0.2, 0.045, C.metal);
    s.round = [0, T, 0];
    turned(s, 8, [[T - 0.19, 0.08], [T - 0.1, 0.18], [T + 0.02, 0.2], [T + 0.13, 0.15], [T + 0.2, 0.03]], C.lampHead, 'glow_white');
    s.round = null;
  },
  // Step 361: a lantern on a bracket, on a wall; `y` 0 is the middle of it.
  wall_lamp: (s) => {
    s.box(0, 0.3, -0.21, 0.04, 0.04, 0.42, C.metal);
    s.box(0, 0.02, -0.02, 0.1, 0.34, 0.04, C.metal);
    s.tube(0, -0.42, 4, -0.2, 0.08, 0.14, 0.15, C.lampHead, 'glow_white');
    s.tube(0, -0.42, 4, 0.14, 0.18, 0.3, 0.04, C.metal, 'prop_white', 1, true);
  },
  belisha: (s) => {
    for (let i = 0; i < 8; i++) s.tube(0, 0, 6, i * 0.3, 0.068, (i + 1) * 0.3, 0.068, i % 2 ? 0xf2f0ea : 0x17181a);
    s.tube(0, 0, 6, 0, 0.1, 0.12, 0.08, 0x17181a);
    s.round = [0, 2.72, 0];
    turned(s, 8, [[2.46, 0.06], [2.56, 0.21], [2.72, 0.27], [2.88, 0.21], [2.98, 0.03]], 0xcf8a30, 'glow_white');
    s.round = null;
  },
  bollard: (s) => {
    turned(s, 7, [[0, 0.125], [0.09, 0.12], [0.2, 0.088], [0.65, 0.077]], 0x141619);
    turned(s, 7, [[0.65, 0.096], [0.71, 0.096]], 0xe9e4d6);
    turned(s, 7, [[0.71, 0.073], [0.85, 0.078], [0.9, 0.104], [1.02, 0.02]], 0x141619);
  },
  station: (s) => {
    // The way down as the near one has it: a post either side of the top step, the header across them, the sign on the left
    // one and a globe on the right, a stone plinth with railings round the stairs.
    const [post, z, cy] = [1.25, 0.56, 3.8];
    for (const x of [-post, post]) turned(s, 7, [[0, 0.17], [0.14, 0.15], [0.62, 0.11], [0.74, 0.085], [x < 0 ? 2.95 : 2.75, 0.07]], C.metal, 'prop_white', x, z);
    s.box(0, 2.25, z, post * 2 - 0.06, 0.42, 0.13, C.metal);
    for (const d of [-1, 1]) {
      s.quad([-1.2 * d, 2.29, z + 0.072 * d], [1.2 * d, 2.29, z + 0.072 * d], [1.2 * d, 2.64, z + 0.072 * d], [-1.2 * d, 2.64, z + 0.072 * d], 'prop_white', 0x14603c);
      // Its lettering, which nobody can read from here.
      s.quad([-0.75 * d, 2.42, z + 0.076 * d], [0.75 * d, 2.42, z + 0.076 * d], [0.75 * d, 2.51, z + 0.076 * d], [-0.75 * d, 2.51, z + 0.076 * d], 'prop_white', 0xa4ccb4);
    }
    // A green diamond on its point, lit from inside, its name on it (as `props.ts` has it near by).
    const n = 4;
    const at = (k: number, r: number, dz: number): P3 => [-post + Math.cos((k / n) * Math.PI * 2) * r, cy + Math.sin((k / n) * Math.PI * 2) * r, z + dz];
    for (let i = 0; i < n; i++) {
      for (const d of [-0.08, 0.08]) {
        const [p, q] = d > 0 ? [i, i + 1] : [i + 1, i];
        s.quad(at(p, 0, d), at(p, 0.88, d), at(q, 0.88, d), at(q, 0, d), 'glow_white', 0x104e31);
      }
      s.quad(at(i, 0.88, 0.08), at(i, 0.88, -0.08), at(i + 1, 0.88, -0.08), at(i + 1, 0.88, 0.08), 'prop_white', 0x0d4229);
    }
    for (const d of [-1, 1]) s.quad([-post - 0.4 * d, cy - 0.4, z + 0.084 * d], [-post + 0.4 * d, cy - 0.4, z + 0.084 * d], [-post + 0.4 * d, cy + 0.4, z + 0.084 * d], [-post - 0.4 * d, cy + 0.4, z + 0.084 * d], 'station', 0xffffff);
    s.round = [post, 3.02, z];
    for (const [y0, r0, y1, r1] of [[2.8, 0.06, 2.9, 0.17], [2.9, 0.17, 3.04, 0.21], [3.04, 0.21, 3.18, 0.14], [3.18, 0.14, 3.24, 0.02]] as const) s.tube(post, z, 8, y0, r0, y1, r1, 0xfff1d6, 'glow_white');
    s.round = null;
    // The plinth on three sides, and its railings.
    const stone = 0xb2aea5;
    for (const x of [-1.16, 1.16]) s.box(x, 0, 1.97, 0.28, 0.49, 2.76, stone);
    s.box(0, 0, 3.31, 2.6, 0.49, 0.28, stone);
    for (const x of [-1.16, 1.16]) {
      s.box(x, 1.08, 1.92, 0.04, 0.04, 2.44, C.metal);
      for (let i = 0; i <= 8; i++) s.box(x, 0.49, 0.72 + i * 0.3, 0.025, 0.62, 0.025, C.metal);
    }
    s.box(0, 1.08, 3.31, 1.94, 0.04, 0.04, C.metal);
    for (let i = 0; i <= 6; i++) s.box(-0.95 + i * 0.317, 0.49, 3.31, 0.025, 0.62, 0.025, C.metal);
    // The stairs, going dark.
    s.box(0, 0.005, 1.9, 2.1, 0.01, 2.5, 0x0c0d0e, 'trim_dark', 'trim_dark');
    s.box(0, 0.02, 0.8, 2.1, 0.006, 0.3, 0x6f6c66);
    s.box(0, 0.02, 1.3, 2.1, 0.006, 0.22, 0x4d4b47);
    s.box(0, 0.02, 1.75, 2.1, 0.006, 0.16, 0x33322f);
  },
  // Three-aspect head on a black pole with a white-edged backing board and hoods.
  signal: (s) => {
    s.tube(0, 0, 8, 0, 0.1, 3.6, 0.07, 0x17191b);
    s.box(0, 2.55, -0.08, 0.5, 1.2, 0.04, 0xe9e6dc);
    s.box(0, 2.56, -0.045, 0.48, 1.18, 0.03, 0x17191b);
    s.box(-0.165, 1.98, 0, 0.17, 0.52, 0.26, 0x17191b);
    s.box(0, 1.05, -0.09, 0.16, 0.26, 0.1, 0xd8cf3a);
    s.box(0, 2.58, -0.1, 0.44, 1.14, 0.04, 0x121315);
    s.box(0, 2.62, -0.2, 0.28, 1.06, 0.2, 0x17191b);
    for (const [y, color] of [[3.4, 0x3a0f0c], [3.05, 0x3a2a10], [2.7, 0x0f2c1a]] as const) {
      s.tube(0, -0.31, 8, y, 0.001, y + 0.001, 0.11, color);
      s.box(0, y + 0.02, -0.305, 0.2, 0.2, 0.02, color, 'prop_white');
      s.box(0, y + 0.23, -0.38, 0.24, 0.03, 0.16, 0x121315);
    }
  },
  bin: (s) => {
    const green = 0x1e3328;
    turned(s, 10, [[0, 0.27], [0.07, 0.25], [0.85, 0.255], [0.88, 0.29], [0.92, 0.29]], green);
    for (const y of [0.2, 0.55]) s.tube(0, 0, 10, y, 0.262, y + 0.035, 0.262, 0x6a5426);
    turned(s, 10, [[0.92, 0.265], [1.06, 0.265]], 0x0c0d0e);
    turned(s, 10, [[1.06, 0.3], [1.14, 0.25], [1.2, 0.05]], green);
  },
  // GFX-MAP, step 111 (src/map/tables.ts).
  table: (s) => {
    s.tube(0, 0, 8, 0, 0.22, 0.04, 0.22, 0x22262a);
    s.tube(0, 0, 4, 0.04, 0.03, 0.7, 0.03, 0x22262a);
    s.tube(0, 0, 10, 0.71, 0.33, 0.75, 0.33, 0xe9e4da, 'prop_white', 1, true);
    s.box(-0.04, 0.75, 0.16, 0.12, 0.11, 0.12, 0x9a3a22, 'prop_white', 'prop_white', 0x5a7a40);
    s.box(-0.1, 0.75, -0.06, 0.065, 0.14, 0.065, 0xc9d6da);
    s.box(0.16, 0.75, -0.16, 0.11, 0.16, 0.014, 0x22262a);
    // Two bentwood chairs, bar by bar, turned as the near ones are (`cafeSet`): anything thicker is a box by comparison.
    for (const [d, yaw] of CHAIRS) {
      const [c, q] = [Math.cos(yaw), Math.sin(yaw)];
      const at = (x: number, y: number, z: number): P3 => [d * 0.56 + x * c + z * q, y, -x * q + z * c];
      const line = (r: number, ...l: P3[]): void => l.slice(1).forEach((b, n) => rod(s, l[n]!, b, r, 0x5a3218));
      s.tube(d * 0.56, 0, 7, 0.44, 0.212, 0.476, 0.212, 0x6a3f22, 'prop_white', 1, true);
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) line(0.017, at(a * 0.13, 0.45, b * 0.13), at(a * 0.182, 0, b * 0.182));
      line(0.018, at(-0.19, 0.45, 0.12), at(-0.19, 0.7, 0.16), at(-0.134, 0.834, 0.16), at(0, 0.89, 0.16), at(0.134, 0.834, 0.16), at(0.19, 0.7, 0.16), at(0.19, 0.45, 0.12));
      line(0.014, at(-0.11, 0.45, 0.15), at(-0.1, 0.72, 0.16), at(0, 0.79, 0.16), at(0.1, 0.72, 0.16), at(0.11, 0.45, 0.15));
    }
  },
  barrel: (s) => {
    turned(s, 10, [[0, 0.255], [0.45, 0.315], [0.9, 0.255]], 0x6a4728);
    for (const [y, r] of [[0.24, 0.302], [0.63, 0.306]] as const) s.tube(0, 0, 10, y, r, y + 0.045, r, 0x2a2c2e);
    s.tube(0, 0, 12, 0.9, 0.35, 0.945, 0.35, 0x4a2f1a, 'prop_white', 1, true);
    for (const [x, z, c] of [[0.12, 0.1, 0xb8701c], [-0.15, -0.04, 0xb0b8ba]] as const) s.box(x, 0.945, z, 0.07, 0.15, 0.07, c);
  },
  // GFX-MAP, step 384: the goods outside the shops (slice/stands.ts), as blocks of their colours.
  stand_blooms: (s) => {
    for (const [t, [y, z]] of TIERS.entries()) {
      s.box(0, y - 0.03, z, 1.32, 0.03, 0.22, 0x7a5a3a);
      for (const x of [-0.6, 0.6]) s.box(x, 0, z, 0.04, y - 0.03, 0.18, 0x664a2e);
      s.box(0, y, z, 1.22, 0.2, 0.17, 0x8d9096);
      s.box(0, y + 0.2, z, 1.24, 0.2, 0.16, 0x3f6a34);
      for (let c = 0; c < 5; c++) {
        const x = -0.52 + c * 0.26;
        s.box(x, y + 0.4, z, 0.27, 0.2, 0.2, BUNCH_TONE[standKind(t * 5 + c)]!);
      }
    }
  },
  stand_fruit: (s) => {
    s.box(0, 0.14, -0.29, 1.4, 0.4, 0.02, 0x2f6a3a);
    for (const x of [-0.62, 0.62]) for (const z of [-0.24, 0.26]) s.box(x, 0, z, 0.05, 0.5, 0.05, 0x664a2e);
    s.box(0, 0.5, 0, 1.4, 0.04, 0.6, 0x7a5a3a);
    for (let i = 0; i < 8; i++) s.box(-0.51 + (i % 4) * 0.34, i > 3 ? 0.64 : 0.54, i > 3 ? 0.13 : -0.15, 0.32, i > 3 ? 0.21 : 0.13, 0.27, 0xc9a878, 'prop_white', 'prop_white', FRUIT[i]!);
  },
  stand_books: (s) => {
    s.box(0, 0.12, 0.02, 1.23, 0.98, 0.44, 0x23483a);
    for (const y of [0.19, 0.65]) for (let i = 0; i < 6; i++) s.box(-0.49 + i * 0.196, y, -0.204, 0.19, 0.25 + (i % 3) * 0.03, 0.02, SPINES[(i * 3 + (y > 0.5 ? 2 : 0)) % SPINES.length]!);
    for (const x of [-0.6, 0.6]) for (const z of [-0.15, 0.19]) s.box(x, 0, z, 0.03, 0.12, 0.09, 0x18191b);
    for (const [i, x] of [-0.42, -0.12, 0.2, 0.46].entries()) s.box(x, 1.085, 0.02, 0.18, (2 + ((i * 3) % 4)) * 0.036, 0.24, SPINES[i * 2]!);
  },
  stand_cards: (s) => {
    s.tube(0, 0, 8, 0, 0.24, 0.03, 0.22, 0x1b1d20, 'prop_white', 1, true);
    s.tube(0, 0, 5, 0.03, 0.02, 1.76, 0.02, 0xb4b8bc);
    for (let y = 0; y < 6; y++) s.box(0, 0.41 + y * 0.205, 0, 0.32, 0.18, 0.32, [0x7fb0d8, 0xe9b46a, 0x8d8a80, 0xa9cbe0, 0xc0242a, 0x31476e][y]!);
  },
  // GFX-MAP, step 389: deliveries (slice/drops.ts).
  drop_kegs: (s) => {
    KEGS.forEach(([x, up], i) => {
      s.tube(x, 0.03, 8, up * 0.545, 0.19, up * 0.545 + 0.53, 0.19, 0xa9adb1, 'prop_white', 1, true);
      s.tube(x, 0.03, 8, up * 0.545 + 0.215, 0.198, up * 0.545 + 0.305, 0.198, i === 1 ? 0x1f4a37 : 0x8c1c22);
    });
    for (const x of [0.36, 0.64]) {
      s.box(x, 0.06, 0.12, 0.028, 1.12, 0.028, 0xa3222a);
      s.box(x, 0, 0.19, 0.05, 0.22, 0.22, 0x17181a);
    }
    for (const y of [0.34, 0.62, 0.9]) s.box(0.5, y, 0.12, 0.28, 0.025, 0.025, 0xa3222a);
    s.box(0.5, 0.02, 0.01, 0.3, 0.012, 0.22, 0x8a8e92);
  },
  // GFX-MAP, step 476: hired bicycles, standing and lying (slice/hireBikes.ts).
  hire_bike: hiredFar(HIRED.up),
  hire_down: hiredFar(HIRED.down),
  // GFX-MAP, step 473: along the kerb (slice/kerbThings.ts).
  cabinet: (s) => {
    s.box(0, 0, 0, 0.92, 0.07, 0.5, 0x9a968c);
    s.box(0, 0.07, 0, 0.82, 1.18, 0.41, 0x263b31);
    s.box(0, 1.25, 0, 0.88, 0.05, 0.47, 0x2c4437);
  },
  ...Object.fromEntries((['no_wait', 'no_stop'] as const).map((t) => [t, (s: TileSoup): void => {
    s.tube(0, 0, 6, 0, 0.034, 2.36, 0.031, 0x8b9094, 'prop_white', 1, true);
    s.box(0, 1.99, 0, 0.25, 0.32, 0.09, t === 'no_wait' ? 0xf2c31c : 0xf4f5f3);
    for (const z of [-0.047, 0.047]) {
      s.box(0, 2.13, z, 0.13, 0.13, 0.004, 0xc4161c);
      s.box(0, 2.15, z * 1.05, 0.085, 0.09, 0.004, 0x1f55a5);
    }
  }])),
  no_entry: (s) => {
    s.tube(0, 0.03, 6, 0, 0.037, 2.71, 0.037, 0x8b9094, 'prop_white', 1, true);
    const at = (i: number, r: number, z: number): P3 => [Math.cos((i / 12) * Math.PI * 2) * r, 2.36 + Math.sin((i / 12) * Math.PI * 2) * r, z];
    for (let i = 0; i < 12; i += 2) {
      s.quad([0, 2.36, -0.02], at(i + 2, 0.3, -0.02), at(i + 1, 0.3, -0.02), at(i, 0.3, -0.02), 'prop_white', 0xc4161c);
      s.quad([0, 2.36, -0.005], at(i, 0.3, -0.005), at(i + 1, 0.3, -0.005), at(i + 2, 0.3, -0.005), 'prop_white', 0x9a9ea2);
    }
    s.box(0, 2.31, -0.03, 0.45, 0.1, 0.01, 0xf2f2ee);
  },
  one_way: (s) => {
    s.tube(0, 0.03, 6, 0, 0.037, 2.66, 0.037, 0x8b9094, 'prop_white', 1, true);
    s.box(0, 1.98, -0.012, 0.38, 0.62, 0.014, 0x1f55a5);
    s.box(0, 2.05, -0.022, 0.068, 0.4, 0.004, 0xf2f2ee);
    s.box(0, 2.34, -0.022, 0.2, 0.1, 0.004, 0xf2f2ee);
  },
  bay_plate: (s) => {
    s.tube(0, 0, 6, 0, 0.034, 2.51, 0.031, 0x8b9094, 'prop_white', 1, true);
    s.box(0, 1.94, 0, 0.33, 0.52, 0.09, 0xe9ebe9);
    for (const z of [-0.047, 0.047]) s.box(0, 2.27, z, 0.15, 0.15, 0.004, 0x1f55a5);
  },
  pay_post: (s) => {
    s.box(0, 0, 0, 0.4, 0.03, 0.36, 0x9a968c);
    s.box(0, 0.03, 0, 0.3, 1.42, 0.25, 0x2b3034);
    s.box(0, 1.45, 0, 0.34, 0.05, 0.28, 0x1f4f8a);
    s.box(0, 1.5, 0, 0.32, 0.09, 0.25, 0x10192c);
    s.box(0, 0.98, 0.125, 0.25, 0.4, 0.012, 0x1f4f8a);
  },
  ...Object.fromEntries(Object.entries(PEDICABS.dress).map(([t, d]) => [t, (s: TileSoup) => pedicabFar(s, d)])),
  drop_crates: (s) => {
    for (let i = 0; i < 6; i++) s.box(-0.28, i * 0.165, 0, 0.66, 0.155, 0.46, i === 3 ? CRATES.grey : CRATES.blue);
    for (const b of [-0.1, 0.1]) s.box(-0.28, 0.98, b, 0.56, 0.06, 0.16, 0xb9793a);
    for (let i = 0; i < 3; i++) s.box(0.3, i * 0.285, 0.05, 0.35, 0.275, 0.35, CRATES.green);
    s.box(0.3, 0.845, 0.05, 0.28, 0.02, 0.28, 0xe8e8e2);
    s.box(0.58, 0, 0.02, 0.19, 0.3, 0.31, 0xa9834f);
  },
  stand_sleeves: (s) => {
    for (const x of [-0.62, 0.62]) for (const z of [-0.22, 0.24]) s.box(x, 0, z, 0.045, 0.56, 0.045, 0x4a3a2a);
    s.box(0, 0.2, 0.01, 1.28, 0.03, 0.46, 0x5a4632);
    s.box(0, 0.56, 0.01, 1.36, 0.03, 0.56, 0x5a4632);
    for (const [b, x] of [-0.45, 0, 0.45].entries()) {
      s.box(x, 0.59, 0.01, 0.42, 0.19, 0.52, 0xb08a5a);
      s.box(x, 0.23, 0.01, 0.36, 0.25, 0.36, 0xa9834f);
      for (let i = 0; i < 3; i++) s.box(x, 0.78, -0.14 + i * 0.19, 0.32, 0.13, 0.12, BLOOMS[(i * 3 + b * 2) % BLOOMS.length]!);
    }
  },
  // GFX-MAP, step 34 (src/map/backStreets.ts): seen from far off; the near ones are in slice/props.ts.
  wheelie: (s) => {
    for (const [x, body, lid] of [[-0.33, 0x1f4a32, 0x1a3d2a], [0.31, 0x3a3f44, 0x2c3034]] as const) {
      s.box(x, 0.06, 0, 0.5, 0.9, 0.58, body);
      s.box(x, 0.94, 0, 0.57, 0.06, 0.66, lid);
    }
  },
  sacks: (s) => {
    s.box(0.32, 0, 0.03, 0.6, 0.05, 0.48, 0xa9834f);
    for (const [x, z, r, h, c] of [[-0.3, 0.08, 0.3, 0.44, 0x141516], [0.12, 0.12, 0.27, 0.44, 0x1b1c1e], [-0.08, -0.18, 0.24, 0.32, 0x141516], [0.42, 0.02, 0.22, 0.38, 0xc8651f]] as const) {
      s.tube(x, z, 6, 0, r, h * 0.6, r * 0.95, c);
      s.tube(x, z, 6, h * 0.6, r * 0.95, h, r * 0.3, c, 'prop_white', 1, true);
    }
  },
  // (Step 409.)
  cartons: (s) => {
    s.box(-0.3, 0, 0.2, 0.62, 0.42, 0.2, 0xa37d50);
    s.box(-0.3, 0.42, 0.25, 0.6, 0.4, 0.18, 0xb08a5a);
    s.box(0.28, 0, 0.1, 0.52, 0.363, 0.42, 0xb08a5a);
    s.box(0.3, 0.363, 0.12, 0.42, 0.28, 0.36, 0xbd9868);
    s.box(-0.12, 0, -0.14, 0.4, 0.27, 0.36, 0xa37d50);
    s.tube(0.5, -0.16, 6, 0, 0.17, 0.2, 0.16, 0x8fb0b8);
    s.tube(0.5, -0.16, 6, 0.2, 0.16, 0.33, 0.05, 0x8fb0b8, 'prop_white', 1, true);
  },
  castoff: (s) => {
    for (let i = 0; i < 4; i++) s.box(-0.2, i * 0.455, 0.13 + i * 0.055, 0.88, 0.455, 0.19, 0xc6c2b6);
    for (const x of [0.19, 0.53]) {
      s.box(x, 0, -0.2, 0.04, 0.44, 0.04, 0x8a5c34);
      s.box(x, 0, 0.13, 0.04, 0.9, 0.04, 0x8a5c34);
    }
    s.box(0.36, 0.43, -0.06, 0.42, 0.03, 0.4, 0x8a5c34);
    s.box(0.36, 0.46, -0.08, 0.47, 0.35, 0.32, 0x4a3020);
    s.box(0.31, 0.52, -0.245, 0.28, 0.23, 0.01, 0x1c2624);
    s.tube(-0.56, 0.07, 6, 1.17, 0.16, 1.39, 0.1, 0xc77f5a);
  },
  bench: (s) => {
    // Slat by slat, so that the street shows between them as it does through the near one.
    const wood = 0x8a5a34;
    for (let i = 0; i < 5; i++) s.box(0, 0.42, -0.2 + i * 0.1, 1.7, 0.035, 0.075, wood);
    for (let i = 0; i < 3; i++) s.box(0, 0.55 + i * 0.11, 0.21 + i * 0.02, 1.7, 0.08, 0.03, wood);
    for (const x of [-0.72, 0.72]) {
      s.box(x, 0, -0.1, 0.06, 0.05, 0.56, C.metal);
      s.box(x, 0.04, -0.24, 0.055, 0.38, 0.06, C.metal);
      s.box(x, 0.04, 0.16, 0.055, 0.4, 0.06, C.metal);
      s.box(x, 0.44, 0.24, 0.055, 0.42, 0.06, C.metal);
      s.box(x, 0.62, -0.09, 0.05, 0.045, 0.36, C.metal);
    }
  },
  // Two striped planks on feet, and the board that says so.
  street_board: (s) => {
    const W = PEOPLE_STREET.board.width;
    for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) {
      s.box(x, 0, 0, 0.1, 0.06, 0.7, 0x2a2c2e);
      s.box(x, 0, 0, 0.07, 1.75, 0.07, 0x8a8f94);
    }
    for (const y of [0.35, 0.72]) for (let i = 0; i < 6; i++) s.box(-W / 2 + (W / 6) * (i + 0.5), y, -0.05, W / 6, 0.2, 0.04, i % 2 ? 0xf2efe6 : 0xc03020);
    // No cars: a red ring round a small sad one. (ROAD CLOSED is what the edge of the map says, and means.)
    const disc = (r: number, z: number, color: number): void => {
      for (let i = 0; i < 12; i++) {
        const at = (k: number): P3 => [Math.cos((k / 12) * Math.PI * 2) * r, 1.75 + Math.sin((k / 12) * Math.PI * 2) * r, z];
        s.tri(at(i + 1), at(i), [0, 1.75, z], [0, 0], [0.1, 0], [0.1, 0.1], 'prop_white', color);
      }
    };
    s.box(0, 0.7, 0, 0.07, 0.9, 0.07, 0x8a8f94);
    disc(0.5, -0.06, 0xc02a22);
    disc(0.38, -0.075, 0xf2efe6);
    for (const [y, w, h] of [[1.64, 0.5, 0.13], [1.77, 0.28, 0.12]] as const) s.quad([w / 2, y, -0.09], [-w / 2, y, -0.09], [-w / 2, y + h, -0.09], [w / 2, y + h, -0.09], 'prop_white', 0x17181a);
    for (const x of [-0.15, 0.15]) s.box(x, 1.58, -0.08, 0.1, 0.08, 0.02, 0x17181a);
  },
  bike_rack: (s) => {
    const steel = 0x5a6064;
    for (const x of [-1, 1]) {
      s.box(x * 0.35, 0, 0, 0.05, 0.66, 0.05, steel);
      s.box(x * 0.325, 0.65, 0, 0.055, 0.1, 0.05, steel);
    }
    s.box(0, 0.75, 0, 0.6, 0.055, 0.05, steel);
  },
  bus_stop: (s) => {
    s.tube(0, 0, 5, 0, 0.06, 2.9, 0.05, C.metal);
    s.box(0.32, 2.15, 0, 0.62, 0.75, 0.05, 0xffffff, 'busflag', 'prop_white', C.metal);
    // Shelter: roof, glass back and one end panel.
    s.box(1.9, 2.25, 0.9, 2.8, 0.1, 1.3, 0x23262a);
    s.box(1.9, 0.2, 1.5, 2.7, 2.0, 0.04, 0x9fb2b8, 'tower_ring');
    // The advert is lit at night, as the near one is (step 60): its colours and lines of type, by eye.
    s.box(3.3, 0.12, 0.92, 0.1, 2.1, 1.1, 0x3a3f42);
    for (const d of [-1, 1]) {
      const strip = (y0: number, y1: number, w: number, color: number, out = 0.054): void =>
        s.quad([3.3 + d * out, y0, 0.92 + (d * w) / 2], [3.3 + d * out, y0, 0.92 - (d * w) / 2], [3.3 + d * out, y1, 0.92 - (d * w) / 2], [3.3 + d * out, y1, 0.92 + (d * w) / 2], 'glow_white', color);
      for (const [i, c] of [0x7a2c39, 0x5d2c40, 0x3f2c47, 0x202e50].entries()) strip(0.32 + i * 0.425, 0.32 + (i + 1) * 0.425, 1, c);
      strip(1.6, 1.72, 0.76, 0xa8a8a8, 0.058);
      strip(1.2, 1.4, 0.84, 0xa8a8a8, 0.058);
      strip(0.62, 0.68, 0.7, 0x8a8a8a, 0.058);
    }
    for (const x of [0.55, 3.25]) s.box(x, 0, 1.5, 0.07, 2.25, 0.07, C.metal);
    s.box(1.9, 0.5, 1.2, 2.2, 0.06, 0.3, 0xa3221c);
  },
};

/**
 * The tree seen from far off. `leaf` is no longer drawn into (step 47: the crown is the near tree's clumps, as masses
 * in its green, where it was crossed cards of a paler one).
 */
export function farTree(trunk: TileSoup, _leaf: TileSoup, seed: number, room?: number, soft = false): void {
  const h = (3 + hash(seed) * 1.6) * (treeRise(seed, room) / treeRise(seed));
  // Plane tree: pale blotchy trunk, a couple of limbs, and an iron grille at the foot.
  const kind = GFX.tree.kinds[treeKind(seed)]!;
  // (The near trunk's picture is of a middling tone: the far one, plain, is that much darker.)
  const bark = (k: number): number => new THREE.Color(kind.bark).multiplyScalar(k).getHex();
  trunk.tube(0, 0, 7, 0, 0.3, 0.5, 0.24, bark(0.27));
  trunk.tube(0, 0, 7, 0.5, 0.24, h + 0.9, 0.15, bark(0.32));
  for (const [a, l] of [[0.6, 1.5], [2.8, 1.3], [4.6, 1.4]] as const) {
    const x = Math.cos(a + seed) * l;
    const z = Math.sin(a + seed) * l;
    trunk.quad([-0.07, h - 0.4, 0], [0.07, h - 0.4, 0], [x + 0.04, h + 1.4, z], [x - 0.04, h + 1.4, z], 'prop_white', bark(0.27), [0, 0, 0.1, 0.3]);
  }
  // Step 287: on a lawn, a round of bare earth.
  if (soft) trunk.tube(0, 0, 8, 0, 0.7, 0.05, 0.4, GFX.tree.foot.far, 'prop_white', 1, true);
  else trunk.quad([-0.6, 0.02, 0.6], [0.6, 0.02, 0.6], [0.6, 0.02, -0.6], [-0.6, 0.02, -0.6], 'gnd_setts', 0x8a8780, [0, 0, 0.5, 0.5]);
  const green = new THREE.Color(kind.leaf);
  const F = GFX.tree.far;
  for (const c of farCrown(seed, room)) {
    const [under, top] = farShade(c, seed, room).map((k) => green.clone().multiplyScalar(k).getHex()) as [number, number];
    trunk.round = [c.x, c.y, c.z];
    // A little bigger than the clump: five sides fall short of a round, and the near one has leaves standing out of it.
    const r = c.r * kind.swell;
    const up = c.up * kind.swell;
    trunk.mass(c.x, c.z, F.sides, [c.y - up, r * F.foot], [c.y, r], [c.y + up * F.top, r * F.cap], under, top, 'gnd_grass');
  }
  trunk.round = null;
}

/** A timber trough with a hedge in it that nobody has been asked to water. */
function planter(s: TileSoup, leaf: TileSoup, seed: number, planting = -1): void {
  s.box(0, 0.08, 0, 1.7, 0.5, 0.56, C.wood, 'prop_white', 'prop_white', 0x3a2d20);
  for (const x of [-0.72, 0.72]) s.box(x, 0, 0, 0.16, 0.1, 0.5, C.metal);
  for (const y of [0.12, 0.44]) s.box(0, y, 0, 1.74, 0.07, 0.6, 0x5c4229);
  // With a detailed one to change over to, as high and as dark as that one's planting; otherwise its own.
  const h = planting < 0 ? 0.5 + hash(seed) * 0.4 : hedgeTop(planting) - 0.55;
  const shade = planting < 0 ? 1 : GFX.furniture.planter.plantings[planting]!.leaf;
  const tint = new THREE.Color(hash(seed + 2) < 0.5 ? 0x9ab07c : 0x8fa070).multiplyScalar(Math.min(1.15, shade)).getHex();
  if (planting >= 0) {
    // Step 39: the clipped box of the detailed one, clump for clump, as low domes; no leaf cards, which read as another plant.
    const green = new THREE.Color(GFX.tree.leaf);
    for (const c of hedgeClumps(planting)) {
      const col = green.clone().multiplyScalar(c.tone * GFX.furniture.planter.farTone).getHex();
      s.tube(c.x, c.z, 7, 0.56, c.r * 0.62, c.y, c.r, col);
      s.tube(c.x, c.z, 7, c.y, c.r, c.y + c.r * 0.55, c.r * 0.78, col);
      s.tube(c.x, c.z, 7, c.y + c.r * 0.55, c.r * 0.78, c.top, c.r * 0.3, col, 'prop_white', 1, true);
    }
    for (const f of flowerSpots(planting)) s.box(f.x, f.y - f.r, f.z, f.r * 1.8, f.r * 1.8, f.r * 1.8, f.color);
    return;
  }
  for (const [x, a] of [[-0.45, 0.3], [0.05, 1.2], [0.5, 2.2], [0, 0]] as const) {
    const dx = Math.cos(a) * (a === 0 ? 0.85 : 0.5);
    const dz = Math.sin(a) * 0.5;
    leaf.quad([x - dx, 0.45, -dz], [x + dx, 0.45, dz], [x + dx, 0.55 + h, dz], [x - dx, 0.55 + h, -dz], hash(seed + x) < 0.5 ? 'leaves_a' : 'leaves_b', tint, [0.05, 0.05, 0.95, 0.5]);
  }
}

/** A finger post whose board points (forward) into a cut-through, with its name on both faces. */
export function cutPost(s: TileSoup, kind: Cut['kind'], out: boolean): void {
  const { length: L, height: H, at } = CUTS.sign;
  const [top, foot] = CUT_ROWS[kind === 'mews' ? 'mews' : 'through'];
  const tip = H * 0.55;
  // Where the board starts: just past the post, or a board's length before it.
  const from = out ? L + tip - 0.1 : -0.12;
  s.tube(0, 0, 8, 0, 0.16, 0.5, 0.11, 0x14181a);
  s.tube(0, 0, 8, 0.5, 0.075, at + H + 0.12, 0.065, 0x14181a);
  s.tube(0, 0, 8, at + H + 0.12, 0.13, at + H + 0.34, 0.02, 0x7dffb0, 'glow_white', 1, true);
  if (out) s.box(0, at + H + 0.02, from / 2, 0.05, 0.07, from, 0x14181a);
  for (const side of [-1, 1]) {
    const x = side * 0.05;
    const [z0, z1] = side > 0 ? [from, from - L] : [from - L, from];
    s.quad([x, at, z0], [x, at, z1], [x, at + H, z1], [x, at + H, z0], 'cut_sign', 0xffffff, [0, foot, 1, top]);
    const a: P3 = [x, at - H * 0.14, from - L];
    const b: P3 = [x, at + H * 1.14, from - L];
    const c: P3 = [x, at + H / 2, from - L - tip];
    if (side > 0) s.tri(a, c, b, [0, 0], [1, 0.5], [0, 1], 'glow_white', 0x7dffb0);
    else s.tri(c, a, b, [1, 0.5], [0, 0], [0, 1], 'glow_white', 0x7dffb0);
    const [p1, p0] = CUT_ROWS.plate;
    const [w0, w1] = side > 0 ? [from, from - L] : [from - L, from];
    s.quad([x, at - 0.36, w0], [x, at - 0.36, w1], [x, at - 0.08, w1], [x, at - 0.08, w0], 'cut_sign', 0xffffff, [0, p0, 1, p1]);
  }
}

/** Painted arrows running forward from the frame's origin: a green patch cut up into chevrons, light and green by turns (step 155). */
export function cutPaint(s: TileSoup): void {
  const { length: L, width, rim, chevrons: n, share, rise, green, light } = CUTS.paint;
  const w = width / 2;
  const put = (color: number, x0: number, z0: number, x1: number, z1: number, x2: number, z2: number, x3: number, z3: number): void =>
    s.quad([x0, 0, z0], [x1, 0, z1], [x2, 0, z2], [x3, 0, z3], 'prop_white', color, [0, 0, 0.1, 0.1]);
  s.flat = true;
  // The green round the outside.
  put(green, -w, 0, w, 0, w, -rim, -w, -rim);
  put(green, -w, rim - L, w, rim - L, w, -L, -w, -L);
  const [a, near, far] = [w - rim, -rim, rim - L];
  for (const x of [-1, 1]) put(green, x < 0 ? -w : a, near, x < 0 ? -a : w, near, x < 0 ? -a : w, far, x < 0 ? -w : a, far);
  // Inside it, bands across that come to a point in the middle; the first and last are cut off square.
  const pitch = (near - far - rise) / (n + (1 - share));
  const edge = (k: number): number => near - pitch * (1 - share) - k * pitch;
  /** Where a band's edge, `z` at the sides, is at the sides and in the middle. */
  const half = (color: number, z0: number, z1: number, c0: number, c1: number): void => {
    put(color, -a, z0, 0, c0, 0, c1, -a, z1);
    put(color, 0, c0, a, z0, a, z1, 0, c1);
  };
  half(green, near, edge(0), near, edge(0) - rise);
  for (let k = 0; k < n; k++) {
    const [z0, z1] = [edge(k), edge(k) - pitch * share];
    half(light, z0, z1, z0 - rise, z1 - rise);
    const z2 = k + 1 < n ? edge(k + 1) : far;
    half(green, z1, z2, z1 - rise, k + 1 < n ? z2 - rise : far);
  }
  s.flat = false;
}

/** A closure board over the barriers: what is shut, and why not to mind. */
function edgeSign(s: TileSoup, side: EdgeSide): void {
  const { width: W, foot, height: H } = EDGE.sign;
  for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) s.tube(x, 0.06, 6, 0, 0.045, foot + H * 2 + 0.05, 0.04, 0x8a8f94);
  const z = -0.02;
  for (const [k, row] of [[0, EDGE_ROWS[side]], [1, EDGE_ROWS.closed]] as const) {
    const y = foot + k * (H + 0.03);
    s.quad([W / 2, y, z], [-W / 2, y, z], [-W / 2, y + H, z], [W / 2, y + H, z], 'edge_sign', 0xffffff, [0, row[1], 1, row[0]]);
    s.quad([-W / 2, y, z + 0.03], [W / 2, y, z + 0.03], [W / 2, y + H, z + 0.03], [-W / 2, y + H, z + 0.03], 'prop_white', 0x8a8f94);
  }
}

/** A lit blade over a ride shop's door, seen from along the street, and a tag by each ride in the row outside. */
export function rideSign(s: TileSoup): void {
  const row = (r: readonly [number, number], x0: number, x1: number, y0: number, y1: number, z: number): void => {
    s.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], 'ride_sign', 0xffffff, [0, r[1], 1, r[0]]);
  };
  // Blade: stands out from the wall, read from both ways along the street.
  const b: readonly [number, number] = RIDE_ROWS.board;
  for (const side of [-1, 1]) {
    const x = side * 0.05;
    const [z0, z1] = side > 0 ? [0.9, -1.5] : [-1.5, 0.9];
    s.quad([x, 3.5, z0], [x, 3.5, z1], [x, 4.7, z1], [x, 4.7, z0], 'ride_sign', 0xffffff, [0, b[1], 1, b[0]]);
    const t: readonly [number, number] = RIDE_ROWS.stop;
    s.quad([x, 2.85, z0], [x, 2.85, z1], [x, 3.45, z1], [x, 3.45, z0], 'ride_sign', 0xffffff, [0, t[1], 1, t[0]]);
  }
  // Step 156: an iron arm out of the wall that it hangs from (there was a post that stood on nothing).
  s.box(0, 4.72, (RIDE_SIGN.wall - 1.55) / 2, 0.08, 0.08, RIDE_SIGN.wall + 1.55, 0x14181a);
  s.box(0, 4.5, RIDE_SIGN.wall, 0.24, 0.9, 0.06, 0x14181a);
  // And a stand under each tag.
  for (const { off } of PARKED) {
    row(RIDE_ROWS.tag, off - 0.35, off + 0.35, 1.25, 1.6, RIDE_SIGN.tag);
    s.box(off, 0, RIDE_SIGN.tag + 0.03, 0.03, 1.5, 0.03, 0x14181a);
    s.box(off, 0, RIDE_SIGN.tag + 0.03, 0.34, 0.03, 0.34, 0x14181a);
  }
}

/** A striped shelter with the flap down. */
function worksTent(s: TileSoup): void {
  const n = 8;
  for (let k = 0; k < n; k++) {
    const x0 = -1.1 + (k / n) * 2.2;
    const x1 = -1.1 + ((k + 1) / n) * 2.2;
    const c = k % 2 ? 0xf2efe6 : 0xc03020;
    for (const z of [-0.9, 0.9]) s.quad([z < 0 ? x1 : x0, 0, z], [z < 0 ? x0 : x1, 0, z], [z < 0 ? x0 : x1, 1.5, z], [z < 0 ? x1 : x0, 1.5, z], 'prop_white', c);
    s.quad([x1, 1.5, -0.95], [x0, 1.5, -0.95], [x0, 2.15, 0], [x1, 2.15, 0], 'prop_white', c);
    s.quad([x0, 1.5, 0.95], [x1, 1.5, 0.95], [x1, 2.15, 0], [x0, 2.15, 0], 'prop_white', c);
  }
  for (const x of [-1.1, 1.1]) {
    s.quad([x, 0, -0.9], [x, 0, 0.9], [x, 1.5, 0.9], [x, 1.5, -0.9], 'prop_white', 0xe6e2d8);
    s.tri([x, 1.5, -0.95], [x, 1.5, 0.95], [x, 2.15, 0], [0, 0], [1, 0], [0.5, 1], 'prop_white', 0xe6e2d8);
  }
  // Two chairs and an urn, in use since the morning.
  for (const x of [-0.5, 0.35]) s.box(x, 0, -1.5, 0.42, 0.44, 0.42, 0x2f5d8a);
  s.box(1.35, 0, -1.3, 0.5, 0.7, 0.5, 0x6b5138);
  s.tube(1.35, -1.3, 8, 0.7, 0.14, 1.1, 0.14, 0xb9bec2, 'prop_white', 1, true);
}

/** Spoil, slabs and cones round a hole nobody is in. */
function worksHeap(s: TileSoup): void {
  s.tube(0, 0, 9, 0, 1.3, 0.75, 0.25, 0x6b5a45, 'prop_white', 1, true);
  s.tube(0.9, 0.5, 8, 0, 0.8, 0.45, 0.15, 0x7a6850, 'prop_white', 1, true);
  for (let k = 0; k < 3; k++) s.box(-1.7, k * 0.12, 0.2, 0.9, 0.11, 0.6, k % 2 ? 0xa9a69c : 0x9b988e);
  for (const [x, z] of [[-1.2, -1.4], [0, -1.7], [1.2, -1.4]] as const) {
    s.tube(x, z, 8, 0, 0.2, 0.7, 0.04, 0xe06a28, 'prop_white', 1, true);
    s.tube(x, z, 8, 0.28, 0.135, 0.46, 0.1, 0xf2efe6);
  }
}

/** Everything in one 128 m square. */
class Chunk {
  readonly solid: TileSoup;
  /** Props with a fine model (slice/props.ts): hidden near the camera, where that takes over. */
  readonly near: TileSoup;
  /** Per vertex of `near`: where its prop stands (x, z). */
  readonly at = new Growing(new Float32Array(0));
  readonly leaf: TileSoup;
  /** The leaves of trees with a fine model, and where each stands. */
  readonly nearLeaf: TileSoup;
  readonly atLeaf = new Growing(new Float32Array(0));
  readonly paint: TileSoup;
  readonly shade: number[] = [];
  /** GFX-MAP: the shade of trees that have a fine model, which throws a real shadow: dropped near the camera with the far tree. */
  readonly shadeNear: number[] = [];

  constructor(tight: boolean) {
    [this.solid, this.near, this.leaf, this.nearLeaf, this.paint] = [new TileSoup(tight), new TileSoup(tight), new TileSoup(tight), new TileSoup(tight), new TileSoup(tight)];
  }
}

/** The stronger of the two kinds of lamp: the other is as much weaker in its own colour. */
const POOL_GAIN = Math.max(DRESSING.lampPool.white.gain, DRESSING.lampPool.amber.gain);

/** The glow round every light in the street: what shows by day too, and what does not. */
class Glow {
  readonly night = new CoronaSoup();
  readonly always = new CoronaSoup();
  add(x: number, y: number, z: number, color: number, size: number, dayLevel = 0, fx = 0, fz = 0): void {
    (dayLevel > 0 ? this.always : this.night).add(x, y, z, color, size, dayLevel, fx, fz);
  }
}

/** Per-frame switches the atmosphere drives. */
export interface Dressing {
  root: THREE.Group;
  /** 0 = lamps off, 1 = full night. */
  setLamps: (k: number) => void;
  /** Every lamp's light on the ground: x, z; how far; red, green, blue (`lampPicture`). */
  lights: { at: readonly number[]; reach: readonly number[]; level: readonly number[] };
  /** Leave out the props in `fine` within r of (x, z): their fine models stand there instead. */
  /** Drop the far models of props that have a fine one within `r` of (x, z); from there they come in a pixel at a time between `from` and `to` m from the lens. */
  hideNear: (x: number, z: number, r: number, from?: number, to?: number) => void;
  /** All the far props, near the camera too (`nearHide`). */
  whole: (on: boolean) => void;
}

/**
 * Street furniture and trees from nav.json, merged per 128 m chunk so they
 * frustum-cull and cost a handful of draw calls. Nothing here has collision.
 */
export const buildDressing = (...a: Parameters<typeof dressing>): Dressing => atOnce(dressing(...a));
/** LOAD: in parts. */
export function* dressing(nav: NavData, bushes: readonly { x: number; z: number }[] = [], fine: ReadonlySet<string> = new Set(), light = false): Generator<void, Dressing> {
  /** Built, so let go of what it was built from; on a phone also packed (MOBILE). */
  const built = (soup: TileSoup, g: THREE.BufferGeometry): THREE.BufferGeometry => {
    soup.clear();
    return light ? packGeometry(g) : g;
  };
  const chunks = new Map<string, Chunk>();
  // Step 123: the whole map's lamp light in one mesh and its glow in two: few triangles, and 27 meshes in view by the square.
  const pool = { at: [] as number[], size: [] as number[], level: [] as number[] };
  const glow = new Glow();
  const chunkAt = (x: number, z: number): Chunk => {
    const key = `${Math.floor(x / DRESSING.chunkSize)}_${Math.floor(z / DRESSING.chunkSize)}`;
    let c = chunks.get(key);
    if (!c) chunks.set(key, (c = new Chunk(light)));
    return c;
  };
  const k = nav.kerbHeight;

  // The bushes phones go into: a knee-high clump, beside the path rather than on it.
  bushes.forEach((b, i) => {
    const c = chunkAt(b.x, b.z);
    c.leaf.frame(b.x + 1.3, k, b.z + 0.9, hash(i) * 3);
    for (let q = 0; q < 6; q++) {
      const a = (q / 6) * Math.PI;
      const dx = Math.cos(a) * 1.15;
      const dz = Math.sin(a) * 1.15;
      c.leaf.quad([-dx, -0.15, -dz], [dx, -0.15, dz], [dx, 1.35, dz], [-dx, 1.35, -dz], q % 2 ? 'leaves_a' : 'leaves_b', 0x8fa070, [0.02, 0.02, 0.98, 0.98]);
    }
    c.leaf.quad([-1.1, 0.8, 1.1], [1.1, 0.8, 1.1], [1.1, 0.8, -1.1], [-1.1, 0.8, -1.1], 'leaves_a', 0xa0b080, [0.02, 0.02, 0.98, 0.98]);
    c.shade.push(b.x + 1.3, b.z + 0.9);
  });

  for (const [i, p] of nav.props.entries()) {
    if (i % 64 === 0) yield;
    const c = chunkAt(p.x, p.z);
    const heading = p.h ?? hash(i) * Math.PI * 2;
    c.solid.frame(p.x, p.y ?? k, p.z, heading);
    if (p.type === 'planter') {
      // GFX-MAP: with a fine model (slice/furniture.ts) the far one is dropped near the camera like the other props.
      const near = fine.has('planter');
      const [body, leaf] = near ? [c.near, c.nearLeaf] : [c.solid, c.leaf];
      const from = [body.count, leaf.count];
      if (near) body.frame(p.x, p.y ?? k, p.z, heading);
      leaf.frame(p.x, p.y ?? k, p.z, heading);
      planter(body, leaf, i, near ? plantingOf(p.x, p.z, GFX.furniture.planter.plantings.length) : -1);
      if (near) {
        for (let v = from[0]!; v < body.count; v++) c.at.push(p.x, p.z);
        for (let v = from[1]!; v < leaf.count; v++) c.atLeaf.push(p.x, p.z);
      }
      continue;
    }
    if (p.type === 'tree') {
      // GFX-MAP: with a fine model (slice/tree.ts) the far tree is dropped near the camera like the other props.
      const near = fine.has('tree');
      const [trunk, leaf] = near ? [c.near, c.nearLeaf] : [c.solid, c.leaf];
      const from = [trunk.count, leaf.count];
      if (near) trunk.frame(p.x, k, p.z, heading);
      leaf.frame(p.x, k, p.z, 0);
      farTree(trunk, leaf, i, p.room, p.soft);
      if (near) {
        for (let v = from[0]!; v < trunk.count; v++) c.at.push(p.x, p.z);
        for (let v = from[1]!; v < leaf.count; v++) c.atLeaf.push(p.x, p.z);
      }
      (near ? c.shadeNear : c.shade).push(p.x, p.z);
      continue;
    }
    const soup = fine.has(p.type) ? c.near : c.solid;
    const from = soup.count;
    if (soup === c.near) soup.frame(p.x, p.y ?? k, p.z, heading);
    if (p.type === 'lamp' && p.s === 1) tallLamp(soup);
    else MODELS[p.type]?.(soup, i);
    if (p.type === 'bike_rack' && p.s) lockedFar(soup, p.s);
    if (soup === c.near) for (let v = from; v < soup.count; v++) c.at.push(p.x, p.day ? p.z + AWAY_MARK : p.z);
    const E = EFFECTS.corona;
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    const light = lightBelow(p.type, p.s, p.x, p.z, heading);
    if (light) {
      const kind = light.white ? DRESSING.lampPool.white : DRESSING.lampPool.amber;
      pool.at.push(light.x, light.z);
      pool.size.push(light.r);
      pool.level.push(...new THREE.Color(kind.color).multiplyScalar((light.level * kind.gain) / POOL_GAIN).toArray());
    }
    if (p.type === 'lamp') {
      if (p.s === 1) {
        for (const s of [-0.85, 0.85]) glow.add(p.x + Math.cos(heading) * s, k + 6.5, p.z + Math.sin(heading) * s, EFFECTS.colors.lampWhite, E.lamp * 0.5);
      } else {
        glow.add(p.x + fx * 1.3, k + 5.38, p.z + fz * 1.3, EFFECTS.colors.lampAmber, E.lamp);
      }
    } else if (p.type === 'passage_lamp') glow.add(p.x, p.y! - 0.2, p.z, EFFECTS.colors.lampWhite, E.lamp * 0.35, E.dayLevel);
    else if (p.type === 'wall_lamp') glow.add(p.x + fx * 0.42, p.y! - 0.02, p.z + fz * 0.42, EFFECTS.colors.lampAmber, E.lamp * 0.5);
    else if (p.type === 'garden_lamp') glow.add(p.x, k + GFX.gardenLamp.tall, p.z, EFFECTS.colors.lampAmber, E.lamp * 0.7);
    else if (p.type === 'lantern') glow.add(p.x, p.y!, p.z, EFFECTS.colors.lampAmber, E.lamp * (p.s === 2 ? 0.4 : 0.7));
    else if (p.type === 'belisha') glow.add(p.x, k + 2.72, p.z, EFFECTS.colors.belisha, E.belisha, E.dayLevel, ...BLINK);
  }

  // Step 541: the lamps along the building sites' hoardings (`slice/site.ts` has them).
  for (const [x, z] of siteLamps(nav)) {
    const L = GFX.site.lamps;
    pool.at.push(x, z);
    pool.size.push(L.reach);
    pool.level.push(...new THREE.Color(DRESSING.lampPool.white.color).multiplyScalar((L.level * DRESSING.lampPool.white.gain) / POOL_GAIN).toArray());
    glow.add(x, k + BAKE.sites.hoarding + 0.05, z, EFFECTS.colors.lampWhite, EFFECTS.corona.lamp * 0.3);
  }

  for (const cut of CUT_LIST) {
    for (const q of cut.signs) {
      const c = chunkAt(q.x, q.z);
      // Step 155: it has a fine model too.
      const soup = fine.has('cut_sign') ? c.near : c.solid;
      const from = soup.count;
      soup.frame(q.x, k, q.z, q.h);
      cutPost(soup, cut.kind, q.out === true);
      if (soup === c.near) for (let v = from; v < soup.count; v++) c.at.push(q.x, q.z);
      glow.add(q.x, k + CUTS.sign.at + CUTS.sign.height + 0.25, q.z, 0x7dffb0, EFFECTS.corona.belisha * 0.7, EFFECTS.corona.dayLevel);
    }
    for (const q of cut.paint) {
      const c = chunkAt(q.x, q.z);
      c.paint.frame(q.x, q.y + 0.035, q.z, q.h);
      cutPaint(c.paint);
    }
  }

  // Ride shops: a blade over the door, and what they sell lined up outside.
  // GFX-MAP, step 17: with detailed ones near the camera (`slice/parked.ts`), the far ones are dropped there like the props.
  const solidRides = new Map<Chunk, THREE.BufferGeometry[]>();
  const nearRides = new Map<Chunk, THREE.BufferGeometry[]>();
  const rideAt = new Map<Chunk, number[]>();
  for (const spot of parkedSpots(nav.venues)) {
    const c = chunkAt(spot.x, spot.z);
    const ride = RIDES[spot.id];
    // Leant on its stand with the front wheel turned, as the detailed one is (`GFX.parked`): the two change over in place.
    const base = new THREE.Matrix4().makeRotationY(-spot.turn).setPosition(spot.x, k, spot.z).multiply(new THREE.Matrix4().makeRotationZ(-GFX.parked.lean));
    const steered = base.clone().multiply(new THREE.Matrix4().makeRotationY(-GFX.parked.steer).setPosition(0, 0, ride.forkZ));
    const into = fine.has('ride') ? nearRides : solidRides;
    const put = (geometry: THREE.BufferGeometry, x: number, y: number, z: number, frame = base): void => {
      const g = geometry.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z).premultiply(frame));
      if (light) packGeometry(g);
      const list = into.get(c);
      if (list) list.push(g);
      else into.set(c, [g]);
      if (into === nearRides) {
        const at = rideAt.get(c) ?? [];
        for (let v = 0; v < g.getAttribute('position').count; v++) at.push(spot.x, spot.z);
        rideAt.set(c, at);
      }
    };
    put(ride.frame(), 0, 0, 0);
    put(ride.fork(), 0, 0, 0, steered);
    put(ride.wheel(), 0, ride.wheelRadius, ride.axleZ, steered);
    put(ride.wheel(), 0, ride.wheelRadius, ride.rearZ);
  }
  for (const v of nav.venues) {
    if (v.kind !== 'bikes') continue;
    const c = chunkAt(v.x, v.z);
    const soup = fine.has('ride_sign') ? c.near : c.solid;
    const from = soup.count;
    soup.frame(v.x, k, v.z, v.h);
    rideSign(soup);
    if (soup === c.near) for (let n = from; n < soup.count; n++) c.at.push(v.x, v.z);
    for (const y of [4.1, 3.15]) for (const z of [-1.5]) glow.add(v.x + Math.sin(v.h) * -z, k + y, v.z - Math.cos(v.h) * -z, 0xffc62e, EFFECTS.corona.belisha * 0.8, EFFECTS.corona.dayLevel);
  }

  // The closures: lamps on the barriers (which are Barriers.ts), boards over them, works behind.
  EDGE_PLAN.panels.forEach((p, i) => {
    if (i % 3 !== 0) return;
    glow.add(p.x, p.y + 1.2, p.z, EDGE_LAMP, EFFECTS.corona.belisha * 0.5, EFFECTS.corona.dayLevel);
  });
  for (const q of EDGE_PLAN.signs) {
    const c = chunkAt(q.x, q.z);
    // GFX-MAP: a board has a fine model too, so near the camera this one stands down like the other props.
    const soup = fine.has('edge_sign') ? c.near : c.solid;
    const from = soup.count;
    soup.frame(q.x, q.y, q.z, q.h);
    edgeSign(soup, q.side);
    if (soup === c.near) for (let v = from; v < soup.count; v++) c.at.push(q.x, q.z);
  }
  for (const q of EDGE_PLAN.works) {
    const c = chunkAt(q.x, q.z);
    // Step 259: with a fine model near the camera, like the boards.
    const soup = fine.has(`works_${q.kind}`) ? c.near : c.solid;
    const from = soup.count;
    soup.frame(q.x, q.y, q.z, q.h);
    if (q.kind === 'tent') worksTent(soup);
    else worksHeap(soup);
    if (soup === c.near) for (let v = from; v < soup.count; v++) c.at.push(q.x, q.z);
  }

  const root = new THREE.Group();
  root.name = 'dressing';
  const solidMat = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, leafy: true });
  const paintMat = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), { tiled: true, paint: true });
  // The near props: as the rest, but dropped (sent behind the far plane) inside the circle the fine models fill.
  const near = nearHide();
  const hides = <M extends THREE.Material>(m: M): M => {
    const looked = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      looked.call(m, shader, renderer);
      shader.uniforms.uHideAt = near.at;
      shader.uniforms.uFade = near.fade;
      shader.uniforms.uAway = away;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aAt;\nuniform vec3 uHideAt;\nuniform float uAway;\nvarying float vFadeDist;\nvarying float vAway;')
        .replace('#include <project_vertex>', `#include <project_vertex>\nvFadeDist = length(mvPosition.xyz);\nfloat dayThing = step(10000.0, aAt.y);\nvAway = dayThing * uAway;\nif (vAway > 0.999 || distance(aAt - vec2(0.0, dayThing * ${AWAY_MARK.toFixed(1)}), uHideAt.xy) < uHideAt.z) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`);
      // GFX-MAP: and between there and where the fine model ends, the pixels the fine model has given up (render/dissolve.ts).
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform vec2 uFade;\nvarying float vFadeDist;\nvarying float vAway;\n${DISSOLVE_HASH}`)
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (dissolveHash() < vAway) discard;\nif (uFade.y > 0.0 && dissolveHash() >= smoothstep(uFade.x, uFade.y, vFadeDist)) discard;');
    };
    const lookKey = m.customProgramCacheKey;
    m.customProgramCacheKey = () => `${lookKey.call(m)}-hide`;
    return m;
  };
  const nearMat = hides(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true, leafy: true }));
  const leafMat = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true }), { tiled: true, cutout: true });
  const nearLeafMat = hides(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true }), { tiled: true, cutout: true }));
  for (const m of [solidMat, nearMat, leafMat, nearLeafMat]) lampLit(m);
  const poolMat = lampPools();
  const shadeMat = shadowMaterial();
  const shadeNearMat = hides(shadowMaterial());
  /** Drawn only once the lamps are lit. */
  const nightOnly: (THREE.Mesh | THREE.Points)[] = [];
  for (const [key, c] of chunks) {
    yield;
    const parked = nearRides.get(c);
    if (!c.near.empty || parked) {
      const geometry = parked ? mergeGeometries(c.near.empty ? parked : [c.near.geometry(), ...parked]) : c.near.geometry();
      if (parked) geometry.computeBoundingSphere();
      geometry.setAttribute('aAt', new THREE.BufferAttribute(parked ? Float32Array.from([...(c.near.empty ? [] : c.at.taken()), ...rideAt.get(c)!]) : c.at.taken(), 2));
      const mesh = new THREE.Mesh(built(c.near, geometry), nearMat);
      mesh.name = `dressn_${key}`;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    if (!c.nearLeaf.empty) {
      const geometry = c.nearLeaf.geometry();
      geometry.setAttribute('aAt', new THREE.BufferAttribute(c.atLeaf.taken(), 2));
      const mesh = new THREE.Mesh(built(c.nearLeaf, geometry), nearLeafMat);
      mesh.name = `leafn_${key}`;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    for (const [soup, material, name] of [[c.solid, solidMat, 'dress'], [c.leaf, leafMat, 'leaf'], [c.paint, paintMat, 'paint']] as const) {
      if (soup.empty) continue;
      // What the ride shops have lined up outside goes in with the rest of the street.
      const rides = soup === c.solid ? solidRides.get(c) : undefined;
      const geometry = rides ? mergeGeometries([soup.geometry(), ...rides]) : soup.geometry();
      if (rides) geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(built(soup, geometry), material);
      mesh.name = `${name}_${key}`;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    if (c.shade.length > 0) {
      const mesh = new THREE.Mesh(discGeometry(c.shade, k + 0.03, EFFECTS.shadow.tree), shadeMat);
      mesh.name = `shade_${key}`;
      mesh.renderOrder = 1;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
    if (c.shadeNear.length > 0) {
      const geometry = discGeometry(c.shadeNear, k + 0.03, EFFECTS.shadow.tree);
      // Four corners a disc, each told where its tree is.
      const at = new Float32Array(c.shadeNear.length * 4);
      for (let i = 0; i < c.shadeNear.length; i += 2) for (let v = 0; v < 4; v++) at.set([c.shadeNear[i]!, c.shadeNear[i + 1]!], i * 4 + v * 2);
      geometry.setAttribute('aAt', new THREE.BufferAttribute(at, 2));
      const mesh = new THREE.Mesh(geometry, shadeNearMat);
      mesh.name = `shaden_${key}`;
      mesh.renderOrder = 1;
      mesh.matrixAutoUpdate = false;
      root.add(mesh);
    }
  }
  if (pool.at.length > 0) {
    const mesh = new THREE.Mesh(discGeometry(pool.at, k + 0.06, pool.size, pool.level), poolMat);
    mesh.name = 'pools';
    // On the ground before any glass is drawn over it, wherever the middle of the map is.
    mesh.renderOrder = -1;
    mesh.matrixAutoUpdate = false;
    mesh.userData.off = true;
    nightOnly.push(mesh);
    root.add(mesh);
  }
  for (const [soup, name] of [[glow.night, 'coronas_night'], [glow.always, 'coronas']] as const) {
    if (soup.empty) continue;
    const points = soup.points();
    points.name = name;
    if (soup === glow.night) {
      points.userData.off = true;
      nightOnly.push(points);
    }
    root.add(points);
  }
  setLampPicture(lampPicture(pool.at, pool.size, pool.level));
  // Step 446: what it was put together in is kept by what is returned here, and is no more use (375 MB in small numbers, gone
  // through one by one at every sweep of the page's memory).
  for (const c of chunks.values()) for (const l of [c.at, c.atLeaf]) l.done();
  for (const m of [chunks, solidRides, nearRides, rideAt]) m.clear();
  let lampsOn = false;
  return {
    root,
    lights: { at: pool.at, reach: pool.size, level: pool.level },
    setLamps: (amount) => {
      poolMat.opacity = lampUniforms.uPools.value = lampGain(amount, POOL_GAIN);
      setLampLight(amount);
      const on = amount > 0.02;
      if (on === lampsOn) return;
      lampsOn = on;
      for (const m of nightOnly) m.userData.off = !on;
    },
    hideNear: near.set,
    whole: near.whole,
  };
}

/** Light a prop throws on the pavement by night: where, how far, and white or amber; null for one that has none. */
export function lightBelow(type: string, s: number | undefined, x: number, z: number, heading: number): { white: boolean; x: number; z: number; r: number; level: number } | null {
  const P = DRESSING.lampPool;
  if (type === 'phone_box') return { white: true, x, z, r: P.box.reach, level: P.box.level };
  if (type === 'passage_lamp') return { white: true, x, z, r: GFX.passage.reach, level: GFX.passage.level };
  if (type === 'garden_lamp') return { white: false, x, z, r: GFX.gardenLamp.reach, level: GFX.gardenLamp.level };
  if (type === 'wall_lamp') return { white: false, x: x + Math.sin(heading) * GFX.wallLamp.out, z: z - Math.cos(heading) * GFX.wallLamp.out, r: GFX.wallLamp.reach, level: GFX.wallLamp.level };
  if (type === 'lantern') {
    // The church's, or the market's: in its hall, in its colonnade.
    const l = s === 1 ? GFX.market.lamps.hall : s === 2 ? GFX.market.lamps.walk : GFX.portico.lantern;
    return { white: false, x, z, r: l.reach, level: l.level };
  }
  if (type !== 'lamp') return null;
  const out = s === 1 ? 1.2 : 1.3;
  return { white: s === 1, x: x + Math.sin(heading) * out, z: z - Math.cos(heading) * out, r: (s === 1 ? P.white : P.amber).radius, level: 1 };
}

/** Flat squares for a disc's picture, `size` from the middle to the edge: one for all, or one each. `levels`: how strong each is, as its colour: a number each, or three (red, green, blue). */
export function discGeometry(points: readonly number[], y: number, size: number | readonly number[], levels?: readonly number[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i]!;
    const z = points[i + 1]!;
    const r = typeof size === 'number' ? size : size[i / 2]!;
    const b = pos.length / 3;
    pos.push(x - r, y, z + r, x + r, y, z + r, x + r, y, z - r, x - r, y, z - r);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (levels) {
    const n = points.length / 2;
    const colors = Array.from({ length: n * 12 }, (_, i) => levels[levels.length === n ? Math.floor(i / 12) : Math.floor(i / 12) * 3 + (i % 3)]!);
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  }
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}
