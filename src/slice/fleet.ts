import * as THREE from 'three';
import { GFX, TRAFFIC_MODEL } from '../config';
import { hash01 } from '../map/geom2d';
import type { Rider } from '../render/Fleet';
import { type Build, BUILDS, kindOf } from '../render/vehicles';
import { dissolvable, setDissolve } from '../render/dissolve';
import { lampLit } from '../render/lampMap';
import { SIGNAL_OFF, type SignalLit } from '../render/signal';
import { type CarShape, type CarSpec, car, curve, wheel } from './cars';
import { FLEET_SPECS } from './fleetSpecs';
import { Kit, type V3 } from './kit';
import type { Plate, Sculpted, SculptedBike, SculptedFleet } from './sculpted';
import { panel } from './slice';

/**
 * Traffic up close, to the studied stretch's standard: the same lofted bodies, glass with seats behind it, lamps, plates and
 * real wheels, for every car, cab, van, bus and Patrol car near the camera. One instanced mesh per body and material, and one
 * per wheel size and material; paintwork takes the vehicle's tint, nothing else does.
 */

type Kind = (typeof TRAFFIC_MODEL.kinds)[keyof typeof TRAFFIC_MODEL.kinds];
const K = TRAFFIC_MODEL.kinds;
const GILL = "'Gill Sans', 'Gill Sans MT', 'Helvetica Neue', Arial, sans-serif";

/** Strip stuck to a body's side between two heights of its section (q), over a stretch (u); uv x in metres / `per`. */
function strip(k: Kit, s: CarShape, mat: string, side: number, u0: number, u1: number, q0: number, q1: number, per: number, read = false): void {
  const n = Math.max(2, Math.ceil((u1 - u0) / 0.08));
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 3; j++) {
      const P = (ti: number, tj: number): V3 => {
        const u = u0 + ((u1 - u0) * ti) / n;
        const [x, y] = s.section(u, q0 + ((q1 - q0) * tj) / 3);
        return [side * (x + 0.004), s.cut(u, y), s.z(u)];
      };
      // Read from outside: on the right (+x) the text runs towards the nose.
      const U = (ti: number): number => (read ? (side > 0 ? 1 - ti / n : ti / n) : (u0 + ((u1 - u0) * ti) / n) / per);
      k.poly(mat, [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], 0xffffff, [[U(i), j / 3], [U(i + 1), j / 3], [U(i + 1), (j + 1) / 3], [U(i), (j + 1) / 3]]);
    }
}

function patrol(k: Kit, s: CarShape, spec: CarSpec): void {
  const [f, r] = spec.axles;
  for (const side of [-1, 1]) {
    strip(k, s, 'chequer', side, 0.35, s.L - 0.3, 0.43, 0.6, 0.42);
    strip(k, s, 'patrolText', side, f + 0.5, r - 0.45, 0.16, 0.36, 1, true);
  }
  // Roof bar: blue and red under clear lenses, and a pod in the middle.
  const u = spec.cabin.a1 + 0.55;
  const y = s.roofAt(u) - 0.02;
  k.box('trim', 0, y, s.z(u), 1.24, 0.05, 0.3, 0x18191b, 0.02);
  k.box('beaconBlue', -0.34, y + 0.05, s.z(u), 0.52, 0.1, 0.26, 0xffffff, 0.04);
  k.box('beaconRed', 0.34, y + 0.05, s.z(u), 0.52, 0.1, 0.26, 0xffffff, 0.04);
  k.box('headlamp', 0, y + 0.05, s.z(u), 0.16, 0.09, 0.27, 0xffffff, 0.03);
  // Bonnet: the word, backwards for the mirror ahead.
  const nose = s.z(0.55);
  k.add('patrolBonnet', new THREE.PlaneGeometry(0.9, 0.2).rotateX(-Math.PI / 2 + 0.12).translate(0, curve(spec.deck, 0.55) + 0.012, nose));
}

function van(k: Kit, s: CarShape, spec: CarSpec): void {
  const zt = s.z(s.L) + 0.004;
  // Two rear doors: split, handles, small windows, and a step.
  k.box('trim', 0, 0.42, zt, 0.012, 1.42, 0.01, 0x060606);
  for (const x of [-0.42, 0.42]) {
    k.poly('carGlass', [[x - 0.3, 1.42, zt + 0.003], [x + 0.3, 1.42, zt + 0.003], [x + 0.3, 1.8, zt + 0.003], [x - 0.3, 1.8, zt + 0.003]]);
    k.box('trim', x, 1.4, zt, 0.64, 0.025, 0.02, 0x0b0b0c);
    k.box('trim', x, 1.8, zt, 0.64, 0.025, 0.02, 0x0b0b0c);
  }
  k.box('chrome', -0.08, 1.05, zt + 0.02, 0.04, 0.16, 0.03, 0x2a2a2c, 0.01);
  k.box('trim', 0, 0.3, zt + 0.06, s.planAt(s.L) * 1.6, 0.06, 0.14, 0x141516, 0.02);
  // Sliding door rail, and a roof rack.
  for (const side of [-1, 1]) {
    const [x, y] = s.section(3.3, 0.5);
    k.box('trim', side * (x + 0.01), y + 0.02, s.z((spec.box! + 3.3) / 2 + 0.6), 0.02, 0.03, 2.6, 0x0d0d0e);
  }
  for (let u = 2.3; u < 4.9; u += 0.65) k.box('chrome', 0, 2.06, s.z(u), 1.5, 0.04, 0.05, 0x55585c, 0.01);
  for (const x of [-0.72, 0.72]) k.box('chrome', x, 2.06, s.z(3.6), 0.05, 0.06, 2.7, 0x55585c, 0.01);
}

