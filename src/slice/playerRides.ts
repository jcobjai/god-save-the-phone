import * as THREE from 'three';
import type { VehicleId } from '../config';
import { lampLit } from '../render/lampMap';
import { fleetMaterials } from './fleet';
import { finishMaterial, joinFinishes } from './finishes';
import { Kit, type V3 } from './kit';
import { bolt, cable, chain, chainLoop, coil, headlight, hull, mudguard, plainer, plate, rotor, round, spokes, sprocket, tube, turned, tyre } from './machinery';
import { lean } from '../render/lean';
import { TOUCH } from '../core/device';
import { type RideParts, fineRides, stopLamp } from './rides';
import { panel } from './slice';

/**
 * PLAYER-RIDES (Leo, 24 December 2026: "主角嘅車仲係舊model未改"): the player's four rides made over, part by part: butted
 * and lugged frames, chain link by link, drilled discs, a twin with its fins and carburettors. Wheels, grips, saddle and
 * pedals stand where `src/render/rides.ts` has them, so whoever rides fits as before. Model space: ground between the
 * wheels, nose towards -z; fork parts from the fork's pivot; wheels and cranks about their axle, along x.
 */
export interface RideShape {
  frame: (k: Kit) => void;
  fork: (k: Kit) => void;
  wheel: (k: Kit) => void;
  crank?: (k: Kit) => void;
  crankAt?: V3;
}

const P = 'ridePaint';
const ALLOY = 0xb9bcc1;
const BRIGHT = 0xd6d9dd;
const BLACK = 0x1a1b1d;
const GILT = 0xc9a24a;
const RED = 0xc01820;
const BOTH = [-1, 1] as const;

// ---------------------------------------------------------------- shared fittings
/** A pedal on the end of a crank's arm, `s` its side: axle, body, cage with teeth, reflectors. */
function pedal(k: Kit, s: number, r: number, x: number): void {
  const z = -s * r;
  k.rod('alloy', [s * (x - 0.03), 0, z], [s * (x + 0.045), 0, z], 0.0055, ALLOY, 8);
  turned(k, 'blackened', [s * (x - 0.012), 0, z], [s, 0, 0], [[0, 0], [0.013, 0], [0.011, 0.02], [0.013, 0.048], [0, 0.048]], BLACK, 14);
  for (const q of BOTH) {
    k.box('rubber', s * (x + 0.012), -0.011, z + q * 0.029, 0.074, 0.022, 0.014, 0x202124, 0.003);
    for (let i = 0; i < 5; i++) k.box('rubber', s * (x - 0.018 + i * 0.015), 0.01, z + q * 0.029, 0.006, 0.004, 0.012, 0x2a2b2e);
    k.box('amber', s * (x + 0.012), -0.006, z + q * 0.0365, 0.04, 0.012, 0.002, 0xff9a30);
  }
  for (const q of [-0.026, 0.05]) k.box('alloy', s * (x + q), -0.007, z, 0.004, 0.014, 0.062, ALLOY, 0.001);
}
/** Arms from the middle outwards, forward on the left as the feet have them. */
function arms(k: Kit, r: number, x: number, color: number): void {
  for (const s of BOTH) {
    tube(k, 'alloy', [[s * 0.062, 0, 0], [s * 0.07, 0, -s * r * 0.5], [s * (x - 0.034), 0, -s * r]], (t) => [0.0065, 0.0165 - 0.006 * t], color, 12);
    turned(k, 'alloy', [s * 0.05, 0, 0], [s, 0, 0], [[0, 0], [0.021, 0], [0.021, 0.022], [0.016, 0.027], [0.009, 0.028], [0.008, 0.024], [0, 0.024]], color, 20);
    turned(k, 'alloy', [s * (x - 0.043), 0, -s * r], [s, 0, 0], [[0, 0], [0.0125, 0], [0.0125, 0.014], [0, 0.014]], color, 16);
  }
  k.rod('blackened', [-0.055, 0, 0], [0.055, 0, 0], 0.0085, 0x55585e, 10);
}
/** A saddle: `z` its nose to `z1` its tail at height `y`, on two rails. */
function saddle(k: Kit, y: number, color: number, sprung: boolean, piping?: number): void {
  hull(k, 'leather', [[0.095, 0.017, y - 0.012, y + 0.02, 2.4], [0.14, 0.022, y - 0.012, y + 0.027, 2.5], [0.2, 0.031, y - 0.008, y + 0.028, 2.6], [0.26, 0.055, y - 0.006, y + 0.03, 2.6], [0.315, 0.084, y - 0.004, y + 0.037, 2.6], [0.355, 0.09, y - 0.002, y + 0.044, 2.6], [0.38, 0.072, y + 0.002, y + 0.044, 2.5]], color, 40, 36, 0.012);
  // The groove down the middle, and what rivets it or pipes it.
  hull(k, 'leather', [[0.2, 0.006, y + 0.024, y + 0.0315, 2], [0.28, 0.012, y + 0.026, y + 0.0365, 2], [0.35, 0.008, y + 0.036, y + 0.0455, 2]], 0x120c08, 12, 10, 0.006);
  if (piping === undefined) for (const [x, z, q] of [[0, 0.108, 0.0225], [-0.03, 0.372, 0.044], [0.03, 0.372, 0.044], [-0.062, 0.36, 0.04], [0.062, 0.36, 0.04]] as const) k.add('brassy', new THREE.SphereGeometry(0.0055, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, y + q, z), GILT);
  else for (const s of BOTH) cable(k, 'leather', [[s * 0.02, y + 0.012, 0.11], [s * 0.034, y + 0.012, 0.2], [s * 0.086, y + 0.018, 0.315], [s * 0.091, y + 0.022, 0.355], [s * 0.05, y + 0.024, 0.39]], 0.0022, piping);
  for (const s of BOTH) cable(k, 'chrome', [[s * 0.012, y - 0.008, 0.115], [s * 0.021, y - 0.03, 0.175], [s * 0.022, y - 0.034, 0.27], [s * (sprung ? 0.05 : 0.035), y - (sprung ? 0.048 : 0.004), 0.34]], 0.0038, BRIGHT, 8);
  if (sprung) for (const s of BOTH) {
    coil(k, 'chrome', [s * 0.055, y - 0.052, 0.343], [s * 0.055, y - 0.004, 0.343], 0.0155, 5, 0.0026, BRIGHT);
    for (const q of [-0.054, -0.004]) turned(k, 'chrome', [s * 0.055, y + q, 0.343], [0, 1, 0], [[0, 0], [0.0175, 0], [0.0175, 0.003], [0, 0.003]], BRIGHT, 14);
  }
  k.box('blackened', 0, y - 0.043, 0.222, 0.052, 0.018, 0.042, 0x2a2b2d, 0.004);
  for (const s of BOTH) bolt(k, s * 0.027, y - 0.034, 0.222, 0.0065, s);
}
/** A lever on a bar at (x, y, z): clamp, blade reaching forward and out, cable from its end. */
function lever(k: Kit, s: number, x: number, y: number, z: number, out: number, color: number, to: readonly V3[]): void {
  turned(k, 'blackened', [s * (x - 0.012), y, z], [s, 0, 0], [[0.012, 0], [0.019, 0], [0.019, 0.022], [0.012, 0.022]], BLACK, 18);
  k.box('blackened', s * x, y - 0.012, z - 0.026, 0.026, 0.018, 0.03, BLACK, 0.004);
  tube(k, 'alloy', [[s * (x + 0.004), y - 0.004, z - 0.036], [s * (x + 0.04), y - 0.007, z - 0.055], [s * (x + 0.08), y - 0.009, z - 0.05 + out], [s * (x + 0.118), y - 0.009, z - 0.044 + out]], (t) => [0.0032, 0.008 - 0.002 * t], color, 10);
  k.add('alloy', new THREE.SphereGeometry(0.0068, 10, 8).translate(s * (x + 0.12), y - 0.009, z - 0.043 + out), color);
  turned(k, 'alloy', [s * (x - 0.012), y - 0.003, z - 0.03], [-s, 0, -0.4], [[0, 0], [0.0045, 0], [0.0045, 0.01], [0.003, 0.014], [0, 0.014]], ALLOY, 10);
  cable(k, 'rubber', [[s * (x - 0.02), y - 0.003, z - 0.034], ...to], 0.0027, 0x141517);
}
/** A ribbed grip along x round (x, y, z), `w` long. */
function grip(k: Kit, x: number, y: number, z: number, w: number, r: number, color: number, mat = 'rubber', tilt = 0): void {
  const s = Math.sign(x);
  const p: [number, number][] = [[r * 0.6, 0], [r * 1.12, 0], [r * 1.12, 0.005]];
  const n = 12;
  for (let i = 0; i < n; i++) p.push([r * 0.94, 0.007 + (i / n) * (w - 0.018)], [r, 0.007 + ((i + 0.3) / n) * (w - 0.018)], [r, 0.007 + ((i + 0.75) / n) * (w - 0.018)]);
  p.push([r * 0.98, w - 0.01], [r * 1.12, w - 0.008], [r * 1.05, w], [0, w]);
  turned(k, mat, [x - (s * w) / 2, y, z - (tilt * w) / 2], [s, 0, tilt], p, color, 20);
}
/** A clamp that something hangs from: a split collar round x. */
const collar = (k: Kit, x: number, y: number, z: number, r: number, w: number, color = BLACK, mat = 'blackened'): void => turned(k, mat, [x - w / 2, y, z], [1, 0, 0], [[r * 0.7, 0], [r * 1.35, 0], [r * 1.42, w * 0.15], [r * 1.42, w * 0.85], [r * 1.35, w], [r * 0.7, w]], color, 20);

/** Between two frame tubes: a sleeve with a gilt line at its end. */
function lug(k: Kit, a: V3, b: V3, r: readonly [number, number], long: number, color: number): void {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = long / d.length();
  const at = (t: number): V3 => [a[0] + d.x * t, a[1] + d.y * t, a[2] + d.z * t];
  tube(k, P, [a, at(l)], (t) => [r[0] + 0.0028 * (1 - t * t), r[1] + 0.0028 * (1 - t * t)], color, 20);
  tube(k, 'brassy', [at(l * 0.965), at(l * 1.02)], (): readonly [number, number] => [r[0] + 0.0007, r[1] + 0.0007], GILT, 20);
}
/** Rack over a rear wheel: a bent loop, cross bars, struts to the axle, a sprung clip. */
function rack(k: Kit, y: number, z0: number, z1: number, axle: V3, color: number, mat = 'alloy'): void {
  const w = 0.066;
  k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-w, y, z0], [-w, y, (z0 + z1) / 2], [-w, y, z1 - 0.03], [-w * 0.7, y, z1], [w * 0.7, y, z1], [w, y, z1 - 0.03], [w, y, (z0 + z1) / 2], [w, y, z0]].map((p) => new THREE.Vector3(...(p as [number, number, number]))), false, 'centripetal'), 70, 0.0055, 8), color);
  for (const x of [-0.024, 0.024]) k.rod(mat, [x, y, z0 + 0.02], [x, y, z1 - 0.002], 0.0042, color, 7);
  for (let i = 0; i < 4; i++) k.rod(mat, [-w, y, z0 + 0.03 + ((z1 - z0 - 0.08) * i) / 3], [w, y, z0 + 0.03 + ((z1 - z0 - 0.08) * i) / 3], 0.0042, color, 7);
  for (const s of BOTH) {
    k.rod(mat, [s * w, y, z1 - 0.09], [s * 0.076, axle[1] + 0.03, axle[2] + 0.012], 0.005, color, 8);
    k.rod(mat, [s * w, y, z0 + 0.12], [s * 0.076, axle[1] + 0.03, axle[2] + 0.004], 0.0045, color, 8);
    bolt(k, s * 0.078, axle[1] + 0.03, axle[2] + 0.008, 0.006, s);
  }
}
/** A lamp behind: its body, a lens of three bars, a bolt. */
function tail(k: Kit, y: number, z: number, w: number, h: number): void {
  k.box('blackened', 0, y - h / 2 - 0.004, z - 0.014, w + 0.01, h + 0.008, 0.024, BLACK, 0.006);
  k.box('taillamp', 0, y - h / 2, z, w, h, 0.016, RED, 0.006);
  for (let i = -2; i <= 2; i++) k.box('taillamp', (i * w) / 5.4, y - h / 2 + 0.003, z + 0.0085, 0.003, h - 0.006, 0.002, 0x8a0e14);
}

