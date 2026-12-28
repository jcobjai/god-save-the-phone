import * as THREE from 'three';
import { BAKE, GFX } from '../config';
import { STAGE } from '../map/stage';
import type { NavData, NavLandmark } from '../map/types';
import { archDoor, archWindow, panelDoor } from './gothic';
import { CLOCK, gabled, pediment } from './hall';
import { hut } from './hut';
import { kiosk, shed, teaHut } from './huts';
import { buildActs } from './acts';
import { dialColumn, paintDial } from './dialColumn';
import { leaded } from './leaded';
import { Kit } from './kit';
import { bodyRect, facing, fitRect, type Wing } from '../map/fitRect';
import { porticoDepth } from '../map/porticoLights';
import { type Flight, churchFlights } from '../map/steps';
import { JOINT, flags, flagstones, stepJoints } from './flagstones';
import { doorcase, porticoOver, tuscanColumn } from './portico';
import { opera } from './opera';
import { quoins } from './quoins';
import { steeple, type SteepleAt } from './steeple';
import { twoForms } from './pieceForms';
import { face } from './props';
import type { Piece } from './signature';
import type { MergePlan } from './merge';

/**
 * Landmarks built by hand (STAGE-DIALS): the market hall, St Paul's, the Seven Dials column and the Chinese Church in
 * London (FB-1211-15). OSM maps the first two as
 * dozens of raised parts that the bake could only stack into office blocks on stilts, so the bake drops them (keeping the
 * outline as one collision wall, nav.landmarks) and they are modelled here, fitted to that outline. Only the stages that
 * list them (`Stage.landmarks`) have any. Step 723: the hall is `hall.ts`, built as the rider comes near (`lateHall.ts`).
 */

type XZ = readonly [number, number];
type SignMaker = (text: string, board: number, ink: number, serif: boolean) => string;

const STONE = 0xe4dac4;
const STONE_DARK = 0xcfc3a8;
const GRANITE = 0xb9b4aa;
const IRON = 0x22282a;
const GILT = 0xd8b35a;

/** Frame at `c`, x along `u`, y up, z to x's right (as `wallFrame`). */
function frameAt(c: XZ, u: XZ, y = 0): THREE.Matrix4 {
  const X = new THREE.Vector3(u[0], 0, u[1]);
  const Z = new THREE.Vector3(-u[1], 0, u[0]);
  return new THREE.Matrix4().makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(c[0], y, c[1]);
}

/** A clock face. */
export function clockFace(mats: Map<string, THREE.Material>): string {
  return face(mats, CLOCK, 256, 256, (g, W, H) => {
    g.fillStyle = '#20262a';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#f1ead6';
    g.beginPath();
    g.arc(W / 2, H / 2, W * 0.46, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#1a1a1a';
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const r0 = i % 5 === 0 ? 0.34 : 0.4;
      g.lineWidth = i % 5 === 0 ? 7 : 2;
      g.beginPath();
      g.moveTo(W / 2 + Math.sin(a) * W * r0, H / 2 - Math.cos(a) * W * r0);
      g.lineTo(W / 2 + Math.sin(a) * W * 0.43, H / 2 - Math.cos(a) * W * 0.43);
      g.stroke();
    }
    // Five to one: nearly time for the occasion.
    for (const [a, l, w] of [[(55 / 60) * Math.PI * 2, 0.36, 6], [((12 + 55 / 60) / 12) * Math.PI * 2, 0.24, 10]] as const) {
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(W / 2, H / 2);
      g.lineTo(W / 2 + Math.sin(a) * W * l, H / 2 - Math.cos(a) * W * l);
      g.stroke();
    }
  }, 0.15);
}

// --- The Chinese Church in London ---------------------------------------------------------------------------------

/** Over the red brick's own picture, which it was so dark a tint of that the wall read as black. */
const CHAPEL_BRICK = GFX.redBrick.chapel;
const CHAPEL_STONE = 0xd8c39c;

/** Whether a window has a light behind it by night: some have. */
const lights = (i: number): boolean => Math.abs(Math.sin(i * 12.9898 + 4.1) * 43758.5453) % 1 < 0.6;

/** A tall lancet in a wall facing +z. */
function lancet(k: Kit, glass: string, x: number, y: number, w: number, h: number): void {
  archWindow(k, { x, y, w, h, head: 'point', glass, stone: CHAPEL_STONE });
}