/** The glass of the two decks, bottom to top, and the ceiling over each (m off the road). */
export const BUS_WINDOWS = [{ from: 1.36, to: 2.06, ceiling: 2.41 }, { from: 2.62, to: 3.66, ceiling: 3.78 }] as const;
/**
 * The two decks: the floor, the hip of whoever sits there (low: the bus is a small one, and their heads were in the ceiling),
 * the first row of seats from the nose, and how far short of the tail they stop.
 */
const DECKS = [{ floor: 0.8, hip: 1.13, from: 3.9, short: 1.2 }, { floor: 2.62, hip: 2.78, from: 0.7, short: 1.4 }] as const;
const rowsOf = (d: (typeof DECKS)[number], L: number): number[] => {
  const out: number[] = [];
  for (let u: number = d.from; u < L - d.short; u += 0.78) out.push(u);
  return out;
};
/** Step 234: one place to a double seat, by the window: x across, z along (nose -z), the hip off the road. */
export function busSeats(): Rider[] {
  const L = K.bus.length;
  return DECKS.flatMap((d) => rowsOf(d, L).flatMap((u) => [-0.74, 0.74].map((x) => ({ x, z: u - L / 2 + 0.02, hip: d.hip })))).map((s, i) => ({ i, ...s }));
}
/** Which of these seats somebody is in, on the `n`th bus. */
export function seatsTaken(all: readonly Rider[], n: number): readonly Rider[] {
  const { taken, most } = TRAFFIC_MODEL.riders;
  const drawn = all.map((s) => ({ s, k: hash01(n * 97 + s.i, 234) })).sort((a, b) => a.k - b.k);
  const some = drawn.filter((q) => q.k < taken).slice(0, most);
  return (some.length ? some : drawn.slice(0, 1)).map((q) => q.s).sort((a, b) => a.i - b.i);
}
const aboard = new Map<number, readonly Rider[]>();
const NOBODY: readonly Rider[] = [];
/** Who is aboard the `n`th vehicle: the same ones whenever it is asked. */
export function ridersOf(build: Build, n: number): readonly Rider[] {
  if (build !== 'bus') return NOBODY;
  let who = aboard.get(n);
  if (!who) aboard.set(n, (who = seatsTaken(busSeats(), n)));
  return who;
}

