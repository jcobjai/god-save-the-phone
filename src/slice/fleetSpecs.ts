import { TRAFFIC_MODEL } from '../config';
import type { Build } from '../render/vehicles';
import { CAB, type CarSpec, HATCH } from './cars';

/**
 * The shapes of the traffic, one per build (the bus is square and built from its kind alone). The detailed fleet
 * (src/slice/fleet.ts) lofts them whole; the full and simple models (src/render/vehicles.ts) are cut from the same numbers,
 * so a car keeps its outline, roof and glass as it changes model (FB-1211-18).
 */

type Kind = (typeof TRAFFIC_MODEL.kinds)[keyof typeof TRAFFIC_MODEL.kinds];
type P2 = readonly [number, number];
const K = TRAFFIC_MODEL.kinds;

/** A body drawn at one length, stretched to the length the rules use; axles and wheels exactly where the rules put them. */
function fit(s: CarSpec, k: Kind, more: Partial<CarSpec> = {}): CarSpec {
  const f = k.length / s.length;
  const u = (p: readonly P2[]): P2[] => p.map(([a, b]) => [a * f, b] as const);
  const { cabin } = s;
  return {
    ...s,
    length: k.length,
    half: k.width / 2,
    wheel: k.wheel.radius,
    axles: [k.wheel.at[0] * k.length, k.wheel.at[1] * k.length],
    deck: u(s.deck),
    belt: u(s.belt),
    plan: u(s.plan),
    cabin: { ...cabin, a0: cabin.a0 * f, a1: cabin.a1 * f, c1: cabin.c1 * f, c0: cabin.c0 * f, roof: u(cabin.roof), pillars: cabin.pillars.map((x) => x * f) },
    doors: s.doors.map((x) => x * f),
    box: s.box === undefined ? undefined : s.box * f,
    ...more,
  };
}

const SALOON: CarSpec = {
  length: 4.2, half: 0.875, wheel: 0.33, axles: [0.8, 3.36], sill: 0.23, paint: 'fleetPaint', plate: 'plateB',
  deck: [[0, 0.7], [0.1, 0.8], [0.45, 0.9], [1.0, 0.96], [1.25, 0.97], [3.4, 0.99], [3.9, 0.98], [4.12, 0.92], [4.2, 0.84]],
  belt: [[0, 0.62], [0.12, 0.73], [0.5, 0.83], [1.1, 0.9], [2.2, 0.93], [3.4, 0.96], [4.0, 0.95], [4.2, 0.82]],
  plan: [[0, 0.62], [0.07, 0.8], [0.3, 0.92], [0.8, 0.985], [2.1, 1], [3.5, 0.99], [4.0, 0.95], [4.15, 0.88], [4.2, 0.8]],
  cabin: { a0: 1.2, a1: 1.85, c1: 3.0, c0: 3.5, roof: [[1.6, 1.33], [2.0, 1.41], [2.5, 1.43], [2.9, 1.4], [3.2, 1.32]], tuck: 0.74, pillars: [2.4] },
  doors: [1.24, 2.42, 3.2],
};
const ESTATE: CarSpec = {
  ...SALOON,
  deck: [[0, 0.7], [0.1, 0.8], [0.45, 0.9], [1.0, 0.96], [1.25, 0.97], [3.8, 0.99], [4.1, 0.97], [4.2, 0.9]],
  belt: [[0, 0.62], [0.12, 0.73], [0.5, 0.83], [1.1, 0.9], [2.2, 0.93], [3.6, 0.96], [4.1, 0.94], [4.2, 0.84]],
  plan: [[0, 0.62], [0.07, 0.8], [0.3, 0.92], [0.8, 0.985], [2.1, 1], [3.7, 0.99], [4.1, 0.94], [4.2, 0.86]],
  cabin: { a0: 1.15, a1: 1.8, c1: 3.95, c0: 4.12, roof: [[1.5, 1.36], [1.9, 1.44], [2.6, 1.46], [3.6, 1.45], [4.0, 1.4]], tuck: 0.76, pillars: [2.38, 3.3] },
  doors: [1.2, 2.4, 3.32],
};
const VAN: CarSpec = {
  length: 5.2, half: 0.975, wheel: 0.36, axles: [0.88, 4.0], sill: 0.3, paint: 'fleetPaint', plate: 'plateB', box: 1.95, tail: 0.98,
  deck: [[0, 0.85], [0.12, 0.98], [0.5, 1.08], [0.9, 1.14], [1.9, 1.16], [2.02, 2.04], [5.05, 2.05], [5.2, 1.98]],
  belt: [[0, 0.8], [0.15, 0.92], [0.6, 1.02], [1.2, 1.08], [1.92, 1.1], [2.04, 1.9], [5.05, 1.92], [5.2, 1.85]],
  plan: [[0, 0.72], [0.08, 0.86], [0.35, 0.95], [0.9, 0.99], [2.0, 1], [5.0, 1], [5.15, 0.97], [5.2, 0.92]],
  cabin: { a0: 0.98, a1: 1.48, c1: 1.95, c0: 1.95, roof: [[1.45, 1.93], [1.7, 2.0], [1.95, 2.02]], tuck: 0.9, pillars: [] },
  doors: [1.02, 1.95, 2.25, 3.3],
};

export const FLEET_SPECS: Partial<Record<Build, CarSpec>> = {
  car: fit({ ...HATCH, paint: 'fleetPaint', plate: 'plateB' }, K.car),
  saloon: fit(SALOON, K.car),
  suv: fit({ ...ESTATE, paint: 'fleetPaint', plate: 'plateB' }, K.car),
  estate: fit({ ...ESTATE, paint: 'fleetPaint', plate: 'plateB' }, K.car),
  patrol: fit({ ...ESTATE, plate: 'plateA' }, K.car),
  cab: fit({ ...CAB, paint: 'fleetPaint', body: 0x0b0c0e }, K.cab),
  van: fit(VAN, K.van),
  truck: fit(VAN, K.van),
};