/** A gable end in the xy plane at z (facing +z): a brick triangle with a stone coping and a finial. */
function chapelGable(k: Kit, x: number, y: number, z: number, w: number, h: number, d: number): void {
  const tri = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]);
  k.add('brickRed', new THREE.ExtrudeGeometry(tri, { depth: d, bevelEnabled: false }).translate(x, y, z - d), CHAPEL_BRICK);
  const slope = Math.atan2(h, w / 2);
  const len = Math.hypot(h, w / 2);
  for (const sx of [-1, 1])
    k.move(x + (sx * w) / 4, y + h / 2, z - d / 2, () => k.box('portland', 0, -0.15, 0, len + 0.3, 0.3, d + 0.25, CHAPEL_STONE), 0, 0, -sx * slope);
  k.box('portland', x, y + h - 0.1, z - d / 2, 0.35, 1.3, 0.35, CHAPEL_STONE);
}

/**
 * The old Soho Baptist Chapel (1887-88), now the Chinese Church in London, on Shaftesbury Avenue at the corner of
 * Mercer Street. Dark red brick, Gothic: the front to the Avenue (+x here) is a tall middle gable over a great round-headed
 * recess with three lancets in it and three more below, banded in buff stone set with squares, between two lower gabled
 * bays with a pointed stone doorway in each. Down the Mercer Street side, tiers of narrow round-headed windows.
 */
function chapel(k: Kit, mats: Map<string, THREE.Material>, L: number, W: number): void {
  const [dim, lit] = [leaded(mats, false, false), leaded(mats, false, true)];
  const eave = 14;
  const ridge = eave + W * 0.42;
  k.box('granite', 0, 0, 0, L + 0.3, 0.6, W + 0.3, GRANITE);
  k.box('brickRed', 0, 0.6, 0, L, eave - 0.6, W, CHAPEL_BRICK);
  gabled(k, 'lead', -L / 2, L / 2, -W / 2 - 0.3, W / 2 + 0.3, eave, ridge, 0x4a4648);
  k.poly('brickRed', [[-L / 2 - 0.01, eave, W / 2], [-L / 2 - 0.01, eave, -W / 2], [-L / 2 - 0.01, ridge, 0]], CHAPEL_BRICK);
  // Stone bands round the building.
  for (const y of [3.4, 7.2, eave - 0.4]) k.box('portland', 0, y, 0, L + 0.12, 0.35, W + 0.12, CHAPEL_STONE);
  // The side windows, three tiers, on both long sides.
  const n = Math.max(4, Math.round(L / 2.6));
  for (let i = 0; i < n; i++) {
    const x = -L / 2 + ((i + 0.5) / n) * L;
    for (const sz of [-1, 1])
      k.move(x, 0, sz * (W / 2 + 0.02), () => {
        for (const [t, [y, h]] of ([[1.4, 1.5], [4.2, 2.4], [8.2, 4]] as const).entries())
          archWindow(k, { x: 0, y, w: 0.9, h, head: 'round', glass: lights(i * 3 + t) ? lit : dim, stone: CHAPEL_STONE });
      }, sz > 0 ? 0 : Math.PI);
  }
  // The front, facing the Avenue: local +z is outwards, x runs across it.
  const mid = Math.min(W * 0.5, 7.5);
  const side = (W - mid) / 2;
  const peak = ridge + 3.2;
  k.move(L / 2, 0, 0, () => {
    // The middle bay stands a little proud and rises to its own steep gable.
    k.box('brickRed', 0, 0.6, 0.25, mid, eave + 1.5 - 0.6, 0.5, CHAPEL_BRICK);
    chapelGable(k, 0, eave + 1.5, 0.5, mid + 0.3, peak - eave - 1.5, 0.6);
    // The great recess: round-headed, with three lancets in it (the middle one tallest) and a stone arch round it.
    const rw = mid * 0.72;
    k.box('room', 0, 7.6, 0.52, rw, 5.6, 0.04, 0x4a2a22);
    k.add('room', new THREE.CircleGeometry(rw / 2, 24, 0, Math.PI).translate(0, 13.2, 0.54), 0x4a2a22);
    k.add('portland', new THREE.RingGeometry(rw / 2, rw / 2 + 0.35, 24, 1, 0, Math.PI).translate(0, 13.2, 0.56), CHAPEL_STONE);
    for (const sx of [-1, 1]) k.box('portland', (sx * (rw + 0.35)) / 2, 7.6, 0.55, 0.35, 5.6, 0.06, CHAPEL_STONE);
    for (const [x, h] of [[-rw / 3, 4.6], [0, 5.4], [rw / 3, 4.6]] as const) k.move(0, 0, 0.56, () => lancet(k, lit, x, 8, rw / 4.6, h - 0.5));
    // Three lancets below, and the buff band set with squares across the front.
    for (const x of [-mid / 3, 0, mid / 3]) k.move(0, 0, 0.5, () => lancet(k, lit, x, 4, 0.9, 1.9));
    for (const y of [3.2, 7.0]) {
      k.box('portland', 0, y, 0.52, W + 0.2, 0.4, 0.1, CHAPEL_STONE);
      for (let x = -W / 2 + 0.6; x < W / 2; x += 1.2) k.move(x, y + 0.2, 0.58, () => k.box('brickRed', 0, -0.12, 0, 0.24, 0.24, 0.04, CHAPEL_BRICK), 0, 0, Math.PI / 4);
    }
    // The side bays: lower gables, each with a pointed stone doorway.
    for (const sx of [-1, 1]) {
      const cx = sx * (mid / 2 + side / 2);
      chapelGable(k, cx, eave - 1, 0.12, side + 0.2, 2.8, 0.2);
      k.box('brickRed', cx, eave - 1.2, 0.02, side, 0.2, 0.2, CHAPEL_BRICK);
      k.move(cx, 0, 0.05, () => {
        archDoor(k, { w: 1.5, h: 1.75, step: 0.5, color: 0x5a1f1c, stone: CHAPEL_STONE });
        chapelGable(k, 0, 3.75, 0.4, 2.8, 1.4, 0.35);
        k.move(0, 0, 0, () => lancet(k, dim, 0, 8, 0.8, 2.9));
      });
    }
  }, Math.PI / 2);
}