/** A red double-decker, square-rigged like the ones the city still runs. Nose to -z; the doors on the left (-x). */
export function bus(k: Kit, kind: Kind): void {
  const L = kind.length;
  const W = kind.width;
  const r = kind.wheel.radius;
  const A = r + 0.1;
  const axles = kind.wheel.at.map((a) => a * L);
  const z = (u: number): number => u - L / 2;
  const RED = 0xa8161c;
  const skirt = 1.12;
  // Skirt, open over the wheels.
  const cuts = axles.flatMap((a) => [a - A, a + A]);
  const edges = [0, ...cuts, L];
  for (let i = 0; i < edges.length; i += 2) k.box('fleetPaint', 0, 0.34, z((edges[i]! + edges[i + 1]!) / 2), W, skirt - 0.34, edges[i + 1]! - edges[i]!, RED, i === 0 || i === edges.length - 2 ? 0.06 : 0);
  for (const a of axles) {
    const sh = new THREE.Shape();
    sh.moveTo(-A, skirt);
    sh.lineTo(A, skirt);
    sh.lineTo(A, r);
    for (let i = 1; i < 24; i++) sh.lineTo(A * Math.cos((i / 24) * Math.PI), r + A * Math.sin((i / 24) * Math.PI));
    sh.lineTo(-A, r);
    for (const side of [-1, 1]) {
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }).rotateY(Math.PI / 2).translate(side * (W / 2) - (side > 0 ? 0.05 : 0), 0, z(a));
      k.add('fleetPaint', g, RED);
    }
    k.add('trim', new THREE.CylinderGeometry(A, A, W - 0.1, 28, 1, true, Math.PI * 0.5, Math.PI).rotateZ(Math.PI / 2).translate(0, r, z(a)), 0x0b0b0c);
    k.add('trim', new THREE.TorusGeometry(A, 0.02, 6, 28, Math.PI).rotateY(Math.PI / 2).translate(-W / 2 - 0.005, r, z(a)), 0x161617);
    k.add('trim', new THREE.TorusGeometry(A, 0.02, 6, 28, Math.PI).rotateY(Math.PI / 2).translate(W / 2 + 0.005, r, z(a)), 0x161617);
  }
  // Sides: painted bands, glass between them, pillars, rubbers.
  const bands: [number, number][] = [[skirt, 1.36], [2.06, 2.62], [3.66, 3.86]];
  const decks = BUS_WINDOWS.map((w) => [w.from, w.to] as const);
  const door: [number, number] = [axles[0]! + A + 0.08, axles[0]! + A + 1.18];
  const T = 0.05;
  for (const side of [-1, 1]) {
    const x = side * (W / 2 - T / 2);
    for (const [y0, y1] of bands) k.box('fleetPaint', x, y0, z(L / 2), T, y1 - y0, L - 0.2, RED);
    for (const [di, [y0, y1]] of decks.entries()) {
      const from = 0.18;
      const to = L - 0.18;
      const panes = Math.round((to - from) / 1.05);
      const step = (to - from) / panes;
      for (let i = 0; i <= panes; i++) {
        const u = from + i * step;
        const w = i === 0 || i === panes ? 0.2 : 0.12;
        k.box('fleetPaint', x, y0, z(u), T, y1 - y0, w, RED);
      }
      k.poly('carGlass', [[x, y0, z(from)], [x, y0, z(to)], [x, y1, z(to)], [x, y1, z(from)]]);
      for (const y of [y0 + 0.02, y1 - 0.02]) k.box('trim', side * (W / 2 + 0.004), y - 0.015, z(L / 2), 0.012, 0.03, to - from, 0x111112);
      // The driver's cab, lower deck front, on the right.
      if (di === 0 && side > 0) k.box('fleetPaint', x, y0, z(0.75), T, 0.2, 0.06, RED);
    }
    // Lower deck below the windows is solid; the doors take a bite out of the left.
    const lo = side < 0 ? [[0.1, door[0]], [door[1], L - 0.1]] : [[0.1, L - 0.1]];
    for (const [u0, u1] of lo) k.box('fleetPaint', x, skirt, z((u0! + u1!) / 2), T, 1.36 - skirt, u1! - u0!, RED);
    if (side < 0) {
      // Folding doors: glass, frames, a split, and the step.
      k.poly('carGlass', [[x - 0.03, 0.42, z(door[0])], [x - 0.03, 0.42, z(door[1])], [x - 0.03, 2.04, z(door[1])], [x - 0.03, 2.04, z(door[0])]]);
      for (const u of [door[0], (door[0] + door[1]) / 2, door[1]]) k.box('trim', x - 0.03, 0.42, z(u), 0.04, 1.62, 0.05, 0x1a1b1c);
      k.box('trim', x - 0.03, 2.02, z((door[0] + door[1]) / 2), 0.04, 0.05, door[1] - door[0], 0x1a1b1c);
      k.box('trim', x - 0.03, 1.22, z((door[0] + door[1]) / 2), 0.03, 0.04, door[1] - door[0], 0x1a1b1c);
      k.box('trim', -W / 2 + 0.25, 0.32, z((door[0] + door[1]) / 2), 0.5, 0.1, door[1] - door[0], 0x2b2c2e);
    }
    // Cream between the decks; the advert above it.
    k.box('cream', side * (W / 2 + 0.006), 2.14, z(L / 2), 0.014, 0.2, L - 0.15, 0xe9dfc6, 0.004);
    const ad = new THREE.PlaneGeometry(4.2, 0.24);
    if (side > 0) ad.rotateY(Math.PI / 2);
    else ad.rotateY(-Math.PI / 2);
    k.add('busAd', ad.translate(side * (W / 2 + 0.008), 2.47, z(L * 0.55)));
  }
  // Roof, crowned; corners rounded off.
  k.box('fleetPaint', 0, 3.78, z(L / 2), W, 0.36, L, RED, 0.18);
  for (const sx of [-1, 1]) for (const u of [0.06, L - 0.06]) k.add('fleetPaint', new THREE.CylinderGeometry(0.08, 0.08, 3.5, 12).translate(sx * (W / 2 - 0.06), 0.34 + 1.75, z(u)), RED);
  // Ends: windscreen and blind at the front, the stair window at the back.
  for (const [u, dir] of [[0, -1], [L, 1]] as const) {
    const zz = z(u) + dir * 0.01;
    for (const [y0, y1] of bands) k.box('fleetPaint', 0, y0, z(u) - dir * 0.02, W - 0.1, y1 - y0, 0.05, RED);
    for (const [y0, y1] of decks) {
      for (const x of [-W / 2 + 0.09, 0, W / 2 - 0.09]) k.box('fleetPaint', x, y0, z(u) - dir * 0.02, x === 0 ? 0.12 : 0.16, y1 - y0, 0.05, RED);
      k.poly('carGlass', [[-W / 2, y0, zz], [W / 2, y0, zz], [W / 2, y1, zz], [-W / 2, y1, zz]]);
    }
  }
  const front = z(0) - 0.012;
  const back = z(L) + 0.012;
  const blind = new THREE.PlaneGeometry(1.7, 0.24).rotateY(Math.PI).translate(0, 3.71, front - 0.01);
  k.add('busBlind', blind);
  k.box('trim', 0, 3.57, front, 1.8, 0.3, 0.02, 0x0a0a0a);
  for (const s of [-1, 1]) {
    k.add('frontlamp', new THREE.SphereGeometry(0.11, 20, 12).scale(1, 1, 0.5).translate(s * 0.92, 0.82, front - 0.02), 0xffffff);
    k.add('chrome', new THREE.TorusGeometry(0.11, 0.015, 8, 24).translate(s * 0.92, 0.82, front - 0.03), 0xdddddd);
    k.box('amber', s * 1.1, 1.02, front - 0.01, 0.12, 0.08, 0.04, 0xffa040, 0.015);
    k.box('taillamp', s * 1.05, 0.85, back, 0.16, 0.42, 0.06, 0xc01820, 0.03);
    k.box('amber', s * 1.05, 1.32, back, 0.14, 0.08, 0.04, 0xff9a30, 0.01);
  }
  k.box('trim', 0, 0.3, front - 0.03, W + 0.04, 0.24, 0.12, 0x151617, 0.04);
  k.box('trim', 0, 0.3, back + 0.03, W + 0.04, 0.24, 0.12, 0x151617, 0.04);
  k.box('trim', 0, 0.62, front - 0.005, 1.2, 0.36, 0.03, 0x111111, 0.02);
  for (let i = 0; i < 6; i++) k.box('chrome', 0, 0.66 + i * 0.05, front - 0.02, 1.12, 0.012, 0.02, 0x777777);
  k.add('plateBF', new THREE.PlaneGeometry(0.52, 0.112).rotateY(Math.PI).translate(0, 0.5, front - 0.1));
  k.add('plateBR', new THREE.PlaneGeometry(0.52, 0.112).translate(0, 1.15, back + 0.005));
  for (const s of [-1, 1]) {
    k.rod('trim', [s * (W / 2), 2.0, z(0.3)], [s * (W / 2 + 0.32), 2.1, z(0.1)], 0.02, 0x16171a);
    k.box('trim', s * (W / 2 + 0.36), 1.82, z(0.1), 0.1, 0.36, 0.06, 0x16171a, 0.02);
    k.sheet('mirror', s * (W / 2 + 0.36), 1.86, z(0.1) - 0.032, 0.08, 0.28);
  }
  // Inside: floors, a stair, rows of seats on both decks, a lit ceiling strip.
  k.box('trim', 0, DECKS[0].floor - 0.04, z(L / 2), W - 0.12, 0.04, L - 0.2, 0x3b3a38);
  k.box('trim', 0, 2.48, z(L / 2), W - 0.12, 0.14, L - 0.2, 0x2e2d2b);
  for (let i = 0; i < 7; i++) k.box('trim', W / 2 - 0.5, DECKS[0].floor + 0.05 + i * 0.24, z(L - 0.55 - i * 0.22), 0.8, 0.06, 0.3, 0x3a3936);
  const row = (u: number, hip: number, x: number): void => {
    k.box('moquette', x, hip - 0.16, z(u), 0.86, 0.12, 0.42, 0xffffff, 0.04);
    k.box('moquette', x, hip - 0.04, z(u) + 0.2, 0.86, 0.52, 0.08, 0xffffff, 0.04);
    k.box('chrome', x - 0.43, hip + 0.46, z(u) + 0.22, 0.03, 0.03, 0.03, 0xc0c0c0);
  };
  for (const d of DECKS) for (const u of rowsOf(d, L)) for (const x of [-0.6, 0.6]) row(u, d.hip, x);
  // At night the light inside is seen on the panes, over the seats behind them (step 61).
  for (const [y0, y1] of decks) {
    for (const side of [-1, 1]) k.add('busGlow', new THREE.PlaneGeometry(L - 0.4, y1 - y0).rotateY((side * Math.PI) / 2).translate(side * (W / 2 - T - 0.01), (y0 + y1) / 2, 0));
    for (const [u, dir] of [[0, -1], [L, 1]] as const) k.add('busGlow', new THREE.PlaneGeometry(W - 0.2, y1 - y0).rotateY(dir < 0 ? Math.PI : 0).translate(0, (y0 + y1) / 2, z(u) - dir * 0.06));
  }
  for (const y of [2.42, 3.74]) k.box('cabinLight', 0, y, z(L / 2), 0.16, 0.02, L - 1.4, 0xffffff);
  k.box('trim', 0.7, DECKS[0].floor, z(0.4), 0.7, 0.55, 0.3, 0x1d1d1f, 0.04);
  k.add('trim', new THREE.TorusGeometry(0.22, 0.02, 8, 24).rotateX(-1.1).translate(0.7, 1.45, z(0.48)), 0x0c0c0d);
}