// ---------------------------------------------------------------- the bicycle: a town bike, somebody else's lock
const TEAL = 0x2f7f86;
const WHEEL = 0.34;
const BB: V3 = [0, 0.31, 0.04];
const bicycle: RideShape = {
  crankAt: BB,
  frame: (k) => {
    const head0: V3 = [0, 0.622, -0.4515];
    const seat: V3 = [0, 0.838, 0.202];
    turned(k, P, head0, [0, 0.25, 0.0635], [[0.012, 0], [0.0215, 0], [0.0215, 0.03], [0.0185, 0.042], [0.0185, 0.216], [0.0215, 0.228], [0.0215, 0.258], [0.012, 0.258]], TEAL, 28);
    for (const [q, w] of [[-0.012, 0.012], [0.258, 0.012]] as const) turned(k, 'chrome', [0, head0[1] + q * 0.969, head0[2] + q * 0.246], [0, 0.25, 0.0635], [[0.01, 0], [0.0225, 0], [0.024, w * 0.4], [0.0225, w], [0.01, w]], BRIGHT, 28);
    // The maker's plate: a crown, and nobody's name.
    k.move(0, 0.755, -0.441, () => {
      k.add('brassy', new THREE.SphereGeometry(0.016, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(-Math.PI / 2).scale(0.8, 1.25, 0.3), GILT);
      for (const x of [-1, 0, 1]) k.add('blackened', new THREE.ConeGeometry(0.0028, 0.009, 4).translate(x * 0.005, 0.004, -0.0052), 0x232323);
      k.box('blackened', 0, -0.005, -0.005, 0.014, 0.003, 0.001, 0x232323);
    }, 0, -0.25);
    const top: [V3, V3] = [[0, 0.842, -0.392], [0, 0.812, 0.193]];
    const down: [V3, V3] = [[0, 0.656, -0.438], [0, 0.322, 0.022]];
    tube(k, P, top, 0.0145, TEAL, 20);
    tube(k, P, down, 0.0165, TEAL, 20);
    tube(k, P, [BB, seat], 0.0155, TEAL, 20);
    lug(k, top[0], top[1], [0.0145, 0.0145], 0.05, TEAL);
    lug(k, top[1], top[0], [0.0145, 0.0145], 0.045, TEAL);
    lug(k, down[0], down[1], [0.0165, 0.0165], 0.055, TEAL);
    lug(k, down[1], down[0], [0.0165, 0.0165], 0.05, TEAL);
    lug(k, BB, seat, [0.0155, 0.0155], 0.06, TEAL);
    lug(k, seat, BB, [0.0155, 0.0155], 0.05, TEAL);
    // Bracket shell with its cups.
    turned(k, P, [-0.036, BB[1], BB[2]], [1, 0, 0], [[0.01, 0], [0.0225, 0], [0.0225, 0.072], [0.01, 0.072]], TEAL, 28);
    for (const s of BOTH) turned(k, 'alloy', [s * 0.034, BB[1], BB[2]], [s, 0, 0], [[0.0225, 0], [0.024, 0.001], [0.024, 0.006], [0.019, 0.009], [0.009, 0.009]], 0x8d9096, 24);
    for (const s of BOTH) {
      tube(k, P, [[s * 0.022, 0.31, 0.058], [s * 0.046, 0.318, 0.2], [s * 0.062, 0.33, 0.36], [s * 0.066, 0.339, 0.5]], (t) => [0.0095 - 0.0025 * t, 0.0125 - 0.005 * t], TEAL, 14);
      tube(k, P, [[s * 0.013, 0.81, 0.206], [s * 0.044, 0.66, 0.3], [s * 0.064, 0.48, 0.42], [s * 0.066, 0.352, 0.51]], (t) => [0.0085 - 0.002 * t, 0.0085 - 0.002 * t], TEAL, 14);
      plate(k, 'chrome', s * 0.066, [[0.485, 0.325], [0.51, 0.318], [0.545, 0.324], [0.55, 0.345], [0.53, 0.366], [0.505, 0.368], [0.488, 0.35]], 0.005, ALLOY, [round(0.52, WHEEL, 0.0055, 10)]);
      turned(k, 'chrome', [s * 0.068, WHEEL, 0.52], [s, 0, 0], [[0, 0], [0.012, 0], [0.012, 0.004], [0.0085, 0.005], [0.0085, 0.013], [0.004, 0.016], [0, 0.016]], BRIGHT, 6);
    }
    k.rod(P, [-0.04, 0.63, 0.318], [0.04, 0.63, 0.318], 0.0065, TEAL, 10);
    k.rod(P, [-0.03, 0.316, 0.15], [0.03, 0.316, 0.15], 0.0065, TEAL, 10);
    // Seat post, its clip, the saddle.
    turned(k, 'chrome', [0, 0.832, 0.2], [0, 0.128, 0.04], [[0, 0], [0.013, 0], [0.013, 0.108], [0, 0.108]], BRIGHT, 20);
    turned(k, 'chrome', [0, 0.832, 0.2], [0, 0.128, 0.04], [[0.0158, 0], [0.021, 0.001], [0.021, 0.018], [0.0158, 0.019]], BRIGHT, 20);
    k.box('chrome', 0, 0.832, 0.228, 0.016, 0.015, 0.02, BRIGHT, 0.002);
    saddle(k, 0.955, 0x5b351d, true);
    // Chain and what it runs on; its guard, slotted.
    sprocket(k, 'alloy', 0.052, WHEEL, 0.52, 18, 0.0365, 0.003, 0x9a9da2, 4, 0.5);
    chain(k, 'blackened', 0.052, chainLoop([BB[1], BB[2], 0.0905], [WHEEL, 0.52, 0.0375], 0.0127), 0x6c6860);
    plate(k, P, 0.0655, [[-0.052, 0.352], [-0.07, 0.385], [-0.045, 0.415], [0, 0.43], [0.05, 0.4275], [0.2, 0.414], [0.4, 0.394], [0.49, 0.382], [0.492, 0.372], [0.4, 0.378], [0.2, 0.392], [0.05, 0.403], [0, 0.403], [-0.03, 0.392], [-0.042, 0.37]], 0.003, TEAL, [], 0.0008);
    for (const [z, y] of [[0.0, 0.417], [0.36, 0.3895]] as const) bolt(k, 0.067, y, z, 0.0048);
    // Back brake: arms, blocks, cable.
    for (const s of BOTH) {
      tube(k, 'alloy', [[0, 0.722, 0.296], [s * 0.034, 0.712, 0.3], [s * 0.043, 0.68, 0.318], [s * 0.029, 0.66, 0.328]], (t) => [0.006 - 0.0015 * t, 0.009 - 0.002 * t], ALLOY, 10);
      k.box('rubber', s * 0.022, 0.648, 0.334, 0.012, 0.013, 0.05, 0x1b1b1c, 0.003);
    }
    turned(k, 'alloy', [0, 0.722, 0.283], [0, 0, 1], [[0, 0], [0.0095, 0], [0.0095, 0.026], [0, 0.026]], ALLOY, 14);
    cable(k, 'rubber', [[0.012, 0.863, -0.36], [0.017, 0.85, -0.3], [0.018, 0.832, 0.0], [0.016, 0.82, 0.16], [0.028, 0.79, 0.25], [0.022, 0.735, 0.29]], 0.0026, 0x141517);
    for (const z of [-0.25, -0.05, 0.12]) turned(k, 'chrome', [0, 0.8425 - (z + 0.392) * 0.0513, z], [0, -0.0513, 1], [[0.0148, 0], [0.0165, 0.001], [0.0165, 0.007], [0.0148, 0.008]], BRIGHT, 18);
    // Mudguard, with its stays and flap; rack; lamps.
    mudguard(k, P, WHEEL, 0.52, WHEEL + 0.026, 0.03, -0.42, 2.45, TEAL);
    for (const s of BOTH) {
      cable(k, 'chrome', [[s * 0.066, 0.35, 0.525], [s * 0.05, 0.36, 0.72], [s * 0.031, 0.375, 0.868]], 0.0021, BRIGHT);
      cable(k, 'chrome', [[s * 0.066, 0.352, 0.525], [s * 0.05, 0.5, 0.66], [s * 0.031, 0.61, 0.752]], 0.0021, BRIGHT);
    }
    k.add('rubber', new THREE.BoxGeometry(0.056, 0.075, 0.003).rotateX(-0.2).translate(0, 0.165, 0.86), 0x18191a);
    rack(k, 0.752, 0.235, 0.715, [0, WHEEL, 0.52], ALLOY);
    for (const s of BOTH) k.rod('alloy', [s * 0.064, 0.752, 0.24], [s * 0.016, 0.79, 0.212], 0.0042, ALLOY, 8);
    // The rack's sprung clip, holding down nothing.
    cable(k, 'chrome', [[-0.044, 0.764, 0.31], [-0.044, 0.77, 0.5], [-0.03, 0.774, 0.55], [0.03, 0.774, 0.55], [0.044, 0.77, 0.5], [0.044, 0.764, 0.31]], 0.0034, BRIGHT);
    for (const s of BOTH) coil(k, 'chrome', [s * 0.05, 0.764, 0.31], [s * 0.026, 0.764, 0.31], 0.0085, 5, 0.0019, BRIGHT);
    tail(k, 0.727, 0.732, 0.074, 0.04);
    turned(k, 'amber', [0, 0.47, 0.862], [0, 0.28, 1], [[0.024, 0], [0.025, 0.005], [0.021, 0.009], [0, 0.01]], RED, 24);
    // The prop stand, up; the lock, rated for nothing in particular, on its bracket.
    tube(k, 'alloy', [[-0.03, 0.302, 0.165], [-0.075, 0.292, 0.22], [-0.079, 0.286, 0.43]], (t) => [0.0075 - 0.002 * t, 0.0075 - 0.002 * t], ALLOY, 10);
    k.add('rubber', new THREE.SphereGeometry(0.0095, 10, 8).scale(1, 1, 1.4).translate(-0.079, 0.286, 0.437), BLACK);
    k.move(-0.038, 0.6, 0.125, () => {
      cable(k, 'rubber', [[0, -0.02, -0.045], [0, 0.1, -0.045], [0, 0.135, -0.03], [0, 0.148, 0], [0, 0.135, 0.03], [0, 0.1, 0.045], [0, -0.02, 0.045]], 0.0082, 0xd9b13c, 10);
      turned(k, 'blackened', [0, -0.025, -0.072], [0, 0, 1], [[0, 0], [0.0135, 0], [0.0145, 0.003], [0.0145, 0.141], [0.0135, 0.144], [0, 0.144]], BLACK, 18);
      turned(k, 'chrome', [0, -0.025, 0.071], [0, 0, 1], [[0, 0], [0.0075, 0], [0.0075, 0.003], [0, 0.003]], BRIGHT, 14);
      k.box('blackened', 0.014, 0.0, 0.0, 0.03, 0.03, 0.03, BLACK, 0.005);
    }, 0, -0.29);
  },
  fork: (k) => {
    // Crown, raked blades, ends.
    turned(k, 'chrome', [0, 0.598, -0.0375], [0, 0.25, 0.0635], [[0.01, 0], [0.024, 0.001], [0.024, 0.014], [0.018, 0.017]], BRIGHT, 24);
    hull(k, P, [[-0.055, 0.045, 0.572, 0.597, 3], [-0.036, 0.055, 0.567, 0.6, 3], [-0.018, 0.045, 0.573, 0.6, 3]], TEAL, 28, 12, 0.006);
    for (const s of BOTH) {
      tube(k, P, [[s * 0.044, 0.588, -0.0375], [s * 0.05, 0.5, -0.058], [s * 0.052, 0.41, -0.074], [s * 0.052, 0.352, -0.097]], (t) => [0.0105 - 0.0045 * t, 0.0135 - 0.0065 * t], TEAL, 16, 24);
      tube(k, 'brassy', [[s * 0.0445, 0.561, -0.0444], [s * 0.0447, 0.558, -0.0451]], 0.0131, GILT, 16);
      plate(k, 'chrome', s * 0.052, [[-0.112, 0.33], [-0.09, 0.327], [-0.084, 0.345], [-0.092, 0.364], [-0.106, 0.362], [-0.115, 0.345]], 0.005, ALLOY, [round(-0.1, WHEEL, 0.005, 10)]);
      turned(k, 'chrome', [s * 0.054, WHEEL, -0.1], [s, 0, 0], [[0, 0], [0.0115, 0], [0.0115, 0.004], [0.008, 0.005], [0.008, 0.012], [0.004, 0.015], [0, 0.015]], BRIGHT, 6);
    }
    // Headset, quill, forward stem, bars swept back to the hands.
    turned(k, 'chrome', [0, 0.878, 0.034], [0, 0.25, 0.0635], [[0.012, 0], [0.0235, 0], [0.0235, 0.007], [0.019, 0.012], [0.0145, 0.014]], BRIGHT, 24);
    turned(k, 'chrome', [0, 0.878, 0.034], [0, 0.25, 0.0635], [[0, 0.01], [0.0112, 0.01], [0.0112, 0.1], [0.014, 0.106], [0.014, 0.118], [0, 0.121]], BRIGHT, 20);
    tube(k, 'chrome', [[0, 0.982, 0.06], [0, 0.99, 0.0], [0, 0.99, -0.062]], (t) => [0.0105 + 0.002 * t, 0.013], BRIGHT, 16);
    collar(k, 0, 0.99, -0.072, 0.0125, 0.042, BRIGHT, 'chrome');
    cable(k, 'chrome', [[-0.305, 1.0, -0.018], [-0.25, 1.0, -0.036], [-0.18, 0.999, -0.058], [-0.09, 0.993, -0.07], [0, 0.99, -0.072], [0.09, 0.993, -0.07], [0.18, 0.999, -0.058], [0.25, 1.0, -0.036], [0.305, 1.0, -0.018]], 0.011, BRIGHT, 14);
    for (const s of BOTH) {
      grip(k, s * 0.26, 1.0, -0.0335, 0.105, 0.0165, 0x6d4426, 'cork', 0.32);
      turned(k, 'chrome', [s * 0.31, 1.0, -0.017], [s, 0, 0.32], [[0, 0], [0.0165, 0], [0.0165, 0.004], [0.012, 0.008], [0, 0.008]], BRIGHT, 18);
      lever(k, s, 0.17, 0.998, -0.061, 0.014, BRIGHT, s > 0 ? [[0.1, 1.0, -0.125], [0.03, 0.96, -0.12], [0.012, 0.85, -0.075], [0.006, 0.66, -0.075]] : [[-0.1, 1.0, -0.13], [-0.03, 0.965, -0.1], [-0.012, 0.9, 0.01], [0.01, 0.868, 0.055]]);
    }
    // A bell, in good order. Nobody has heard it.
    collar(k, -0.115, 0.995, -0.067, 0.0118, 0.013);
    turned(k, 'chrome', [-0.115, 1.014, -0.067], [0, 1, 0.12], [[0.0285, 0], [0.0285, 0.003], [0.026, 0.013], [0.018, 0.021], [0.006, 0.0245], [0.005, 0.028], [0, 0.029]], 0xe4e6e8, 28);
    tube(k, 'blackened', [[-0.142, 1.013, -0.062], [-0.153, 1.012, -0.045]], (): readonly [number, number] => [0.003, 0.005], BLACK, 8);
    // Front brake.
    for (const s of BOTH) {
      tube(k, 'alloy', [[0, 0.648, -0.07], [s * 0.032, 0.64, -0.07], [s * 0.043, 0.61, -0.068], [s * 0.029, 0.588, -0.072]], (t) => [0.006 - 0.0015 * t, 0.009 - 0.002 * t], ALLOY, 10);
      k.box('rubber', s * 0.022, 0.654 - 0.0835, -0.088, 0.012, 0.013, 0.048, 0x1b1b1c, 0.003);
    }
    turned(k, 'alloy', [0, 0.648, -0.082], [0, 0, 1], [[0, 0], [0.0095, 0], [0.0095, 0.05], [0, 0.05]], ALLOY, 14);
    // Mudguard and its stays; a lamp on its bracket under the basket.
    mudguard(k, P, WHEEL, -0.1, WHEEL + 0.026, 0.03, 0.05, 2.38, TEAL);
    for (const s of BOTH) {
      cable(k, 'chrome', [[s * 0.053, 0.35, -0.095], [s * 0.045, 0.37, 0.1], [s * 0.031, 0.385, 0.252]], 0.0021, BRIGHT);
      cable(k, 'chrome', [[s * 0.053, 0.35, -0.105], [s * 0.045, 0.49, -0.26], [s * 0.031, 0.578, -0.348]], 0.0021, BRIGHT);
    }
    tube(k, 'chrome', [[0, 0.62, -0.05], [0, 0.63, -0.1], [0, 0.668, -0.118]], (): readonly [number, number] => [0.011, 0.0025], BRIGHT, 10);
    headlight(k, 0, 0.695, -0.155, 0.033, 0.062, 0xd0d3d6);
    // The basket, woven: stakes, weavers over and under, a plaited rim, two leather straps.
    const [cz, yb, yt] = [-0.262, 0.752, 0.955];
    const wall = (a: number, t: number): readonly [number, number] => {
      const [hx, hz] = [0.135 + 0.037 * t, 0.092 + 0.028 * t];
      const [c, d] = [Math.cos(a), Math.sin(a)];
      return [hx * Math.sign(c) * Math.abs(c) ** 0.42, cz + hz * Math.sign(d) * Math.abs(d) ** 0.42];
    };
    const n = 40;
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.5) / n) * Math.PI * 2;
      const [p, q] = [wall(a, 0), wall(a, 1)];
      k.rod('cane', [p[0], yb, p[1]], [q[0], yt, q[1]], 0.0021, 0x9b7038, 4, true);
    }
    for (let r = 0; r < 17; r++) {
      const t = (r + 0.5) / 17;
      const pts = Array.from({ length: n * 2 }, (_, i) => {
        const a = (i / (n * 2)) * Math.PI * 2;
        const [x, z] = wall(a, t);
        const e = 1 + 0.021 * (i % 2 ? (((i - 1) / 2 + r) % 2 ? 1 : -1) : 0);
        return new THREE.Vector3(x * e, yb + (yt - yb) * t, cz + (z - cz) * e);
      });
      k.add('cane', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), n * 2, 0.0051, 4, true), [0xc89a58, 0xb98a4a, 0xd0a664][r % 3]!);
    }
    for (const [y, t, e] of [[yt + 0.004, 1, 0.0055], [yb, 0, 0.0045]] as const) for (const phase of [0, Math.PI]) {
      const pts = Array.from({ length: 96 }, (_, i) => {
        const [x, z] = wall((i / 96) * Math.PI * 2, t);
        const b = i * 0.98 + phase;
        return new THREE.Vector3(x * (1 + 0.026 * Math.cos(b)), y + Math.sin(b) * 0.0048, cz + (z - cz) * (1 + 0.036 * Math.cos(b)));
      });
      k.add('cane', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 150, e, 5, true), phase ? 0xa87b40 : 0xc4965a);
    }
    for (let i = 0; i < 9; i++) k.box('cane', 0, yb, cz - 0.08 + i * 0.02, 0.25, 0.005, 0.0165, i % 2 ? 0xb98a4a : 0xa87b40);
    for (const x of [-0.055, 0.055]) {
      cable(k, 'leather', [[x, 0.9, -0.142], [x, 0.985, -0.135], [x, 1.006, -0.085], [x, 0.98, -0.062], [x, 0.9, -0.128]], 0.0052, 0x4a2a17, 6);
      k.box('brassy', x, 0.93, -0.1335, 0.02, 0.018, 0.004, GILT, 0.001);
    }
    k.rod('chrome', [0, 0.735, -0.115], [0, yb, -0.2], 0.005, BRIGHT, 8);
  },
  wheel: (k) => {
    tyre(k, WHEEL, 0.018, 0x1c1c1e, 0x9c7a50, 'road');
    turned(k, 'alloy', [0, 0, 0], [1, 0, 0], [[0.3, -0.0105], [0.311, -0.0125], [0.311, -0.0105], [0.302, -0.009], [0.302, 0.009], [0.311, 0.0105], [0.311, 0.0125], [0.3, 0.0105], [0.294, 0.007], [0.292, 0], [0.294, -0.007], [0.3, -0.0105]], 0xcfd2d6, 72);
    spokes(k, 36, 0.021, 0.029, 0.2935, 0.001, 0xd8dbde, 0.62);
    turned(k, 'alloy', [-0.046, 0, 0], [1, 0, 0], [[0, 0], [0.009, 0], [0.011, 0.006], [0.012, 0.014], [0.0245, 0.015], [0.0245, 0.0185], [0.013, 0.021], [0.0115, 0.046], [0.013, 0.071], [0.0245, 0.0735], [0.0245, 0.077], [0.012, 0.078], [0.011, 0.086], [0.009, 0.092], [0, 0.092]], BRIGHT, 24);
    k.rod('brassy', [0, 0.294, 0], [0, 0.268, 0], 0.0028, GILT, 8);
    for (const s of BOTH) for (const a of [0.8, 0.8 + Math.PI]) k.add('amber', new THREE.BoxGeometry(0.004, 0.022, 0.075).translate(s * 0.005, 0.2, 0).rotateX(a), 0xff9a30);
  },
  crank: (k) => {
    arms(k, 0.16, 0.12, ALLOY);
    sprocket(k, 'alloy', 0.052, 0, 0, 44, 0.089, 0.0035, BRIGHT, 5, 0.32);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 5; bolt(k, 0.054, Math.sin(a) * 0.036, Math.cos(a) * 0.036, 0.0045); }
    for (const s of BOTH) pedal(k, s, 0.16, 0.12);
  },
};