// --- St Paul's -----------------------------------------------------------------------------------------------------

/**
 * Inigo Jones's church, facing the piazza: a plain brick box under a great pitched roof, with the roof run out over a
 * Tuscan portico of two columns between square piers, eaves deep on their brackets, the clock in the pediment, and a
 * bellcote over the far gable. `W` is the body's own width; a small room stands against each side (`wings`, step 353).
 */
export function church(k: Kit, mats: Map<string, THREE.Material>, L: number, W: number, wings: readonly Wing[] = []): void {
  const [dim, lit] = [leaded(mats, true, false), leaded(mats, true, true)];
  const eave = 11.2;
  const ridge = eave + W * 0.32;
  const port = porticoDepth(L);
  const x1 = L / 2 - port;
  const x0 = -L / 2;
  const brick = GFX.redBrick.church;
  k.box('granite', (x0 + x1) / 2, 0, 0, x1 - x0 + 0.4, 0.7, W + 0.4, GRANITE);
  k.box('brickRed', (x0 + x1) / 2, 0.7, 0, x1 - x0, eave - 0.7, W, brick);
  // Quoins and a stone band at the eaves.
  quoins(k, { x: [x0, x1], z: [-W / 2, W / 2], y: [0.7, eave - 0.6] }, [STONE, STONE_DARK]);
  // Tall round-headed windows down the sides.
  const n = Math.max(3, Math.round((x1 - x0) / 7));
  for (let i = 0; i < n; i++) {
    const x = x0 + ((i + 0.5) / n) * (x1 - x0);
    for (const sz of [-1, 1])
      if (!wings.some((q) => q.side === sz && x > q.x0 - 1.4 && x < q.x1 + 1.4)) k.move(x, 0, sz * (W / 2 + 0.03), () => {
        archWindow(k, { x: 0, y: 3.9, w: 2, h: 4.2, head: 'round', glass: lights(i + (sz > 0 ? 40 : 0)) ? lit : dim, stone: STONE, uprights: 3 });
      }, sz > 0 ? 0 : Math.PI);
  }
  // The side rooms: low, of the same brick and stone, a round-headed window in the face, a hipped roof that ends under the eaves.
  for (const q of wings) {
    const [m, w, high, z] = [(q.x0 + q.x1) / 2, q.x1 - q.x0, 7, q.side * (W / 2 + q.out / 2)];
    k.box('granite', m, 0, z, w + 0.4, 0.7, q.out + 0.4, GRANITE);
    k.box('brickRed', m, 0.7, z, w, high - 0.7, q.out, brick);
    const face = q.side * (W / 2 + q.out);
    quoins(k, { x: [q.x0, q.x1], z: q.side > 0 ? [face - q.out, face] : [face, face + q.out], y: [0.7, high - 0.3] }, [STONE, STONE_DARK]);
    k.box('portland', m, high - 0.3, z, w + 0.3, 0.3, q.out + 0.3, STONE);
    k.move(m, 0, face + q.side * 0.03, () => archWindow(k, { x: 0, y: 2.6, w: 1.5, h: 2.9, head: 'round', glass: dim, stone: STONE, uprights: 2 }), q.side > 0 ? 0 : Math.PI);
    const [a, b, near, far] = [q.x0 - 0.35, q.x1 + 0.35, (q.side * W) / 2, face + q.side * 0.35];
    const back: [number, number, number][] = [[a + w * 0.35, high + 2.4, near], [b - w * 0.35, high + 2.4, near]];
    const roof = (l: [number, number, number][]): void => k.poly('lead', q.side > 0 ? l : [...l].reverse(), 0x5e4c44);
    roof([[a, high, far], [b, high, far], back[1]!, back[0]!]);
    roof([[a, high, near], [a, high, far], back[0]!]);
    roof([[b, high, far], [b, high, near], back[1]!]);
  }
  // The roof, out over the portico, with the deep eaves the portico is known for.
  const over = 1.3;
  gabled(k, 'lead', x0 - 0.6, L / 2 + over, -W / 2 - over, W / 2 + over, eave + 0.05, ridge + 0.05, 0x5e4c44);
  k.poly('brickRed', [[x0 - 0.01, eave, W / 2], [x0 - 0.01, eave, -W / 2], [x0 - 0.01, ridge, 0]], brick, [[W / 2, eave], [-W / 2, eave], [0, ridge]]);
  for (const sz of [-1, 1]) {
    k.box('timber', (x0 - 0.6 + L / 2 + over) / 2, eave - 0.55, sz * (W / 2 + over / 2 - 0.1), L / 2 + over - x0 + 0.6, 0.55, over + 0.2, 0xd8cdb6);
    for (let x = x0; x <= L / 2 + over - 0.2; x += 1.1) k.box('timber', x, eave - 0.95, sz * (W / 2 + 0.35), 0.28, 0.42, 0.9, 0xd8cdb6);
  }
  // The portico: the roof's end as a pediment, on an entablature, on two columns between square piers.
  const top = 8.6;
  const face0 = L / 2;
  k.move(face0, 0, 0, () => porticoOver(k, {
    wide: W, over, deep: port, top, eave, ridge, stone: STONE, shade: STONE_DARK,
    onGable: () => {
      k.add(clockFace(mats), new THREE.CircleGeometry(1.05, 32).translate(0, eave + (ridge - eave) * 0.38, 0.06));
      k.add('portland', new THREE.TorusGeometry(1.12, 0.1, 6, 40).translate(0, eave + (ridge - eave) * 0.38, 0.04), STONE);
    },
  }), Math.PI / 2);
  // Step 724: three steps up to it on its three sides, and paving on it. The bike rides up them (`src/map/steps.ts`).
  const steps = churchFlights(L, W, BAKE.kerbHeight);
  const flight = (of: Flight): void => of.forEach((t, i) => {
    const y = i ? of[i - 1]!.y - 0.02 : 0;
    k.box('granite', (t.x0 + t.x1) / 2, y, (t.z0 + t.z1) / 2, t.x1 - t.x0, t.y - y, t.z1 - t.z0, i % 2 ? 0xc4bfb4 : GRANITE, 0.02);
  });
  flight(steps.portico);
  stepJoints(k, steps.portico, GFX.steps.portico.tread, { z: true, way: 1 });
  const floor = steps.portico.at(-1)!.y;
  // Step 728: laid in stones.
  k.box('granite', face0 - port / 2 + 0.05, floor - 0.01, 0, port - 0.1, 0.012, W, JOINT);
  flagstones(k, flags(x1 + 0.05, face0 - 0.05, -W / 2 + 0.05, W / 2 - 0.05, {}, 7), floor + 0.01);
  // A plinth along its wall, between the doors.
  for (const q of [-1, 1]) for (const [a, b] of [[1.6, W / 3.2 - 1], [W / 3.2 + 1, W / 2 - 1.2]] as const) k.box('portland', x1 + 0.05, floor, (q * (a + b)) / 2, 0.1, 0.7, b - a, STONE_DARK);
  for (const sz of [-1, 1]) {
    k.box('portland', face0 - 0.6, floor, sz * (W / 2 - 0.6), 1.2, top - floor, 1.2, STONE);
    for (const [y, h, w] of [[floor, 0.42, 1.4], [top - 0.34, 0.34, 1.42], [top - 0.62, 0.1, 1.3]] as const) k.box('portland', face0 - 0.6, y, sz * (W / 2 - 0.6), w, h, w, STONE);
    tuscanColumn(k, face0 - 0.6, floor, sz * (W / 6), top - floor, GFX.portico.column, STONE);
    // Piers at the back of the portico, against the church.
    k.box('portland', x1 + 0.4, floor, sz * (W / 2 - 0.6), 0.8, top - floor, 1.2, STONE);
  }
  // The doorway the portico frames (never the way in: that is round the back).
  for (const [z, w, h] of [[0, 2.4, 4.6], [-W / 3.2, 1.4, 3.2], [W / 3.2, 1.4, 3.2]] as const) {
    k.move(x1, floor, z, () => doorcase(k, w, h, z === 0, STONE, STONE_DARK), Math.PI / 2);
    k.move(x1 + 0.02, floor, z, () => panelDoor(k, { w, h, color: 0x23362c }), Math.PI / 2);
  }
  // Step 205: what the portico's own wall has: a pilaster behind each column and a beam to it, a window over each side door, a lantern between.
  for (const sz of [-1, 1]) {
    k.box('portland', x1 + 0.14, floor, sz * (W / 6), 0.28, top - floor, 1, STONE);
    k.box('portland', x1 + 0.2, top - 0.6, sz * (W / 6), 0.42, 0.3, 1.2, STONE_DARK);
    k.box('portland', (x1 + face0) / 2, top - 0.3, sz * (W / 6), port, 0.32, 0.9, STONE);
    k.move(x1 + 0.03, 0, sz * (W / 3.2), () => archWindow(k, { x: 0, y: 5.1, w: 1.5, h: 1.5, head: 'round', glass: lights(60 + sz) ? lit : dim, stone: STONE, uprights: 2 }), Math.PI / 2);
    const [lx, lz] = [face0 - port / 2, sz * (W / 12)];
    k.rod('iron', [lx, top, lz], [lx, top - 1.3, lz], 0.015, IRON, 5);
    for (const y of [-1.35, -2]) k.box('iron', lx, top + y, lz, 0.42, 0.05, 0.42, IRON);
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.box('iron', lx + cx * 0.17, top - 2, lz + cz * 0.17, 0.03, 0.65, 0.03, IRON);
    k.ball('lamp', lx, top - 1.7, lz, 0.13, 0xffe2a8, 1.2, 10);
  }
  flight(steps.door);
  stepJoints(k, steps.door, GFX.steps.door.tread, { z: false, way: -1 });
  // The west end, where the way in really is: up three steps, a pedimented door, a tall window each side, a round one over it.
  k.move(x0, 0, 0, () => {
    const [w, h] = [2.3, 4];
    for (const q of [-1, 1]) {
      k.box('portland', q * (w / 2 + 0.3), 0.6, 0.12, 0.6, h + 0.2, 0.3, STONE);
      k.box('portland', q * (w / 2 + 0.3), 0.6, 0.16, 0.72, 0.5, 0.4, STONE_DARK);
      archWindow(k, { x: q * (W / 3.3), y: 3.2, w: 2.3, h: 4.2, head: 'round', glass: lights(70 + q) ? lit : dim, stone: STONE, uprights: 3 });
      // A lamp each side of the door, and the pipes the roof drains by.
      k.rod('iron', [q * (w / 2 + 1), 3.5, 0], [q * (w / 2 + 1), 3.7, 0.45], 0.025, IRON, 6);
      k.box('iron', q * (w / 2 + 1), 3.62, 0.45, 0.3, 0.05, 0.3, IRON);
      k.ball('lamp', q * (w / 2 + 1), 3.42, 0.45, 0.13, 0xffe2a8, 1.2, 10);
      k.rod('iron', [q * (W / 2 - 1.5), 0.7, 0.1], [q * (W / 2 - 1.5), eave - 0.5, 0.1], 0.07, IRON, 8);
      k.box('iron', q * (W / 2 - 1.5), eave - 0.6, 0.14, 0.4, 0.35, 0.26, IRON);
    }
    k.move(0, 0.6, 0.06, () => panelDoor(k, { w, h, color: 0x23362c }));
    k.box('portland', 0, h + 0.7, 0.16, w + 1.4, 0.5, 0.4, STONE);
    pediment(k, 0, h + 1.35, 0.4, w + 1.5, 0.95, 0.4, STONE);
    k.move(0, 9.35, 0, () => {
      k.add(lit, new THREE.CircleGeometry(0.85, 24).translate(0, 0, 0.03));
      k.add('portland', new THREE.RingGeometry(0.85, 1.2, 24).translate(0, 0, 0.12), STONE);
      for (const [r0, r1] of [[0.85, 0.85], [1.2, 1.2]] as const) k.add('portland', new THREE.CylinderGeometry(r0, r1, 0.12, 24, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.06), STONE);
      for (const r of [0, Math.PI / 2]) k.move(0, 0, 0.05, () => k.box('iron', 0, -0.85, 0, 0.05, 1.7, 0.03, IRON), 0, 0, r);
    });
    // The eaves' stone band across, and a coping up the gable.
    k.moulding('portland', -W / 2, W / 2, eave - 0.45, 0, [[0, 0], [0.12, 0.08], [0.24, 0.3], [0.24, 0.42], [0, 0.45]], STONE);
    const slope = Math.atan2(ridge - eave, W / 2);
    for (const q of [-1, 1]) k.move((q * W) / 4, (eave + ridge) / 2 - 0.35, 0.04, () => k.box('portland', 0, 0, 0, Math.hypot(W / 2, ridge - eave) + 0.2, 0.4, 0.24, STONE), 0, 0, -q * slope);
  }, -Math.PI / 2);
  // The bellcote over the far gable.
  k.move(x0 + 1.6, ridge - 0.6, 0, () => {
    k.box('portland', 0, 0, 0, 2.0, 2.6, 2.0, STONE);
    for (const r of [0, Math.PI / 2]) k.move(0, 0, 0, () => k.box('room', 0, 0.7, 0, 0.9, 1.4, 2.04, 0x1d1b18), r);
    k.box('portland', 0, 2.6, 0, 2.4, 0.25, 2.4, STONE_DARK);
    k.ball('lead', 0, 2.85, 0, 1.0, 0x6a8a7a, 0.7, 14);
    k.ball('brass', 0, 3.75, 0, 0.18, GILT, 1, 10);
  });
}