const steel = (b: Build): boolean => K[kindOf(b)].wheel.rim === 'steel';

/** A tail lamp's lens. */
const TAIL = 0xc01820;
const LIGHTS = ['frontlamp', 'taillamp', 'busGlow'] as const;

/**
 * GFX-MAP, step 61: the lamps of what is driven about, in place of the plain glass a parked car has. They come up with the
 * night by `glows` (`Slice.update`). A tail lamp shines by its instance's colour, which is how braking makes it brighter.
 */
export function vehicleLights(m: Map<string, THREE.Material>): void {
  const L = GFX.vehicleLights;
  const lit = (name: (typeof LIGHTS)[number], glows: number, p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({ emissiveIntensity: glows * 0.12, ...p });
    mat.userData.glows = glows;
    m.set(name, mat);
    return mat;
  };
  lit('frontlamp', L.front, { vertexColors: true, color: 0xe6ebee, emissive: 0xfff0cc, roughness: 0.08, envMapIntensity: 1.2 });
  const tail = lit('taillamp', L.tail, { vertexColors: true, color: 0xc01820, emissive: 0xffffff, roughness: 0.1, envMapIntensity: 0.9 });
  tail.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb;');
  };
  tail.customProgramCacheKey = () => 'taillamp';
  // Step 148: an instance's colour says which side is lit (red the left one, green the right), and leaves the lens its own.
  const amber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, envMapIntensity: 0.9 });
  amber.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSignal;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvSignal = 0.0;\n#ifdef USE_INSTANCING_COLOR\nvSignal = position.x < 0.0 ? instanceColor.r : instanceColor.g;\nvColor.rgb = color.rgb;\n#endif');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vSignal;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += vSignal * vec3(${GFX.signal.lens.map((v) => v.toFixed(2)).join(', ')});`);
  };
  amber.customProgramCacheKey = () => 'signal';
  m.set('amber', amber);
  lit('busGlow', L.bus, { color: 0x000000, emissive: 0xe9eef0, roughness: 1, envMapIntensity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
}

/** The detailed fleet's own materials, on top of the stretch's. */
export function fleetMaterials(base: ReadonlyMap<string, THREE.Material>): Map<string, THREE.Material> {
  const m = new Map(base);
  m.set('fleetPaint', new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0xffffff, roughness: 0.34, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 }));
  m.set('cream', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, envMapIntensity: 0.6 }));
  m.set('moquette', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: panel(64, 64, (g, w, h) => {
    g.fillStyle = '#23305c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = ['#c23a3a', '#e0b030', '#3a8a6a', '#11183a'][i % 4]!;
      g.fillRect((i * 37) % w, (i * 53) % h, 3 + (i % 3), 2);
    }
  }, true) }));
  m.set('cabinLight', new THREE.MeshStandardMaterial({ vertexColors: true, color: 0xfff6e0, emissive: 0xfff0d0, emissiveIntensity: GFX.vehicleLights.cabin }));
  const lit = (name: string, color: number): void => void m.set(name, new THREE.MeshStandardMaterial({ vertexColors: true, color, emissive: color, emissiveIntensity: 0.9, roughness: 0.2, transparent: true, opacity: 0.92 }));
  lit('beaconBlue', 0x1c5cff);
  lit('beaconRed', 0xff2030);
  const decal = (name: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false, glow = 0): void => {
    const map = panel(w, h, draw, repeat);
    map.anisotropy = 8;
    m.set(name, new THREE.MeshStandardMaterial({ map, roughness: 0.35, envMapIntensity: 0.7, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) }));
  };
  // Blue and yellow squares in two rows; one repeat is two squares wide.
  decal('chequer', 128, 128, (g, w, h) => {
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 2; j++) {
        g.fillStyle = (i + j) % 2 ? '#f2d21a' : '#1f3c94';
        g.fillRect((i * w) / 2, (j * h) / 2, w / 2, h / 2);
      }
  }, true);
  decal('patrolText', 512, 96, (g, w, h) => {
    g.fillStyle = '#f4f5f6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f3c94';
    g.font = `bold 64px ${GILL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('CITY PATROL', w / 2, h / 2 + 3);
  });
  decal('patrolBonnet', 512, 112, (g, w, h) => {
    g.fillStyle = '#f4f5f6';
    g.fillRect(0, 0, w, h);
    g.translate(w, 0);
    g.scale(-1, 1);
    g.fillStyle = '#1f3c94';
    g.font = `bold 78px ${GILL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('PATROL', w / 2, h / 2 + 4);
  });
  decal('busBlind', 512, 72, (g, w, h) => {
    g.fillStyle = '#0b0b0b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd24a';
    g.font = `bold 44px ${GILL}`;
    g.textBaseline = 'middle';
    g.fillText('88½', 10, h / 2 + 2);
    g.font = `36px ${GILL}`;
    g.fillText('CIRCUS  ·  SOHO  ·  CIRCUS', 92, h / 2 + 2);
  }, false, 0.8);
  decal('busAd', 1024, 60, (g, w, h) => {
    g.fillStyle = '#16223f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c8102e';
    g.fillRect(0, 0, 150, h);
    g.fillStyle = '#ffffff';
    g.font = `bold 34px ${GILL}`;
    g.textBaseline = 'middle';
    g.fillText('LIVE', 34, h / 2 + 2);
    g.font = `30px ${GILL}`;
    g.fillText('CIVIC ONE   ·   Nothing has happened. More at six.', 176, h / 2 + 2);
  });
  return m;
}

