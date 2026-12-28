import { GFX } from '../config';
import { bodyRect } from './fitRect';
import { type MarketLamp, PAV, marketLamps, marketRect } from './marketPlan';
import type { NavData, NavProp } from './types';

/** How deep the portico of a church `long` m long is (m). */
export const porticoDepth = (long: number): number => Math.min(6.5, long * 0.18);

/** GFX-MAP, step 327: the two lanterns of the church's portico on the piazza (`church` in `src/slice/landmarks.ts`, which draws them), for the light they throw. */
export function porticoLights(nav: NavData): NavProp[] {
  const [church, market] = ['church', 'market'].map((id) => nav.landmarks?.find((l) => l.id === id));
  if (!church?.ring) return [];
  const r = bodyRect(church.ring, market ? [market.x, market.z] : undefined);
  const out = r.L / 2 - porticoDepth(r.L) / 2;
  return [-1, 1].map((q) => {
    const side = (q * r.W) / 12;
    return { type: 'lantern', x: r.c[0] + r.u[0] * out - r.u[1] * side, z: r.c[1] + r.u[1] * out + r.u[0] * side, h: 0, y: GFX.portico.lantern.y };
  });
}

/** Step 331: the market hall's lamps, for their light. */
export function marketLights(nav: NavData): NavProp[] {
  const r = marketRect(nav);
  if (!r) return [];
  const { hall, walk, side: sides } = marketLamps(r.L, r.W);
  // (It is turned about: its -x is the end that faces the church.)
  const put = (l: MarketLamp, s: number): NavProp => ({ type: 'lantern', s, x: r.c[0] - r.u[0] * l.x + r.u[1] * l.z, z: r.c[1] - r.u[1] * l.x - r.u[0] * l.z, h: 0, y: l.y });
  // Step 527: on the corner lodges, one on a bracket beside each window.
  const lodge = [-1, 1].flatMap((a) => [-1, 1].flatMap((b): NavProp[] => {
    const [x, z, side] = [(a * r.L) / 2, (b * r.W) / 2, PAV / 2 - GFX.market.lodge.lamp];
    const on = (lx: number, lz: number, nx: number, nz: number): NavProp => {
      const { x: px, z: pz } = put({ x: lx, z: lz, y: 0 }, 0);
      return { type: 'wall_lamp', x: px, z: pz, h: Math.atan2(-r.u[0] * nx + r.u[1] * nz, r.u[1] * nx + r.u[0] * nz), y: GFX.wallLamp.up };
    };
    return [on(x, z - b * side, a, 0), on(x - a * side, z, 0, b)];
  }));
  return [...[...hall, ...sides].map((l) => put(l, 1)), ...walk.map((l) => put(l, 2)), ...lodge];
}

export const withPorticoLights = (nav: NavData): NavData => ({ ...nav, props: [...nav.props, ...porticoLights(nav), ...marketLights(nav)] });