// ---------------------------------------------------------------- the e-bike (D-029): thick frame, battery in it, motor in the hub
const EB = 0xd5432f;
const ebike: RideShape = {
  crankAt: BB,
  frame: (k) => {
    turned(k, P, [0, 0.605, -0.4555], [0, 0.25, 0.0635], [[0.014, 0], [0.03, 0], [0.031, 0.02], [0.027, 0.06], [0.027, 0.2], [0.031, 0.235], [0.03, 0.262], [0.014, 0.262]], EB, 32);
    const down: V3[] = [[0, 0.668, -0.425], [0, 0.6, -0.335], [0, 0.44, -0.125], [0, 0.345, 0.005]];
    tube(k, P, down, (t) => [0.03 + 0.008 * Math.sin(Math.PI * Math.min(1, t * 1.15)), 0.034 + 0.012 * Math.sin(Math.PI * t)], EB, 32, 36);
    // The battery let into it: its lid, seam, lock, charge port and lights.
    tube(k, 'blackened', [[0, 0.608, -0.305], [0, 0.5, -0.163], [0, 0.402, -0.032]], (t) => [0.0275 - 0.01 * Math.abs(2 * t - 1) ** 6, 0.024], 0x202226, 24, 28);
    for (const s of BOTH) cable(k, 'rubber', [[s * 0.031, 0.6, -0.312], [s * 0.034, 0.49, -0.168], [s * 0.031, 0.395, -0.043]], 0.0014, 0x0a0a0b, 5);
    turned(k, 'chrome', [-0.036, 0.43, -0.105], [-1, 0, 0], [[0, 0], [0.0125, 0], [0.0115, 0.004], [0, 0.0045]], BRIGHT, 18);
    turned(k, 'rubber', [0.034, 0.395, -0.058], [1, 0, 0], [[0, 0], [0.014, 0], [0.0125, 0.0045], [0, 0.005]], 0x111214, 18);
    for (let i = 0; i < 4; i++) k.box(i < 3 ? 'beaconLime' : 'blackened', 0.0365, 0.556 - i * 0.0125, -0.262 + i * 0.0165, 0.003, 0.008, 0.012, i < 3 ? 0xffffff : 0x24262a, 0.001);
    // Top tube, dropped; seat tube; the bridge that braces them.
    tube(k, P, [[0, 0.81, -0.402], [0, 0.785, -0.25], [0, 0.735, -0.02], [0, 0.702, 0.155]], (t) => [0.026 - 0.006 * t, 0.018 - 0.002 * t], EB, 26, 30);
    tube(k, P, [BB, [0, 0.83, 0.2]], (t) => [0.0185, 0.0215 - 0.003 * t], EB, 24);
    turned(k, P, [-0.04, BB[1], BB[2]], [1, 0, 0], [[0.012, 0], [0.028, 0], [0.03, 0.006], [0.03, 0.074], [0.028, 0.08], [0.012, 0.08]], EB, 32);
    for (const s of BOTH) {
      tube(k, P, [[s * 0.026, 0.318, 0.06], [s * 0.056, 0.318, 0.19], [s * 0.074, 0.328, 0.36], [s * 0.076, 0.338, 0.495]], (t) => [0.0105 - 0.003 * t, 0.018 - 0.007 * t], EB, 18, 26);
      tube(k, P, [[s * 0.016, 0.69, 0.168], [s * 0.05, 0.59, 0.27], [s * 0.073, 0.455, 0.41], [s * 0.076, 0.36, 0.51]], (t) => [0.009 - 0.002 * t, 0.013 - 0.004 * t], EB, 18, 26);
      plate(k, 'blackened', s * 0.076, [[0.48, 0.322], [0.515, 0.312], [0.55, 0.32], [0.56, 0.345], [0.535, 0.374], [0.5, 0.376], [0.482, 0.352]], 0.007, 0x3a3c40, [round(0.52, WHEEL, 0.006, 10)], 0.001);
      turned(k, 'blackened', [s * 0.08, WHEEL, 0.52], [s, 0, 0], [[0, 0], [0.013, 0], [0.013, 0.008], [0.009, 0.011], [0, 0.011]], 0x55585e, 6);
    }
    tube(k, P, [[-0.046, 0.604, 0.258], [0, 0.61, 0.254], [0.046, 0.604, 0.258]], (): readonly [number, number] => [0.008, 0.008], EB, 12);
    // Seat post, clamp, a plain black saddle.
    turned(k, 'blackened', [0, 0.825, 0.199], [0, 0.128, 0.036], [[0, 0], [0.0155, 0], [0.0155, 0.115], [0, 0.115]], 0x232427, 20);
    turned(k, 'alloy', [0, 0.82, 0.1975], [0, 0.128, 0.036], [[0.019, 0], [0.025, 0.002], [0.025, 0.018], [0.019, 0.02]], 0x8d9096, 24);
    for (let i = 0; i < 6; i++) k.box('alloy', 0.0135, 0.85 + i * 0.01, 0.196 + i * 0.0028, 0.005, 0.0012, 0.004, 0xd6d9dc);
    saddle(k, 0.955, 0x1d1e20, false, 0x8a2a20);
    // Chain, guard, sprocket.
    sprocket(k, 'alloy', 0.057, WHEEL, 0.52, 18, 0.0365, 0.003, 0x9a9da2, 4, 0.5);
    chain(k, 'blackened', 0.057, chainLoop([BB[1], BB[2], 0.0845], [WHEEL, 0.52, 0.0375], 0.0127), 0x7c7a74);
    // The rear brake's caliper on its disc; its hose.
    k.move(-0.066, 0.42, 0.437, () => {
      k.box('blackened', 0, -0.024, 0, 0.034, 0.048, 0.036, 0x2a2c30, 0.006);
      k.box('blackened', -0.004, 0.016, 0.004, 0.024, 0.014, 0.026, 0x34363b, 0.004);
      for (const y of [-0.014, 0.014]) bolt(k, -0.017, y, 0, 0.0055, -1);
    }, 0, -0.75);
    cable(k, 'rubber', [[-0.066, 0.44, 0.425], [-0.06, 0.5, 0.35], [-0.03, 0.64, 0.23], [-0.024, 0.715, 0.12], [-0.03, 0.75, -0.1], [-0.03, 0.8, -0.35]], 0.0029, 0x101113);
    cable(k, 'rubber', [[0.07, 0.352, 0.5], [0.06, 0.33, 0.35], [0.034, 0.322, 0.12], [0.028, 0.35, 0.02]], 0.0036, 0x101113);
    // Mudguard, rack, lamps, stand.
    mudguard(k, 'blackened', WHEEL, 0.52, WHEEL + 0.028, 0.037, -0.25, 2.3, 0x1c1d20, 0.25);
    for (const s of BOTH) cable(k, 'blackened', [[s * 0.077, 0.355, 0.525], [s * 0.06, 0.45, 0.69], [s * 0.038, 0.52, 0.836]], 0.0032, 0x2a2c30);
    rack(k, 0.752, 0.26, 0.715, [0, WHEEL, 0.52], 0x2c2e32, 'blackened');
    for (const s of BOTH) k.rod('blackened', [s * 0.062, 0.752, 0.265], [s * 0.016, 0.72, 0.182], 0.0046, 0x2c2e32, 8);
    tail(k, 0.727, 0.732, 0.09, 0.028);
    k.box('amber', 0, 0.45, 0.876, 0.05, 0.03, 0.008, RED, 0.004);
    tube(k, 'blackened', [[-0.045, 0.312, 0.21], [-0.088, 0.302, 0.25], [-0.094, 0.29, 0.44]], (t) => [0.0095 - 0.002 * t, 0.0095 - 0.002 * t], 0x2c2e32, 12);
    k.add('rubber', new THREE.SphereGeometry(0.0115, 10, 8).scale(1, 0.8, 1.5).translate(-0.094, 0.289, 0.449), BLACK);
  },
  fork: (k) => {
    // Suspension: crown, bright stanchions with wipers, cast lowers and their arch.
    turned(k, 'blackened', [0, 0.584, -0.041], [0, 0.25, 0.0635], [[0.012, 0], [0.031, 0], [0.031, 0.013], [0.012, 0.016]], 0x2a2c30, 28);
    hull(k, 'blackened', [[-0.078, 0.06, 0.556, 0.588, 3.2], [-0.05, 0.078, 0.548, 0.592, 3.2], [-0.024, 0.055, 0.56, 0.588, 3.2]], 0x222428, 32, 14, 0.008);
    for (const s of BOTH) {
      turned(k, 'blackened', [s * 0.062, 0.6, -0.046], [0, -0.26, -0.054], [[0, -0.006], [0.013, -0.004], [0.0195, 0.002], [0.0195, 0.046], [0.0165, 0.05]], 0x222428, 24);
      turned(k, 'chrome', [s * 0.062, 0.6, -0.046], [0, -0.26, -0.054], [[0.0148, 0.04], [0.0148, 0.12]], 0xe0e2e5, 24);
      turned(k, 'rubber', [s * 0.062, 0.494, -0.068], [0, -0.26, -0.054], [[0.015, 0], [0.021, 0.001], [0.0225, 0.007], [0.0215, 0.011]], 0x111214, 24);
      turned(k, 'blackened', [s * 0.062, 0.484, -0.07], [0, -0.26, -0.054], [[0.016, 0], [0.0218, 0.001], [0.0218, 0.02], [0.02, 0.03], [0.018, 0.11], [0.0145, 0.142], [0.0125, 0.166], [0, 0.168]], 0x2b2d32, 26);
      k.box('blackened', s * 0.06, WHEEL - 0.02, -0.1, 0.012, 0.04, 0.036, 0x2b2d32, 0.004);
      turned(k, 'alloy', [s * 0.065, WHEEL, -0.1], [s, 0, 0], [[0, 0], [0.012, 0], [0.012, 0.006], [0.007, 0.009], [0, 0.009]], ALLOY, 14);
    }
    tube(k, 'blackened', [[-0.062, 0.462, -0.082], [-0.05, 0.545, -0.105], [0, 0.735 - 0.02, -0.105], [0.05, 0.545, -0.105], [0.062, 0.462, -0.082]].map(([x, y, z]) => [x!, Math.min(y!, 0.716), z!] as V3).filter((_, i) => i !== 2).flatMap((p, i) => (i === 1 ? [p, [-0.03, 0.5445 + 0.17 * 0, -0.112] as V3] : i === 2 ? [[0.03, 0.5445, -0.112] as V3, p] : [p])), (): readonly [number, number] => [0.0085, 0.011], 0x2b2d32, 12);
    turned(k, 'alloy', [0.062, 0.608, -0.044], [0, 1, 0.2], [[0, 0], [0.012, 0], [0.012, 0.006], [0, 0.008]], 0x3f78c8, 16);
    // Spacers, stem, wide bar bent back to the hands.
    turned(k, 'blackened', [0, 0.862, 0.03], [0, 0.25, 0.0635], [[0.012, 0], [0.027, 0], [0.024, 0.012], [0.019, 0.014], [0.019, 0.03], [0.018, 0.031], [0.018, 0.045], [0.019, 0.046], [0.019, 0.085], [0.016, 0.09], [0, 0.091]], 0x26282c, 26);
    tube(k, 'blackened', [[0, 0.93, 0.047], [0, 0.965, 0.0], [0, 0.99, -0.055]], (t) => [0.016 + 0.002 * t, 0.0165 - 0.001 * t], 0x26282c, 18);
    collar(k, 0, 0.992, -0.067, 0.0155, 0.046, 0x26282c);
    for (const x of [-0.016, 0.016]) for (const y of [-0.012, 0.012]) k.add('alloy', new THREE.CylinderGeometry(0.0035, 0.0035, 0.004, 8).rotateX(Math.PI / 2).translate(x, 0.992 + y, -0.087), ALLOY);
    cable(k, 'blackened', [[-0.31, 1.0, -0.022], [-0.25, 1.0, -0.038], [-0.16, 1.0, -0.058], [-0.07, 0.993, -0.067], [0, 0.992, -0.067], [0.07, 0.993, -0.067], [0.16, 1.0, -0.058], [0.25, 1.0, -0.038], [0.31, 1.0, -0.022]], 0.0125, 0x232428, 14);
    for (const s of BOTH) {
      grip(k, s * 0.26, 1.0, -0.0355, 0.115, 0.0175, 0x1b1c1e, 'rubber', 0.28);
      collar(k, s * 0.199, 1.0, -0.052, 0.014, 0.008, ALLOY, 'alloy');
      lever(k, s, 0.165, 0.999, -0.058, 0.012, 0x303236, s > 0 ? [[0.1, 1.0, -0.14], [0.05, 0.93, -0.15], [0.055, 0.7, -0.115], [-0.05, 0.5, -0.11]] : [[-0.1, 1.0, -0.14], [-0.045, 0.95, -0.12], [-0.034, 0.87, -0.01], [-0.03, 0.805, 0.06]]);
      turned(k, 'blackened', [s * 0.148, 0.992, -0.088], [-s, 0.1, 0], [[0, 0], [0.0095, 0], [0.0095, 0.04], [0, 0.041]], 0x1e2023, 14);
    }
    // The display: speed, charge, and an assist level nobody changes; its thumb switch.
    k.move(0, 1.013, -0.078, () => {
      k.box('blackened', 0, -0.004, 0, 0.086, 0.014, 0.058, 0x141517, 0.005);
      k.add('rideScreen', new THREE.PlaneGeometry(0.072, 0.044).rotateX(-Math.PI / 2).translate(0, 0.0106, 0));
    }, 0, 0.42);
    k.box('blackened', -0.128, 1.004, -0.045, 0.026, 0.02, 0.026, 0x1a1b1d, 0.005);
    for (const [z, c] of [[-0.052, 0x8a8d92], [-0.042, 0x8a8d92]] as const) k.box('rubber', -0.128, 1.024, z, 0.014, 0.003, 0.007, c, 0.001);
    // A bar lamp built into the stem's face, as bright as a small car.
    k.box('blackened', 0, 0.93, -0.092, 0.062, 0.032, 0.048, 0x191a1d, 0.007);
    k.box('headlamp', 0, 0.934, -0.118, 0.05, 0.022, 0.006, 0xffffff, 0.003);
    k.rod('blackened', [0, 0.955, -0.08], [0, 0.985, -0.072], 0.007, 0x191a1d, 8);
    // Its caliper on the left leg.
    k.move(-0.068, 0.405, -0.035, () => {
      k.box('blackened', 0.004, -0.026, 0, 0.032, 0.052, 0.034, 0x2a2c30, 0.006);
      for (const y of [-0.015, 0.015]) bolt(k, -0.012, y, 0, 0.0055, -1);
    }, 0, 0.45);
    mudguard(k, 'blackened', WHEEL, -0.1, WHEEL + 0.028, 0.037, 0.35, 2.2, 0x1c1d20, 0.25);
    for (const s of BOTH) cable(k, 'blackened', [[s * 0.064, 0.36, -0.09], [s * 0.055, 0.42, 0.08], [s * 0.038, 0.47, 0.232]], 0.003, 0x2a2c30);
  },
  wheel: (k) => {
    tyre(k, WHEEL, 0.026, 0x1b1b1d, 0x222225, 'block');
    turned(k, 'reflecting', [0, 0, 0], [1, 0, 0], [[0.3105, -0.0248], [0.3072, -0.0243]], 0xb8bcc2, 64);
    turned(k, 'reflecting', [0, 0, 0], [1, 0, 0], [[0.3072, 0.0243], [0.3105, 0.0248]], 0xb8bcc2, 64);
    turned(k, 'blackened', [0, 0, 0], [1, 0, 0], [[0.286, -0.013], [0.3, -0.0165], [0.3, -0.013], [0.292, -0.012], [0.292, 0.012], [0.3, 0.013], [0.3, 0.0165], [0.286, 0.013], [0.276, 0.006], [0.276, -0.006], [0.286, -0.013]], 0x2a2c30, 72);
    spokes(k, 32, 0.05, 0.026, 0.277, 0.00125, 0x2c2e32, 0.3);
    // The motor's shell (both hubs are cased alike, so each wheel fits either end), with a brake disc on the left.
    turned(k, 'blackened', [-0.044, 0, 0], [1, 0, 0], [[0, 0], [0.014, 0], [0.018, 0.006], [0.05, 0.0125], [0.0545, 0.016], [0.056, 0.02], [0.056, 0.066], [0.0545, 0.07], [0.05, 0.0745], [0.018, 0.082], [0.014, 0.088], [0, 0.088]], 0x34363b, 40);
    for (let i = 0; i < 8; i++) for (const s of BOTH) { const a = (i / 8) * Math.PI * 2; bolt(k, s * 0.0305, Math.sin(a) * 0.043, Math.cos(a) * 0.043, 0.0032, s); }
    rotor(k, -0.05, 0, 0, 0.088, 0.066, 24, 0xc4c7cc);
    k.rod('alloy', [0, 0.28, 0], [0, 0.252, 0], 0.0032, ALLOY, 8);
  },
  crank: (k) => {
    arms(k, 0.16, 0.12, 0x2c2e32);
    sprocket(k, 'alloy', 0.057, 0, 0, 42, 0.083, 0.0035, 0x9a9da2, 5, 0.34);
    turned(k, 'blackened', [0.0625, 0, 0], [1, 0, 0], [[0.079, 0], [0.095, 0], [0.095, 0.003], [0.079, 0.003]], 0x1c1d20, 44);
    for (const s of BOTH) pedal(k, s, 0.16, 0.12);
  },
};