interface Pool {
  meshes: THREE.InstancedMesh[];
  paint: THREE.InstancedMesh | null;
  /** The tail lamp lenses, which light when it brakes. */
  tail?: THREE.InstancedMesh | null;
  /** The amber lenses, left and right told apart by the colour's red and green. */
  amber?: THREE.InstancedMesh | null;
  n: number;
}

/** Where the driver sits: right-hand drive, x across, z along (nose -z), and the hip's height off the road. */
export function seatOf(build: Build): { x: number; z: number; hip: number } {
  const spec = FLEET_SPECS[build];
  if (!spec) return { x: 0.7, z: 0.95 - K.bus.length / 2, hip: 1.13 };
  const { a0 } = spec.cabin;
  const u = spec.box === undefined ? a0 + 1.15 : Math.min(a0 + 1.15, spec.box - 0.4);
  return { x: 0.34, z: u - spec.length / 2 + 0.12, hip: spec.sill + 0.1 + 0.2 };
}

/** Plates, blinds and adverts: which picture goes on which place of a sculpted body. */
const PICTURE: Record<Plate[0], (b: Build) => string> = {
  front: (b) => (b === 'cab' ? 'plateAF' : 'plateBF'),
  back: (b) => (b === 'cab' ? 'plateAR' : 'plateBR'),
  adL: () => 'busAd',
  adR: () => 'busAd',
};