// --- The Seven Dials column ----------------------------------------------------------------------------------------

/** (Step 714: a module of its own.) */
const dial = (k: Kit, mats: Map<string, THREE.Material>): void => dialColumn(k, face(mats, 'lmk:sundial', 256, 388, paintDial));

// --- Built ---------------------------------------------------------------------------------------------------------

/** The stage's hand-built landmarks (nav.landmarks), built once; the town shows each when the camera is near. */
export function* buildLandmarks(nav: NavData, mats: Map<string, THREE.Material>, sign: SignMaker, plan?: MergePlan): Generator<void, Piece[]> {
  const list = nav.landmarks ?? [];
  const at = (id: string): NavLandmark | undefined => list.find((l) => l.id === id);
  const out: Piece[] = [];
  const make = (l: NavLandmark, frame: THREE.Matrix4, fill: (k: Kit) => void): void => {
    const k = new Kit();
    k.at(frame, () => fill(k));
    const group = k.build(mats, plan);
    group.name = `lmk_${l.id}`;
    out.push({ id: l.id, x: l.x, z: l.z, group });
  };
  const m = at('market');
  const c = at('church');
  if (c?.ring) {
    const r = bodyRect(c.ring, m ? [m.x, m.z] : undefined);
    make(c, frameAt(r.c, r.u), (k) => church(k, mats, r.L, r.W, r.wings));
  }
  yield;
  const d = at('dial');
  if (d) make(d, frameAt([d.x, d.z], [1, 0]), (k) => dial(k, mats));
  yield;
  const ch = at('chapel');
  if (ch?.ring) {
    // Its front is the end towards Shaftesbury Avenue.
    let toward: XZ | undefined;
    let best = Infinity;
    for (const e of nav.roads.edges) {
      if (e.name !== 'Shaftesbury Avenue') continue;
      for (const [x, z] of e.points) {
        const dd = Math.hypot(x - ch.x, z - ch.z);
        if (dd < best) {
          best = dd;
          toward = [x, z];
        }
      }
    }
    const r = facing(fitRect(ch.ring), toward);
    make(ch, frameAt(r.c, r.u), (k) => chapel(k, mats, r.L, r.W));
  }
  yield;
  const h = at('hut');
  if (h?.ring) {
    const pts = Array.from({ length: h.ring.length / 2 }, (_, i): XZ => [h.ring![i * 2]!, h.ring![i * 2 + 1]!]);
    make(h, new THREE.Matrix4().makeTranslation(0, nav.kerbHeight, 0), (k) => hut(k, { dim: leaded(mats, false, false), lit: leaded(mats, false, true) }, sign, pts));
  }
  for (const [id, draw] of [['kiosk', (k: Kit, L: number, W: number) => kiosk(k, sign, L, W)], ['tea', (k: Kit, L: number, W: number) => teaHut(k, sign, L, W)], ['shed', shed]] as const) {
    yield;
    const l = at(id);
    if (!l?.ring) continue;
    const r = fitRect(l.ring);
    // (Its face, +z, is towards the middle of the nearest place: the shed's door is on the garden's side.)
    const [q] = [...nav.places].sort((a, b) => Math.hypot(a.x - l.x, a.z - l.z) - Math.hypot(b.x - l.x, b.z - l.z));
    const back = q && (q.x - r.c[0]) * -r.u[1] + (q.z - r.c[1]) * r.u[0] < 0;
    make(l, frameAt(r.c, back ? [-r.u[0], -r.u[1]] : r.u), (k) => draw(k, r.L, r.W));
  }
  yield;
  const o = at('opera');
  if (o?.ring) {
    // It looks at the street: at the nearest point of any road.
    const r = fitRect(o.ring);
    const near = nav.roads.edges.flatMap((e) => e.points).reduce((a, b) => (Math.hypot(a[0] - o.x, a[1] - o.z) < Math.hypot(b[0] - o.x, b[1] - o.z) ? a : b));
    const back = (near[0] - r.c[0]) * -r.u[1] + (near[1] - r.c[1]) * r.u[0] < 0;
    const frame = frameAt(r.c, back ? [-r.u[0], -r.u[1]] : r.u, nav.kerbHeight);
    const k = new Kit();
    k.lite = GFX.fronts;
    k.at(frame, () => opera(k, r.L, r.W, { dim: leaded(mats, true, false), lit: leaded(mats, true, true) }));
    yield;
    const two = twoForms(k, mats, plan, (p) => Math.max(0, Math.hypot(p.x - r.c[0], p.z - r.c[1]) - r.L / 2));
    two.group.name = 'lmk_opera';
    out.push({ id: 'opera', x: o.x, z: o.z, group: two.group, tick: (_, p) => two.tick(p), see: GFX.opera.see });
  }
  yield;
  return [...out, ...buildActs(STAGE.acts, mats)];
}

/** Step 343: the church tower in the Wardour Street gardens, seen over the roofs. */
export function buildSteeple(at: SteepleAt, kerb: number, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece {
  const k = new Kit();
  k.at(frameAt([at.x, at.z], at.u, kerb), () => steeple(k, at.L, at.W, { clock: clockFace(mats), dim: leaded(mats, true, false), lit: leaded(mats, true, true) }));
  const group = k.build(mats, plan);
  group.name = 'lmk_steeple';
  return { id: 'steeple', x: at.x, z: at.z, group, see: GFX.steeple.see };
}