// ---------------------------------------------------------------- the e-scooter: a rental, docked nowhere
const SC = { dark: 0x26282c, lime: 0x9be03a, grey: 0x55585e };
const SR = 0.13;
const scooter: RideShape = {
  frame: (k) => {
    // Deck: a cast tray, its grip mat with a bevelled edge and drainage, rubber bumpers, the battery's belly plate.
    hull(k, P, [[-0.35, 0.062, 0.1, 0.156, 4], [-0.3, 0.087, 0.09, 0.161, 5], [-0.2, 0.094, 0.086, 0.162, 6], [0.2, 0.094, 0.086, 0.162, 6], [0.3, 0.084, 0.09, 0.161, 5], [0.34, 0.066, 0.1, 0.158, 4]], SC.dark, 48, 40, 0.012);
    k.box('gripTape', 0, 0.161, -0.01, 0.164, 0.0055, 0.575, 0xffffff, 0.002);
    for (let i = 0; i < 17; i++) for (const x of [-0.055, -0.0185, 0.0185, 0.055]) k.box('gripTape', x + (i % 2 ? 0.009 : -0.009), 0.166, -0.265 + i * 0.032, 0.024, 0.002, 0.012, 0xffffff);
    for (const s of BOTH) {
      k.box('rubber', s * 0.0935, 0.139, -0.01, 0.01, 0.018, 0.52, 0x141517, 0.004);
      k.box('beaconLime', s * 0.0965, 0.109, 0.0, 0.004, 0.009, 0.5, 0xffffff, 0.001);
      k.add('scootBrand', new THREE.PlaneGeometry(0.3, 0.024).rotateY((s * Math.PI) / 2).translate(s * 0.0948, 0.126, 0.02));
    }
    k.box('blackened', 0, 0.076, -0.01, 0.14, 0.012, 0.5, 0x1b1c1f, 0.004);
    for (const x of [-0.06, 0.06]) for (let i = 0; i < 5; i++) k.add('alloy', new THREE.CylinderGeometry(0.005, 0.005, 0.003, 8).translate(x, 0.0745, -0.24 + i * 0.115), ALLOY);
    // Neck: two cheeks rising to the folding joint, its pin and hook.
    tube(k, P, [[0, 0.128, -0.31], [0, 0.146, -0.37], [0, 0.215, -0.415], [0, 0.272, -0.43]], (t) => [0.046 - 0.014 * t, 0.026 - 0.001 * t], SC.dark, 26, 30);
    for (const s of BOTH) {
      plate(k, 'blackened', s * 0.042, [[-0.452, 0.222], [-0.408, 0.212], [-0.392, 0.242], [-0.405, 0.3], [-0.436, 0.306], [-0.458, 0.27]], 0.007, 0x1e2023, [round(-0.422, 0.26, 0.006, 10)], 0.0015);
      bolt(k, s * 0.045, 0.26, -0.422, 0.0095, s);
    }
    turned(k, P, [0, 0.246, -0.4485], [0, 1, 0.145], [[0.02, 0], [0.033, 0], [0.035, 0.008], [0.035, 0.05], [0.033, 0.058], [0.02, 0.058]], SC.dark, 30);
    tube(k, 'alloy', [[0.052, 0.262, -0.414], [0.055, 0.29, -0.385], [0.05, 0.312, -0.374]], (): readonly [number, number] => [0.004, 0.008], RED, 10);
    // Back end: arms, fender (which is also a brake, in theory), lamp, reflectors, the charging flap.
    for (const s of BOTH) {
      tube(k, P, [[s * 0.056, 0.13, 0.31], [s * 0.058, 0.131, 0.38], [s * 0.056, SR, 0.45]], (t) => [0.0085, 0.021 - 0.006 * t], SC.dark, 16);
      turned(k, 'blackened', [s * 0.06, SR, 0.45], [s, 0, 0], [[0, 0], [0.017, 0], [0.017, 0.005], [0.01, 0.009], [0, 0.009]], 0x34363b, 18);
      turned(k, 'amber', [s * 0.0645, 0.131, 0.36], [s, 0, 0], [[0, 0], [0.0115, 0], [0.0095, 0.003], [0, 0.0035]], 0xff9a30, 18);
    }
    mudguard(k, P, SR, 0.45, SR + 0.026, 0.041, -0.18, 2.25, SC.dark, 0.22);
    k.box('blackened', 0, 0.255, 0.385, 0.05, 0.006, 0.055, 0x17181a, 0.002);
    tail(k, 0.207, 0.601, 0.058, 0.026);
    turned(k, 'rubber', [0.094, 0.115, 0.285], [1, 0, 0], [[0, 0], [0.012, 0], [0.0105, 0.0035], [0, 0.004]], 0x101113, 18);
    k.move(-0.062, 0.18, 0.402, () => {
      k.box('blackened', 0, -0.018, 0, 0.026, 0.036, 0.03, 0x2a2c30, 0.005);
      for (const y of [-0.009, 0.009]) bolt(k, -0.013, y, 0, 0.0045, -1);
    }, 0, -0.6);
    cable(k, 'rubber', [[-0.062, 0.2, 0.39], [-0.065, 0.185, 0.33], [-0.05, 0.135, 0.29]], 0.0028, 0x101113);
    tube(k, 'alloy', [[-0.075, 0.09, 0.1], [-0.1, 0.082, 0.13], [-0.106, 0.078, 0.28]], (t) => [0.0085 - 0.002 * t, 0.0085 - 0.002 * t], SC.grey, 12);
  },
  fork: (k) => {
    // Stem: an oval column with a cable channel and a lit strip; the latch near its foot.
    tube(k, P, [[0, 0.232, -0.034], [0, 0.62, 0.021], [0, 1.045, 0.082]], (t) => [0.0215 - 0.002 * t, 0.0275 - 0.003 * t], SC.dark, 28, 24);
    turned(k, 'blackened', [0, 0.302, -0.0235], [0, 1, 0.143], [[0.022, 0], [0.0315, 0.001], [0.0325, 0.01], [0.0325, 0.05], [0.0305, 0.058], [0.022, 0.06]], 0x1b1c1f, 28);
    tube(k, 'alloy', [[0.034, 0.32, -0.02], [0.04, 0.36, 0.002], [0.036, 0.41, 0.014]], (): readonly [number, number] => [0.0035, 0.01], ALLOY, 10);
    tube(k, 'beaconLime', [[0, 0.5, -0.0205], [0, 0.86, 0.0315]], (): readonly [number, number] => [0.0065, 0.004], 0xffffff, 12);
    // Fork: crown, two lower legs with a spring apiece.
    hull(k, 'blackened', [[-0.075, 0.05, 0.208, 0.236, 3], [-0.045, 0.06, 0.2, 0.243, 3], [-0.015, 0.045, 0.208, 0.24, 3]], 0x1e2023, 30, 14, 0.008);
    for (const s of BOTH) {
      turned(k, 'alloy', [s * 0.05, 0.212, -0.047], [0, -0.082, -0.023], [[0.0085, 0], [0.0085, 0.05]], 0xd6d9dc, 14);
      coil(k, 'chrome', [s * 0.05, 0.206, -0.049], [s * 0.05, 0.166, -0.06], 0.0135, 4, 0.0026, SC.lime);
      turned(k, 'blackened', [s * 0.05, 0.17, -0.0587], [0, -0.082, -0.023], [[0.01, 0], [0.0165, 0.001], [0.0165, 0.03], [0.0125, 0.055], [0, 0.056]], 0x2b2d32, 20);
      turned(k, 'blackened', [s * 0.056, SR, -0.07], [s, 0, 0], [[0, 0], [0.0165, 0], [0.0165, 0.006], [0.009, 0.01], [0, 0.01]], 0x34363b, 6);
    }
    mudguard(k, P, SR, -0.07, SR + 0.024, 0.041, 0.55, 2.35, SC.dark, 0.22);
    // Head: moulded round the bar, with the display let into it.
    hull(k, 'blackened', [[0.05, 0.03, 1.062, 1.098, 3], [0.085, 0.05, 1.05, 1.113, 3.2], [0.125, 0.036, 1.062, 1.104, 3]], 0x1b1c1f, 34, 16, 0.01);
    k.add('scootScreen', new THREE.PlaneGeometry(0.064, 0.04).rotateX(-Math.PI / 2 + 0.12).translate(0, 1.1155, 0.092));
    cable(k, P, [[-0.275, 1.1, 0.098], [-0.2, 1.1, 0.09], [0, 1.085, 0.086], [0.2, 1.1, 0.09], [0.275, 1.1, 0.098]], 0.0135, SC.dark, 14);
    for (const s of BOTH) {
      grip(k, s * 0.225, 1.1, 0.0925, 0.11, 0.0185, 0x17181a, 'rubber', 0.08);
      turned(k, 'beaconLime', [s * 0.28, 1.1, 0.0975], [s, 0, 0], [[0, 0], [0.0175, 0], [0.0165, 0.005], [0, 0.006]], 0xffffff, 18);
    }
    lever(k, -1, 0.128, 1.096, 0.088, 0.012, 0x303236, [[-0.08, 1.09, 0.03], [-0.04, 1.03, 0.035], [-0.024, 0.9, 0.056], [-0.024, 0.5, 0.002]]);
    // Throttle under the right thumb; a bell to the left of nobody's attention.
    k.box('blackened', 0.142, 1.084, 0.092, 0.026, 0.032, 0.034, 0x1b1c1f, 0.006);
    tube(k, 'beaconLime', [[0.152, 1.088, 0.108], [0.168, 1.082, 0.124]], (): readonly [number, number] => [0.0045, 0.009], 0xffffff, 10);
    turned(k, 'chrome', [-0.085, 1.108, 0.088], [0, 1, 0], [[0.0195, 0], [0.0195, 0.003], [0.017, 0.011], [0.008, 0.017], [0, 0.0185]], 0xe4e6e8, 24);
    k.box('blackened', 0, 0.94, 0.028, 0.046, 0.034, 0.03, 0x1b1c1f, 0.006);
    k.box('headlamp', 0, 0.945, 0.0125, 0.034, 0.022, 0.006, 0xffffff, 0.003);
    // Wires down the stem, through their guide; the hook for a bag.
    cable(k, 'rubber', [[0.12, 1.085, 0.07], [0.06, 1.05, 0.02], [0.028, 0.97, 0.045], [0.025, 0.6, 0.0], [0.028, 0.32, -0.04], [0.05, 0.2, -0.085]], 0.0032, 0x101113);
    for (const y of [0.46, 0.9]) k.box('blackened', 0, y, 0.0205 + (y - 0.62) * 0.143, 0.054, 0.01, 0.058, 0x1b1c1f, 0.004);
    tube(k, 'blackened', [[0, 0.82, 0.075], [0, 0.815, 0.1], [0, 0.835, 0.108]], (): readonly [number, number] => [0.006, 0.004], 0x1b1c1f, 8);
  },
  wheel: (k) => {
    tyre(k, SR, 0.024, 0x1a1a1c, 0x1f1f22, 'road');
    turned(k, 'alloy', [0, 0, 0], [1, 0, 0], [[0.087, -0.018], [0.0945, -0.0205], [0.0945, -0.016], [0.088, -0.014], [0.088, 0.014], [0.0945, 0.016], [0.0945, 0.0205], [0.087, 0.018], [0.082, 0.012], [0.082, -0.012], [0.087, -0.018]], 0x9a9da2, 48);
    // The motor: a finned drum with bolted covers, a lime line on each.
    turned(k, 'blackened', [-0.038, 0, 0], [1, 0, 0], [[0, 0], [0.016, 0], [0.021, 0.008], [0.056, 0.013], [0.062, 0.017], [0.062, 0.059], [0.056, 0.063], [0.021, 0.068], [0.016, 0.076], [0, 0.076]], 0x34363b, 36);
    for (const s of BOTH) {
      turned(k, 'beaconLime', [s * 0.0243, 0, 0], [s, 0, 0], [[0.05, 0], [0.05, 0.0012], [0.0535, 0.0012], [0.0535, 0]], 0xffffff, 36);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; bolt(k, s * 0.0275, Math.sin(a) * 0.035, Math.cos(a) * 0.035, 0.0038, s); }
    }
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      tube(k, 'alloy', [[0, Math.sin(a) * 0.058, Math.cos(a) * 0.058], [0, Math.sin(a) * 0.085, Math.cos(a) * 0.085]], (): readonly [number, number] => [0.012, 0.009], 0x9a9da2, 12);
    }
    rotor(k, -0.042, 0, 0, 0.064, 0.046, 18, 0xc4c7cc);
  },
};