/** VEHICLES-REAL: one of our sculptures as meshes, a material each, with its plates and adverts on. */
export function sculpture(build: Build, s: Pick<Sculpted, 'fine' | 'plates' | 'axles'>, mats: ReadonlyMap<string, THREE.Material>): THREE.Group {
  const root = new THREE.Group();
  const add = (name: string, g: THREE.BufferGeometry): void => {
    const material = mats.get(name);
    if (!material) throw new Error(`fleet: no material "${name}"`);
    const mesh = new THREE.Mesh(g, material);
    mesh.name = `slice_${name}`;
    mesh.castShadow = !material.transparent;
    root.add(mesh);
  };
  for (const [name, g] of s.fine) {
    // Step 61: by night the windows of a bus are lit from inside.
    if (build === 'bus' && name === 'carGlass') add('busGlow', g.clone());
    if (name === 'taillamp') {
      // The lamp shines by its lens's own colour (step 61).
      const [c, red] = [g.getAttribute('color'), new THREE.Color(TAIL)];
      // A free model's lens keeps its own light and dark, all of it red.
      const shade = (i: number): number => (s.axles ? Math.min(1, GFX.tailLens.least + GFX.tailLens.own * Math.max(c.getX(i), c.getY(i), c.getZ(i))) : 1);
      const lens = g.clone();
      lens.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c.count * 3).map((_, i) => [red.r, red.g, red.b][i % 3]! * shade(Math.floor(i / 3))), 3));
      add(name, lens);
      continue;
    }
    if (name !== 'headlamp') {
      add(name, g);
      continue;
    }
    // GFX-MAP, step 61: those at the nose come up with the night; the white ones at the back are for reversing.
    const [p, index] = [g.getAttribute('position'), g.index!.array];
    const ends: [number[], number[]] = [[], []];
    for (let i = 0; i < index.length; i += 3) ends[p.getZ(index[i]!) < 0 ? 0 : 1].push(index[i]!, index[i + 1]!, index[i + 2]!);
    ends.forEach((some, back) => {
      if (some.length) add(back ? 'headlamp' : 'frontlamp', g.clone().setIndex(some));
    });
  }
  const flat = new Kit();
  for (const [name, at, w, h, tilt] of s.plates) {
    const turn = { front: Math.PI, back: 0, adL: -Math.PI / 2, adR: Math.PI / 2 }[name];
    flat.add(PICTURE[name](build), new THREE.PlaneGeometry(w, h).rotateX(-tilt).rotateY(turn).translate(...at));
  }
  for (const m of [...flat.build(mats).children]) root.add(m);
  return root;
}