// ---------------------------------------------------------------- the motorbike: a navy roadster, an air-cooled twin, gold wheels
const NAVY = 0x1f2d52;
const MR = 0.33;
const [MZ, FZ] = [0.72, -0.24];
/** A finned barrel's fin: a rounded plate with the corners off, about y. */
const fin = (k: Kit, y: number, w: number, d: number, thick: number, color: number): void => {
  const s = new THREE.Shape();
  const c = 0.022;
  const [a, b] = [w / 2, d / 2];
  s.moveTo(-a + c, -b).lineTo(a - c, -b).quadraticCurveTo(a, -b, a, -b + c).lineTo(a, b - c).quadraticCurveTo(a, b, a - c, b).lineTo(-a + c, b).quadraticCurveTo(-a, b, -a, b - c).lineTo(-a, -b + c).quadraticCurveTo(-a, -b, -a + c, -b);
  k.add('alloy', new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2).translate(0, y, 0), color);
};
const motorbike: RideShape = {
  frame: (k) => {
    // Tank: a teardrop, cut away for the knees, with a cream flash lined in gilt; its cap and tap.
    const tank = [[-0.45, 0.055, 0.75, 0.86, 2.3], [-0.38, 0.115, 0.7, 0.935, 2.4], [-0.26, 0.152, 0.67, 0.982, 2.5], [-0.12, 0.156, 0.665, 0.985, 2.6], [0.0, 0.128, 0.675, 0.955, 2.6], [0.1, 0.098, 0.69, 0.905, 2.6], [0.17, 0.078, 0.7, 0.862, 2.6]] as const;
    hull(k, P, tank, NAVY, 52, 48, 0.03);
    const skin = (z: number, y: number, s: number, off: number): V3 => {
      const q = (i: 1 | 2 | 3 | 4): number => { let j = 0; while (j < tank.length - 2 && z > tank[j + 1]![0]) j++; const t = Math.min(1, Math.max(0, (z - tank[j]![0]) / (tank[j + 1]![0] - tank[j]![0]))); const e = t * t * (3 - 2 * t); return tank[j]![i] + (tank[j + 1]![i] - tank[j]![i]) * (e * 0.5 + t * 0.5); };
      const mid = (q(2) + q(3)) / 2;
      const h = (q(3) - q(2)) / 2;
      const up = Math.min(0.999, Math.abs(y - mid) / h);
      return [s * (q(1) * (1 - up ** q(4)) ** (1 / q(4)) + off), y, z];
    };
    for (const s of BOTH) {
      // The flash and its lines follow the tank's side.
      const edge = (t: number, way: number): readonly [number, number] => { const z = -0.4 + 0.5 * t; const m = 0.865 - 0.052 * t; const h = 0.03 * Math.sin(Math.PI * Math.min(0.985, 0.12 + t * 0.95)) ** 0.7; return [z, m + way * h]; };
      const n = 26;
      const rows = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: 5 }, (_, j) => { const [z, y] = edge(i / n, j / 2 - 1); return skin(z, y, s, 0.0035); }));
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
        const q = [rows[i]![j]!, rows[i + 1]![j]!, rows[i + 1]![j + 1]!, rows[i]![j + 1]!];
        k.poly('creamy', s > 0 ? [...q].reverse() : q, 0xe9dfc6);
      }
      for (const w of BOTH) cable(k, 'brassy', Array.from({ length: 14 }, (_, i) => { const [z, y] = edge(i / 13, w); return skin(z, y, s, 0.0035); }), 0.0017, GILT, 5);
      // Knee pad, ribbed.
      for (let i = 0; i < 9; i++) cable(k, 'rubber', [0, 0.5, 1].map((t) => skin(-0.1 + 0.19 * t, 0.7 + i * 0.0125 - 0.012 * t, s, 0.004)), 0.0062, 0x141517, 6);
    }
    turned(k, 'chrome', [0, 0.976, -0.15], [0, 1, 0.03], [[0.046, 0], [0.049, 0.003], [0.047, 0.012], [0.038, 0.018], [0.012, 0.02], [0, 0.02]], BRIGHT, 36);
    k.box('blackened', 0, 0.992, -0.15, 0.03, 0.006, 0.008, 0x3a3c40, 0.001);
    // Seat: ribbed top, piped, a strap; the hump behind.
    hull(k, 'leather', [[0.15, 0.085, 0.742, 0.832, 2.8], [0.24, 0.12, 0.735, 0.842, 3], [0.36, 0.142, 0.735, 0.848, 3.2], [0.5, 0.14, 0.75, 0.866, 3.2], [0.66, 0.126, 0.775, 0.886, 3.1], [0.78, 0.105, 0.795, 0.893, 2.8]], 0x1c1a1a, 40, 36, 0.025);
    for (let i = 0; i < 13; i++) {
      const z = 0.25 + i * 0.038;
      const top = 0.843 + Math.max(0, z - 0.36) * 0.128;
      const w = 0.108 + 0.016 * Math.sin(((z - 0.25) / 0.45) * Math.PI);
      cable(k, 'leather', [[-w, top - 0.013, z], [-w * 0.72, top + 0.0015, z], [0, top + 0.0055, z], [w * 0.72, top + 0.0015, z], [w, top - 0.013, z]], 0.0088, 0x232020, 6);
    }
    for (const s of BOTH) cable(k, 'chrome', [[s * 0.088, 0.752, 0.15], [s * 0.124, 0.748, 0.25], [s * 0.144, 0.75, 0.38], [s * 0.141, 0.766, 0.52], [s * 0.127, 0.79, 0.67], [s * 0.104, 0.808, 0.79]], 0.0036, BRIGHT);
    hull(k, P, [[0.77, 0.1, 0.79, 0.885, 2.6], [0.84, 0.106, 0.8, 0.925, 2.6], [0.93, 0.092, 0.82, 0.93, 2.5], [1.0, 0.062, 0.845, 0.912, 2.4]], NAVY, 36, 24, 0.02);
    // Frame: spine, twin cradle, loops under the seat.
    const F = 'blackened';
    tube(k, F, [[0, 0.905, -0.455], [0, 0.86, -0.3], [0, 0.77, 0.0], [0, 0.735, 0.2]], (): readonly [number, number] => [0.019, 0.024], BLACK, 18);
    turned(k, F, [0, 0.79, -0.494], [0, 1, 0.33], [[0.02, 0], [0.034, 0], [0.034, 0.02], [0.029, 0.026], [0.029, 0.14], [0.034, 0.146], [0.034, 0.166], [0.02, 0.166]], BLACK, 28);
    for (const s of BOTH) {
      cable(k, F, [[s * 0.018, 0.82, -0.47], [s * 0.06, 0.66, -0.41], [s * 0.095, 0.4, -0.335], [s * 0.1, 0.24, -0.27], [s * 0.1, 0.205, -0.2], [s * 0.105, 0.2, 0.05], [s * 0.112, 0.22, 0.2], [s * 0.115, 0.34, 0.27], [s * 0.115, 0.6, 0.23], [s * 0.1, 0.745, 0.22]], 0.0145, BLACK, 14);
      cable(k, F, [[s * 0.03, 0.75, 0.12], [s * 0.1, 0.742, 0.24], [s * 0.115, 0.745, 0.42], [s * 0.105, 0.785, 0.7], [s * 0.07, 0.82, 0.93]], 0.0125, BLACK, 12);
      tube(k, F, [[s * 0.1, 0.355, 0.24], [s * 0.112, 0.345, 0.45], [s * 0.112, MR, 0.72]], (): readonly [number, number] => [0.012, 0.021], BLACK, 16);
      turned(k, 'chrome', [s * 0.118, MR, MZ], [s, 0, 0], [[0, 0], [0.019, 0], [0.019, 0.01], [0.012, 0.014], [0, 0.014]], BRIGHT, 6);
      k.box('alloy', s * 0.115, MR - 0.012, MZ + 0.05, 0.02, 0.024, 0.03, ALLOY, 0.003);
      // Shock absorber: coil, body, shroud, eyes.
      const [a, b]: [V3, V3] = [[s * 0.137, 0.372, 0.67], [s * 0.137, 0.742, 0.475]];
      const d: V3 = [0, 0.37, -0.195];
      turned(k, 'blackened', a, d, [[0, 0], [0.018, 0.01], [0.018, 0.14], [0.01, 0.145], [0.01, 0.3]], 0x232428, 20);
      turned(k, 'chrome', a, d, [[0.02, 0.305], [0.034, 0.306], [0.034, 0.388], [0.022, 0.402], [0, 0.402]], BRIGHT, 26);
      turned(k, 'chrome', a, d, [[0.018, 0.045], [0.034, 0.046], [0.034, 0.053], [0.018, 0.054]], BRIGHT, 24);
      const on = (t: number): V3 => [a[0], a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      coil(k, 'chrome', on(0.125), on(0.74), 0.029, 9, 0.0046, 0xd8dade);
      for (const e of [a, b]) turned(k, 'rubber', [e[0] - s * 0.014, e[1], e[2]], [s, 0, 0], [[0, 0], [0.017, 0], [0.017, 0.028], [0.008, 0.03], [0, 0.03]], 0x232427, 18);
    }
    // Engine: crankcase with turned covers and their screws; two finned barrels; head, rocker boxes, plugs and leads.
    hull(k, 'alloy', [[-0.3, 0.075, 0.27, 0.42, 3], [-0.24, 0.112, 0.235, 0.475, 3], [-0.1, 0.128, 0.222, 0.505, 3.4], [0.08, 0.125, 0.225, 0.5, 3.4], [0.2, 0.1, 0.25, 0.46, 3], [0.24, 0.075, 0.28, 0.42, 3]], 0x94979c, 44, 30, 0.02);
    for (const s of BOTH) {
      const [z, y, r] = s > 0 ? [0.1, 0.345, 0.095] : [-0.13, 0.355, 0.088];
      turned(k, 'polished', [s * 0.112, y, z], [s, 0, 0], [[r, 0], [r, 0.024], [r * 0.93, 0.038], [r * 0.6, 0.046], [r * 0.52, 0.043], [0, 0.045]], 0xd0d3d7, 48);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; bolt(k, s * 0.142, y + Math.sin(a) * r * 0.88, z + Math.cos(a) * r * 0.88, 0.005, s); }
      const [z2, r2] = s > 0 ? [-0.14, 0.07] : [0.09, 0.066];
      turned(k, 'polished', [s * 0.11, 0.35, z2], [s, 0, 0], [[r2, 0], [r2, 0.018], [r2 * 0.9, 0.03], [0, 0.034]], 0xc4c7cb, 40);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; bolt(k, s * 0.135, 0.35 + Math.sin(a) * r2 * 0.85, z2 + Math.cos(a) * r2 * 0.85, 0.0045, s); }
    }
    turned(k, 'polished', [0.153, 0.345, 0.1], [1, 0, 0], [[0, 0], [0.026, 0], [0.024, 0.004], [0, 0.005]], 0x2b2d32, 24);
    for (let i = 0; i < 7; i++) k.box('alloy', 0, 0.232, -0.27 + i * 0.045, 0.2, 0.012, 0.008, 0x85888d, 0.002);
    k.move(0, 0.49, -0.09, () => {
      for (const x of [-0.067, 0.067])
        k.move(x, 0, 0, () => {
          turned(k, 'alloy', [0, -0.01, 0], [0, 1, 0], [[0.054, 0], [0.054, 0.15]], 0x7e8186, 24);
          for (let i = 0; i < 9; i++) fin(k, i * 0.0155, 0.128, 0.152 + (i > 6 ? 0.006 : 0), 0.0048, 0xa4a7ac);
          k.move(0, 0.142, 0, () => {
            for (let i = 0; i < 3; i++) fin(k, i * 0.0145, 0.13, 0.162 - i * 0.008, 0.006, 0xb2b5b9);
            hull(k, 'polished', [[-0.06, 0.036, 0.036, 0.068, 3], [0, 0.05, 0.034, 0.081, 3], [0.06, 0.036, 0.036, 0.068, 3]], 0xd0d3d7, 28, 14, 0.012);
            for (const z of [-0.052, 0.052]) for (const q of BOTH) k.add('alloy', new THREE.CylinderGeometry(0.0055, 0.0055, 0.01, 6).translate(q * 0.042, 0.052, z), BRIGHT);
          });
          k.rod('creamy', [Math.sign(x) * 0.05, 0.158, 0.02], [Math.sign(x) * 0.082, 0.178, 0.03], 0.0065, 0xf0ede4, 10);
          turned(k, 'rubber', [Math.sign(x) * 0.08, 0.177, 0.029], [Math.sign(x) * 0.03, 0.02, 0.01], [[0, 0], [0.0095, 0], [0.0095, 0.024], [0, 0.026]], 0x151618, 12);
        });
      for (const s of BOTH) cable(k, 'rubber', [[s * 0.172, 0.19, 0.034], [s * 0.185, 0.23, 0.06], [s * 0.09, 0.265, 0.09], [s * 0.03, 0.255, 0.11]], 0.0038, 0x151618);
    }, 0, 0.16);
    // Carburettors, one a side, with their bowls, tops and air filters behind.
    for (const s of BOTH) {
      k.move(s * 0.067, 0.6, 0.065, () => {
        turned(k, 'alloy', [0, 0, -0.06], [0, 0, 1], [[0.019, 0], [0.021, 0.01], [0.021, 0.085], [0.028, 0.095], [0.028, 0.102]], 0xaeb1b6, 22);
        turned(k, 'alloy', [0, -0.052, -0.01], [0, 1, 0], [[0, 0], [0.017, 0], [0.023, 0.006], [0.023, 0.034], [0.019, 0.04], [0.019, 0.09], [0.023, 0.092], [0.021, 0.108], [0, 0.112]], 0xa0a3a8, 22);
        turned(k, 'brassy', [0, -0.062, -0.01], [0, 1, 0], [[0, 0], [0.007, 0], [0.007, 0.011]], GILT, 6);
        turned(k, 'rubber', [0, 0, 0.042], [0, 0, 1], [[0.029, 0], [0.034, 0.004], [0.046, 0.018], [0.048, 0.07], [0.044, 0.078], [0, 0.08]], 0x1b1c1f, 28);
        for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; k.rod('alloy', [Math.cos(a) * 0.048, Math.sin(a) * 0.048, 0.063], [Math.cos(a) * 0.049, Math.sin(a) * 0.049, 0.11], 0.0024, 0x6a6d72, 4); }
      });
      // Side panel with a raised edge and its badge: a crown, over a number that flatters it.
      k.move(s * 0.122, 0.625, 0.33, () => {
        hull(k, P, [[-0.09, 0.012, -0.06, 0.07, 3.5], [-0.04, 0.02, -0.085, 0.085, 3.5], [0.05, 0.02, -0.07, 0.09, 3.5], [0.1, 0.01, -0.02, 0.085, 3.5]], NAVY, 28, 16, 0.012);
        k.box('brassy', s * 0.02, -0.004, 0.0, 0.003, 0.008, 0.07, GILT, 0.001);
        for (const q of [-1, 0, 1]) k.add('brassy', new THREE.ConeGeometry(0.0065, 0.02, 4).scale(0.35, 1, 1).translate(s * 0.02, 0.016, q * 0.013), GILT);
      });
      // Exhaust: two bends round the front, along, into a long tapered silencer; clamps, a slotted guard.
      cable(k, 'chrome', [[s * 0.075, 0.6, -0.175], [s * 0.088, 0.592, -0.265], [s * 0.11, 0.52, -0.345], [s * 0.135, 0.38, -0.352], [s * 0.155, 0.265, -0.3], [s * 0.168, 0.232, -0.2], [s * 0.18, 0.235, 0.0], [s * 0.19, 0.258, 0.28]], 0.0205, BRIGHT, 18);
      turned(k, 'alloy', [s * 0.075, 0.6, -0.165], [s * 0.05, -0.02, -1], [[0.02, 0], [0.032, 0.002], [0.032, 0.014], [0.021, 0.016]], 0x9a9da2, 24);
      const S: V3 = [s * 0.19, 0.255, 0.26];
      const D: V3 = [s * 0.02, 0.105, 0.73];
      turned(k, 'chrome', S, D, [[0.02, 0], [0.026, 0.005], [0.028, 0.05], [0.043, 0.14], [0.047, 0.2], [0.047, 0.52], [0.041, 0.6], [0.03, 0.675], [0.024, 0.69], [0.02, 0.69], [0.02, 0.62]], 0xdcdfe2, 40);
      turned(k, 'blackened', S, D, [[0, 0.63], [0.0195, 0.63]], 0x08080a, 20);
      for (const t of [0.03, 0.42]) turned(k, 'alloy', [S[0] + D[0] * t * 1.35, S[1] + D[1] * t * 1.35, S[2] + D[2] * t * 1.35], D, [[0.024, 0], [t > 0.1 ? 0.0505 : 0.0305, 0.001], [t > 0.1 ? 0.0505 : 0.0305, 0.016], [0.024, 0.017]], 0x9a9da2, 30);
      tube(k, 'blackened', [[s * 0.2, 0.37, 0.7], [s * 0.15, 0.36, 0.64], [s * 0.115, 0.35, 0.55]], (): readonly [number, number] => [0.006, 0.012], BLACK, 10);
      // Footrest, ribbed rubber on a folding hinge; the pedal or the lever before it.
      k.rod('blackened', [s * 0.112, 0.385, 0.255], [s * 0.18, 0.388, 0.275], 0.011, 0x2a2c30, 10);
      turned(k, 'rubber', [s * 0.17, 0.388, 0.275], [s, 0, 0.05], [[0, 0], [0.0145, 0], ...Array.from({ length: 7 }, (_, i): [number, number][] => [[0.0165, 0.004 + i * 0.0125], [0.0165, 0.011 + i * 0.0125], [0.0135, 0.0125 + i * 0.0125]]).flat(), [0.0165, 0.096], [0, 0.097]], 0x17181a, 16);
      tube(k, 'chrome', [[s * 0.14, 0.33, 0.235], [s * 0.158, 0.335, 0.14], [s * 0.166, 0.35, 0.05]], (): readonly [number, number] => [0.0055, 0.0085], BRIGHT, 10);
      turned(k, 'rubber', [s * 0.152, 0.352, 0.045], [s, 0, 0], [[0, 0], [0.0095, 0], [0.0095, 0.045], [0, 0.046]], 0x17181a, 12);
    }
    // Final drive on the left: sprocket, chain, guard.
    sprocket(k, 'alloy', -0.088, MR, MZ, 43, 0.108, 0.005, 0xb0b3b8, 5, 0.42);
    chain(k, 'blackened', -0.088, chainLoop([0.35, 0.17, 0.042], [MR, MZ, 0.1095], 0.0159), 0x8a7a50, 0.0135, 0.0065);
    tube(k, 'blackened', [[-0.096, 0.405, 0.26], [-0.1, 0.43, 0.45], [-0.1, 0.462, 0.66], [-0.1, 0.448, 0.79]], (): readonly [number, number] => [0.017, 0.0035], BLACK, 12);
    // Behind: mudguard on its loop, lamp, winkers, plate.
    mudguard(k, 'chrome', MR, MZ, MR + 0.04, 0.066, 0.02, 1.85, BRIGHT, 0.3);
    for (const s of BOTH) cable(k, 'chrome', [[s * 0.12, 0.35, 0.735], [s * 0.115, 0.5, 0.88], [s * 0.068, 0.56, 0.992]], 0.0055, BRIGHT, 8);
    k.box('blackened', 0, 0.79, 0.985, 0.1, 0.05, 0.06, BLACK, 0.012);
    turned(k, 'chrome', [0, 0.838, 1.0], [0, 0.1, 1], [[0, 0], [0.045, 0.002], [0.05, 0.02], [0.05, 0.034], [0.046, 0.037]], BRIGHT, 32);
    turned(k, 'taillamp', [0, 0.841, 1.034], [0, 0.1, 1], [[0.0455, 0], [0.044, 0.01], [0.032, 0.017], [0, 0.02]], RED, 32);
    k.box('blackened', 0, 0.61, 1.038, 0.235, 0.135, 0.006, 0x151618, 0.004);
    k.add('plateBR', new THREE.PlaneGeometry(0.22, 0.12).rotateX(-0.08).translate(0, 0.678, 1.0435));
    for (const x of [-0.04, 0.04]) k.rod('blackened', [x, 0.735, 1.03], [x, 0.8, 0.99], 0.006, BLACK, 8);
    for (const s of BOTH) {
      k.rod('chrome', [s * 0.045, 0.812, 0.985], [s * 0.128, 0.808, 0.985], 0.0065, BRIGHT, 10);
      turned(k, 'chrome', [s * 0.148, 0.808, 0.955], [0, 0, 1], [[0, 0], [0.013, 0.004], [0.026, 0.022], [0.029, 0.04]], BRIGHT, 24);
      turned(k, 'amber', [s * 0.148, 0.808, 0.995], [0, 0, 1], [[0.0275, 0], [0.026, 0.01], [0.015, 0.019], [0, 0.021]], 0xff9a30, 24);
    }
    // Side stand, up; battery's strap, horn, loom.
    tube(k, 'blackened', [[-0.112, 0.205, 0.06], [-0.15, 0.196, 0.1], [-0.158, 0.185, 0.33]], (): readonly [number, number] => [0.0095, 0.0095], BLACK, 12);
    turned(k, 'blackened', [0.0, 0.7, -0.455], [0, 0, -1], [[0, 0], [0.032, 0], [0.032, 0.014], [0.026, 0.02], [0.016, 0.02], [0.013, 0.016], [0, 0.016]], BLACK, 26);
    cable(k, 'rubber', [[0.03, 0.84, -0.42], [0.045, 0.76, -0.33], [0.05, 0.73, -0.1], [0.05, 0.72, 0.15]], 0.0065, 0x121315);
  },
  fork: (k) => {
    // Raked fork: bright tubes, ribbed gaiters, polished lowers, mudguard lugs.
    const [T, L]: [V3, V3] = [[0, 0.985, 0.055], [0, -0.655, -0.295]];
    const way: V3 = [0, L[1], L[2]];
    for (const s of BOTH) {
      const top: V3 = [s * 0.095, T[1], T[2]];
      turned(k, 'chrome', top, way, [[0, -0.012], [0.014, -0.011], [0.02, -0.004], [0.02, 0.22]], BRIGHT, 24);
      const g: [number, number][] = [[0.021, 0.215], [0.033, 0.217], [0.033, 0.226]];
      for (let i = 0; i < 9; i++) g.push([0.026, 0.23 + i * 0.0155], [0.0345 - i * 0.0004, 0.2375 + i * 0.0155]);
      g.push([0.03, 0.372], [0.033, 0.374], [0.033, 0.384], [0.02, 0.386]);
      turned(k, 'rubber', top, way, g, 0x18191b, 26);
      turned(k, 'polished', top, way, [[0.02, 0.38], [0.0295, 0.382], [0.0295, 0.41], [0.0275, 0.416], [0.0275, 0.62], [0.03, 0.63], [0.03, 0.69], [0.024, 0.715], [0, 0.72]], 0xc8cbcf, 28);
      turned(k, 'chrome', [s * 0.118, MR, FZ], [s, 0, 0], [[0, 0], [0.0165, 0], [0.0165, 0.008], [0.01, 0.012], [0, 0.012]], BRIGHT, 6);
      // Caliper behind each leg, on its disc: two pistons, pins, hose to the yoke.
      k.move(s * 0.079, 0.442, -0.095, () => {
        k.box('blackened', 0, -0.045, 0, 0.052, 0.09, 0.052, 0x2a2c30, 0.012);
        for (const y of [-0.02, 0.02]) {
          turned(k, 'alloy', [s * 0.024, y, 0], [s, 0, 0], [[0.017, 0], [0.016, 0.006], [0, 0.008]], 0xb0b3b8, 18);
          bolt(k, s * 0.024, y * 1.9, 0.014, 0.0048, s);
        }
      }, 0, 0.4);
      cable(k, 'rubber', [[s * 0.082, 0.485, -0.07], [s * 0.1, 0.56, -0.05], [s * 0.105, 0.68, -0.045], [s * 0.05, 0.79, -0.06], [s * 0.016, 0.83, -0.07]], 0.0042, 0x101113);
    }
    // Yokes with their bolts; the damper knob.
    for (const [y, z, w] of [[0.945, 0.037, 0.03], [0.785, -0.035, 0.036]] as const) {
      k.move(0, y, z, () => {
        hull(k, 'polished', [[-0.034, 0.108, 0, w, 3.6], [0.0, 0.124, 0, w, 3.6], [0.03, 0.09, 0, w, 3.6], [0.06, 0.045, 0, w, 3.2]], 0xb4b7bc, 34, 14, 0.008);
        for (const s of BOTH) k.add('alloy', new THREE.CylinderGeometry(0.0065, 0.0065, 0.012, 6).rotateX(Math.PI / 2).translate(s * 0.095, w / 2, -0.045), BRIGHT);
      }, 0, -0.42);
    }
    turned(k, 'chrome', [0, 0.982, 0.062], [0, 1, 0.42], [[0, 0], [0.017, 0], [0.017, 0.012], [0.011, 0.018], [0, 0.019]], BRIGHT, 6);
    // Headlamp on its ears, with a peak.
    headlight(k, 0, 0.895, -0.185, 0.088, 0.115, NAVY, P);
    for (const s of BOTH) {
      tube(k, 'blackened', [[s * 0.097, 0.9, 0.012], [s * 0.103, 0.897, -0.05], [s * 0.095, 0.895, -0.12]], (t) => [0.004, 0.02 - 0.006 * t], BLACK, 12);
      bolt(k, s * 0.097, 0.895, -0.122, 0.009, s, BRIGHT);
      // Winkers on stalks.
      k.rod('chrome', [s * 0.1, 0.85, -0.075], [s * 0.2, 0.85, -0.085], 0.0065, BRIGHT, 10);
      turned(k, 'chrome', [s * 0.222, 0.85, -0.055], [0, 0, -1], [[0, 0], [0.013, 0.004], [0.026, 0.022], [0.029, 0.04]], BRIGHT, 24);
      turned(k, 'amber', [s * 0.222, 0.85, -0.095], [0, 0, -1], [[0.0275, 0], [0.026, 0.01], [0.015, 0.019], [0, 0.021]], 0xff9a30, 24);
    }
    // Two clocks in bright bezels, four little lights between.
    for (const s of BOTH) k.move(s * 0.052, 1.005, -0.045, () => {
      turned(k, 'blackened', [0, -0.05, 0], [0, 1, 0], [[0, 0], [0.026, 0.004], [0.037, 0.02], [0.039, 0.045]], BLACK, 30);
      turned(k, 'chrome', [0, -0.006, 0], [0, 1, 0], [[0.039, 0], [0.043, 0.002], [0.043, 0.009], [0.036, 0.011]], BRIGHT, 34);
      k.add('dial', new THREE.CircleGeometry(0.0365, 32).rotateX(-Math.PI / 2).rotateY(s < 0 ? 0 : 0.6).translate(0, 0.0025, 0));
    }, 0, 0.62);
    // Bars through risers; grips, levers, switches, master cylinder, mirrors.
    cable(k, 'chrome', [[-0.375, 1.0, 0.132], [-0.31, 1.0, 0.118], [-0.21, 1.002, 0.097], [-0.12, 1.012, 0.072], [-0.05, 1.018, 0.062], [0.05, 1.018, 0.062], [0.12, 1.012, 0.072], [0.21, 1.002, 0.097], [0.31, 1.0, 0.118], [0.375, 1.0, 0.132]], 0.0118, BRIGHT, 14);
    for (const s of BOTH) {
      turned(k, 'polished', [s * 0.04, 0.965, 0.05], [0, 1, 0.24], [[0, 0], [0.016, 0], [0.013, 0.012], [0.013, 0.035], [0.018, 0.042], [0.018, 0.066], [0, 0.068]], 0xb4b7bc, 18);
      grip(k, s * 0.31, 1.0, 0.118, 0.125, 0.0178, 0x17181a, 'rubber', 0.21);
      turned(k, 'chrome', [s * 0.372, 1.0, 0.1315], [s, 0, 0.21], [[0, 0], [0.0165, 0], [0.0165, 0.012], [0.012, 0.018], [0, 0.018]], BRIGHT, 20);
      lever(k, s, 0.212, 1.0, 0.095, 0.03, BRIGHT, s > 0 ? [[0.17, 1.01, 0.03], [0.1, 0.99, -0.02], [0.04, 0.88, -0.05], [0.016, 0.83, -0.07]] : [[-0.17, 1.0, 0.03], [-0.1, 0.97, -0.03], [-0.06, 0.8, 0.02], [-0.05, 0.74, 0.12]]);
      k.box('blackened', s * 0.236, 0.984, 0.103, 0.034, 0.034, 0.038, BLACK, 0.006);
      k.box('amber', s * 0.236, 1.002, 0.123, 0.012, 0.007, 0.003, s > 0 ? RED : 0x3a3c40, 0.001);
      cable(k, 'chrome', [[s * 0.215, 1.01, 0.085], [s * 0.225, 1.08, 0.06], [s * 0.262, 1.15, 0.05]], 0.0052, BRIGHT, 8);
      k.move(s * 0.3, 1.172, 0.05, () => {
        turned(k, 'chrome', [0, 0, -0.012], [0, 0, 1], [[0, 0], [0.026, 0.002], [0.047, 0.012], [0.052, 0.022], [0.049, 0.024]], BRIGHT, 36);
        k.add('mirror', new THREE.CircleGeometry(0.049, 32).translate(0, 0, 0.0122));
      }, s * -0.18);
    }
    k.box('blackened', 0.206, 1.012, 0.072, 0.046, 0.026, 0.03, 0x232428, 0.005);
    // Mudguard, bright, with a stay each side.
    mudguard(k, 'chrome', MR, FZ, MR + 0.034, 0.056, 0.42, 2.35, BRIGHT, 0.3);
    for (const s of BOTH) {
      cable(k, 'chrome', [[s * 0.112, 0.36, FZ + 0.01], [s * 0.09, 0.42, FZ + 0.19], [s * 0.058, 0.475, FZ + 0.322]], 0.0045, BRIGHT, 8);
      cable(k, 'chrome', [[s * 0.086, 0.58, -0.142], [s * 0.066, 0.66, -0.19]], 0.0065, BRIGHT, 8);
    }
  },
  wheel: (k) => {
    tyre(k, MR, 0.056, 0x19191b, 0x1d1d20, 'block');
    turned(k, 'brassy', [0, 0, 0], [1, 0, 0], [[0.23, -0.034], [0.245, -0.042], [0.245, -0.035], [0.232, -0.028], [0.228, -0.016], [0.228, 0.016], [0.232, 0.028], [0.245, 0.035], [0.245, 0.042], [0.23, 0.034], [0.22, 0.018], [0.214, 0], [0.22, -0.018], [0.23, -0.034]], 0xd2a03a, 72);
    spokes(k, 40, 0.046, 0.034, 0.218, 0.0021, 0xd8dbde, 0.55);
    turned(k, 'polished', [-0.062, 0, 0], [1, 0, 0], [[0, 0], [0.022, 0], [0.026, 0.008], [0.05, 0.014], [0.052, 0.018], [0.052, 0.034], [0.036, 0.044], [0.034, 0.062], [0.036, 0.08], [0.052, 0.09], [0.052, 0.106], [0.05, 0.11], [0.026, 0.116], [0.022, 0.124], [0, 0.124]], 0xb4b7bc, 36);
    for (const s of BOTH) rotor(k, s * 0.071, 0, 0, 0.142, 0.1, 36, 0xc8cbd0, 0.004);
  },
};