export class FleetFine {
  readonly seat = (b: Build): { x: number; z: number; hip: number } => this.sculpted?.get(b)?.seat ?? seatOf(b);
  /** Who is aboard, in this bus's own seats. */
  readonly riders = (b: Build, n: number): readonly Rider[] => {
    const seats = this.sculpted?.get(b)?.riders;
    if (!seats?.length) return ridersOf(b, n);
    let who = this.aboard.get(n);
    if (!who) this.aboard.set(n, (who = seatsTaken(seats, n)));
    return who;
  };
  private readonly aboard = new Map<number, readonly Rider[]>();
  private readonly mats: ReadonlyMap<string, THREE.Material>;
  readonly root = new THREE.Group();
  /** Detailed inside this (m); the fleet's own models beyond, with a band so nobody flickers. */
  readonly reach = 38;
  readonly band = 4;
  /** Its lamps, for whoever knows the hour (`Slice.glow`). */
  readonly lights = new Map<string, THREE.Material>();
  private readonly bodies = new Map<Build, Pool>();
  private readonly wheels = new Map<string, Pool>();
  private readonly spots = new Map<Build, { key: string; x: number; r: number; scale: number; zs: readonly number[] }>();
  private readonly m = new THREE.Matrix4();
  private readonly t = new THREE.Matrix4();
  private readonly color = new THREE.Color();

  constructor(materials: ReadonlyMap<string, THREE.Material>, count: number, private readonly sculpted: SculptedFleet | null = null) {
    this.root.name = 'fleetFine';
    const mats = (this.mats = fleetMaterials(materials));
    vehicleLights(mats);
    for (const n of LIGHTS) this.lights.set(n, mats.get(n)!);
    const pool = (g: THREE.Group, n: number, tinted: boolean): Pool => {
      const p: Pool = { meshes: [], paint: null, n: 0 };
      for (const o of g.children) {
        if (!(o instanceof THREE.Mesh)) continue;
        // FB-1210-1: gives way to the fleet's own model a pixel at a time across TRAFFIC_MODEL.dissolve.fine.
        setDissolve(o.geometry, 0, 0, TRAFFIC_MODEL.dissolve.fine[0], TRAFFIC_MODEL.dissolve.fine[1]);
        dissolvable(o.material as THREE.Material);
        lampLit(o.material as THREE.Material);
        const mesh = new THREE.InstancedMesh(o.geometry, o.material, n);
        mesh.name = `fine_${o.name}`;
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.castShadow = o.castShadow;
        mesh.receiveShadow = true;
        mesh.count = 0;
        if (tinted && o.name === 'slice_taillamp') {
          mesh.setColorAt(0, this.color.set(0xffffff));
          p.tail = mesh;
        }
        if (tinted && o.name === 'slice_amber') {
          mesh.setColorAt(0, this.color.setRGB(0, 0, 0));
          p.amber = mesh;
        }
        if (tinted && o.name === 'slice_fleetPaint') {
          mesh.setColorAt(0, this.color.set(0xffffff));
          p.paint = mesh;
        }
        p.meshes.push(mesh);
        this.root.add(mesh);
      }
      return p;
    };
    for (const b of BUILDS) {
      const kind: Kind = K[kindOf(b)];
      const k = new Kit();
      const spec = FLEET_SPECS[b];
      const own = sculpted?.get(b);
      if (own) this.bodies.set(b, pool(sculpture(b, own, mats), count, true));
      else if (spec) car(k, spec, { wheels: false, decor: b === 'patrol' ? (s) => patrol(k, s, spec) : kindOf(b) === 'van' ? (s) => van(k, s, spec) : undefined });
      else bus(k, kind);
      if (!own) this.bodies.set(b, pool(k.build(mats), count, true));
      // One set of wheels a kind, drawn to the size this body has.
      const full = kind.wheel.radius;
      const r = own?.radius ?? full;
      const key = `${full}-${steel(b)}`;
      const zs = own?.axles ?? (spec && !own ? spec.axles.map((a) => a - spec.length / 2) : kind.wheel.at.map((a) => (a - 0.5) * kind.length));
      const x = own ? own.track : spec ? curve(spec.plan, spec.axles[0]) * spec.half - 0.115 : kind.width / 2 - 0.2;
      this.spots.set(b, { key, x, r, scale: r / full, zs });
      if (!this.wheels.has(key)) {
        const w = new Kit();
        wheel(w, 0, 0, 0, full, 1, steel(b));
        this.wheels.set(key, pool(w.build(mats), count * 4, false));
      }
    }
  }

  private moped: { body: Pool; wheels: Pool; r: number; zs: readonly number[] } | null = null;
  get hasMoped(): boolean {
    return this.moped !== null;
  }

  /** The Patrol's motorbike, made over from a free model (scripts/vehicles/bike.py). */
  setBike(s: SculptedBike, count: number): void {
    const part = (fine: SculptedBike['fine']): THREE.Group => sculpture('patrol', { fine, plates: [], axles: s.axles }, this.mats);
    this.setMoped(part(s.fine), new THREE.Group(), part(s.wheel), 0, s.radius, s.axles, count);
  }