export const SHAPES: Record<VehicleId, RideShape> = { bicycle, scooter, ebike, motorbike };

// ---------------------------------------------------------------- materials, and the lot of them
type Mats = ReadonlyMap<string, THREE.Material>;

/** Leather and rubber have a grain; metals differ by how they were finished. */
function finish(base: Mats): Map<string, THREE.Material> {
  const m = new Map(base);
  const std = (name: string, o: THREE.MeshStandardMaterialParameters): void => void m.set(name, new THREE.MeshStandardMaterial({ vertexColors: true, ...o }));
  std('alloy', { metalness: 0.85, roughness: 0.36, envMapIntensity: 1.1 });
  std('polished', { metalness: 0.9, roughness: 0.2, envMapIntensity: 1.15 });
  std('chrome', { metalness: 1, roughness: 0.13, envMapIntensity: 1.25, side: THREE.DoubleSide });
  std('brassy', { metalness: 0.8, roughness: 0.3, envMapIntensity: 1.1, side: THREE.DoubleSide });
  std('blackened', { metalness: 0.35, roughness: 0.42, envMapIntensity: 0.9, side: THREE.DoubleSide });
  std('rubber', { roughness: 0.86, envMapIntensity: 0.55 });
  std('creamy', { roughness: 0.3, envMapIntensity: 0.8 });
  std('reflecting', { roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide });
  std('cork', { roughness: 0.82, envMapIntensity: 0.6 });
  std('cane', { roughness: 0.72, envMapIntensity: 0.6 });
  std('leather', { roughness: 0.5, envMapIntensity: 0.7 });
  std('gripTape', { color: 0x1a1b1d, roughness: 1, envMapIntensity: 0.4 });
  std('beaconLime', { color: 0x9be03a, emissive: 0x9be03a, emissiveIntensity: 0.35, roughness: 0.35 });
  const SANS = "'Gill Sans', 'Gill Sans MT', 'Helvetica Neue', Arial, sans-serif";
  const decal = (name: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, glow = 0): void => {
    const map = panel(w, h, draw);
    map.anisotropy = 8;
    m.set(name, new THREE.MeshStandardMaterial({ map, roughness: 0.32, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, ...(glow ? { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: glow } : {}) }));
  };
  // (The words are the ones the old scooter had.)
  decal('scootBrand', 768, 62, (g, w, h) => {
    g.fillStyle = '#26282c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9be03a';
    g.font = `bold 44px ${SANS}`;
    g.textBaseline = 'middle';
    g.fillText('KERBSIDE', 16, h / 2 + 2);
    g.fillStyle = '#cfd2d6';
    g.font = `26px ${SANS}`;
    g.fillText('No. 4471  ·  Park nicely', 420, h / 2 + 2);
  });
  const screen = (name: string, big: string, ink: string): void => decal(name, 256, 160, (g, w, h) => {
    g.fillStyle = '#06090b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 92px ${SANS}`;
    g.fillText(big, w / 2, h / 2 - 6);
    for (let i = 0; i < 5; i++) {
      g.globalAlpha = i < 4 ? 1 : 0.25;
      g.fillRect(54 + i * 31, h - 28, 24, 10);
    }
    g.globalAlpha = 1;
  }, 0.8);
  screen('scootScreen', '15', '#9be03a');
  screen('rideScreen', '15', '#8fd8e8');
  decal('dial', 256, 256, (g, w, h) => {
    const c = w / 2;
    g.fillStyle = '#101113';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#f2efe6';
    g.fillStyle = '#f2efe6';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 26px ${SANS}`;
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * 0.75 + (i / 24) * Math.PI * 1.5;
      const long = i % 4 === 0;
      g.lineWidth = long ? 5 : 2.5;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * (long ? 94 : 102), c + Math.sin(a) * (long ? 94 : 102));
      g.lineTo(c + Math.cos(a) * 116, c + Math.sin(a) * 116);
      g.stroke();
      if (long) g.fillText(String(i * 5), c + Math.cos(a) * 74, c + Math.sin(a) * 74);
    }
    g.strokeStyle = '#e0402a';
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(c + 14, c - 12);
    g.lineTo(c - 66, c + 58);
    g.stroke();
    g.beginPath();
    g.arc(c, c, 13, 0, Math.PI * 2);
    g.fill();
  }, 0.28);
  return m;
}

/**
 * The player's rides in these shapes, with everything else (`paint`, `lights`, `plain`, the mopeds) as `fineRides` has it:
 * this stands in for it wherever a ride of the player's is shown. `others`: the plainer form, for a ride shop's row and the
 * creators', whose copies are many.
 */
export function playerRides(materials: Mats): ReturnType<typeof fineRides> & { others: (id: VehicleId) => RideParts } {
  const base = fineRides(materials);
  const mats = finish(fleetMaterials(materials));
  mats.set(P, base.paint);
  // (`lights` are the lit lenses, front then back: `rideLights`.)
  mats.set('headlamp', base.lights[0]!);
  mats.set('taillamp', base.lights[1]!);
  const finished = finishMaterial();
  const own = new Set<THREE.Material>([base.paint, ...base.lights]);
  const made = new Map<VehicleId, RideParts>();
  const stops = new Map<VehicleId, (on: boolean) => void>();
  const build = (f: (k: Kit) => void): THREE.Group => {
    const k = new Kit();
    f(k);
    const g = k.build(mats);
    joinFinishes(g, finished, own);
    for (const o of g.children) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o instanceof THREE.Mesh) lampLit(o.material as THREE.Material);
    }
    return g;
  };
  const whole = (id: VehicleId): RideParts => {
    const s = SHAPES[id];
    const wheel = build(s.wheel);
    return { frame: build(s.frame), fork: build(s.fork), wheels: [wheel, wheel.clone()], crank: s.crank && build(s.crank), crankAt: s.crankAt };
  };
  const plain = new Map<VehicleId, RideParts>();
  return {
    ...base,
    parts: (id) => {
      let p = made.get(id);
      if (!p) {
        made.set(id, (p = whole(id)));
        stops.set(id, stopLamp(p.frame));
        if (TOUCH) for (const g of [p.frame, p.fork, p.wheels[0], ...(p.crank ? [p.crank] : [])]) lean(g);
      }
      return p;
    },
    others: (id) => {
      if (!plain.has(id)) plainer(() => plain.set(id, whole(id)));
      return plain.get(id)!;
    },
    brake: (id, on) => stops.get(id)?.(on),
  };
}