  /** The Patrol's moped, built by the rides (src/slice/rides.ts): frame and fork as one body, its two wheels. */
  setMoped(frame: THREE.Group, fork: THREE.Group, wheel: THREE.Group, forkZ: number, r: number, zs: readonly number[], count: number): void {
    const body = new THREE.Group();
    for (const o of frame.children) body.add(o.clone());
    for (const o of fork.children) {
      const m = (o as THREE.Mesh).clone();
      m.geometry = m.geometry.clone().translate(0, 0, forkZ);
      body.add(m);
    }
    const pool = (g: THREE.Group, n: number): Pool => {
      const p: Pool = { meshes: [], paint: null, n: 0 };
      for (const o of g.children) {
        if (!(o instanceof THREE.Mesh)) continue;
        // FB-1210-1: gives way to the Patrol's own moped across the same band as the cars. Its own copy: the shapes are
        // the rides', which the player's bike draws whole.
        const geometry = (o.geometry as THREE.BufferGeometry).clone();
        setDissolve(geometry, 0, 0, TRAFFIC_MODEL.dissolve.fine[0], TRAFFIC_MODEL.dissolve.fine[1]);
        dissolvable(o.material as THREE.Material);
        lampLit(o.material as THREE.Material);
        const mesh = new THREE.InstancedMesh(geometry, o.material, n);
        mesh.frustumCulled = false;
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.count = 0;
        if (o.name === 'slice_taillamp') {
          mesh.setColorAt(0, this.color.set(0xffffff));
          p.tail = mesh;
        }
        p.meshes.push(mesh);
        this.root.add(mesh);
      }
      return p;
    };
    this.moped = { body: pool(body, count), wheels: pool(wheel, count * 2), r, zs };
  }

  /** The tail lamp of the one being put. Brakes on: that much brighter than its own red (over 1: the picture keeps it and it blooms). */
  private lens(p: Pool, brake: boolean): void {
    p.tail?.setColorAt(p.n, brake ? this.color.setRGB(...GFX.brake.lens) : this.color.setRGB(1, 1, 1));
  }

  /** One Patrol moped; false if there is no fine one. */
  putMoped(base: THREE.Matrix4, roll: number, brake = false): boolean {
    const m = this.moped;
    if (!m || m.body.n >= m.body.meshes[0]!.instanceMatrix.count) return false;
    for (const mesh of m.body.meshes) mesh.setMatrixAt(m.body.n, base);
    this.lens(m.body, brake);
    m.body.n++;
    for (const z of m.zs) {
      this.m.copy(base).multiply(this.t.makeTranslation(0, m.r, z)).multiply(this.t.makeRotationX(-roll));
      for (const mesh of m.wheels.meshes) mesh.setMatrixAt(m.wheels.n, this.m);
      m.wheels.n++;
    }
    return true;
  }

  private pools(): Pool[] {
    return [...this.bodies.values(), ...this.wheels.values(), ...(this.moped ? [this.moped.body, this.moped.wheels] : [])];
  }

  begin(): void {
    for (const p of this.pools()) p.n = 0;
  }

  /** One vehicle at `base` (its ground, facing -z turned to its heading): body (at `at`, on its springs), tint, and four wheels turned and steered. */
  put(build: Build, base: THREE.Matrix4, tint: number, roll: number, steer: number, brake = false, signal: SignalLit = SIGNAL_OFF, at = base): void {
    const body = this.bodies.get(build)!;
    if (body.n >= body.meshes[0]!.instanceMatrix.count) return;
    for (const mesh of body.meshes) mesh.setMatrixAt(body.n, at);
    body.paint?.setColorAt(body.n, this.color.set(tint));
    this.lens(body, brake);
    body.amber?.setColorAt(body.n, this.color.setRGB(signal[0], signal[1], 0));
    body.n++;
    const spot = this.spots.get(build)!;
    const wheels = this.wheels.get(spot.key)!;
    for (const [i, z] of spot.zs.entries())
      for (const side of [1, -1]) {
        if (wheels.n >= wheels.meshes[0]!.instanceMatrix.count) return;
        this.m.copy(base).multiply(this.t.makeTranslation(side * spot.x, spot.r, z));
        if (i === 0) this.m.multiply(this.t.makeRotationY(-steer));
        if (side < 0) this.m.multiply(this.t.makeRotationY(Math.PI));
        this.m.multiply(this.t.makeRotationX(-roll * side));
        if (spot.scale !== 1) this.m.multiply(this.t.makeScale(spot.scale, spot.scale, spot.scale));
        for (const mesh of wheels.meshes) mesh.setMatrixAt(wheels.n, this.m);
        wheels.n++;
      }
  }

  end(): void {
    for (const p of this.pools())
      for (const mesh of p.meshes) {
        mesh.count = p.n;
        mesh.visible = p.n > 0;
        if (!p.n) continue;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
  }
}
