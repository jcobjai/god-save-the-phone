import { TRAFFIC, TRAFFIC_MODEL } from '../config';
import type { Car } from '../sim/Traffic';
import type { MovingCoronas, Shadows } from './Effects';
import type { Fleet } from './Fleet';
import { signalLit } from './signal';
import type { Build } from './vehicles';

/** Body and paint of a vehicle, from its look (only for looks: the rules know the kind). */
export function bodyOf(kind: Car['kind'], look: number): { build: Build; tint: number } {
  if (kind !== 'car' && kind !== 'van') return { build: kind, tint: 0xffffff };
  const paints = kind === 'car' ? TRAFFIC.colors : TRAFFIC_MODEL.vanColors;
  const bodies = TRAFFIC_MODEL.bodies[kind] as readonly Build[];
  return { build: bodies[Math.floor(look / paints.length) % bodies.length]!, tint: paints[look % paints.length]! };
}

/** Civilian traffic: cars (four bodies), black cabs, vans and box trucks and red double-deckers, drawn by the fleet. */
export class TrafficView {
  constructor(
    private readonly fleet: Fleet,
    private readonly shadows: Shadows,
    private readonly coronas: MovingCoronas,
  ) {}

  /** Call between `fleet.begin()` and `fleet.end()`. */
  update(cars: readonly Car[], alpha: number): void {
    cars.forEach((c, i) => {
      if (!c.active) return;
      let dh = c.heading - c.pheading;
      if (dh > Math.PI) dh -= Math.PI * 2;
      if (dh < -Math.PI) dh += Math.PI * 2;
      const x = c.px + (c.x - c.px) * alpha;
      const z = c.pz + (c.z - c.pz) * alpha;
      const heading = c.pheading + dh * alpha;
      const size = TRAFFIC_MODEL.kinds[c.kind];
      this.shadows.add(x, 0, z, heading, size.width * 0.62, size.length * 0.56);
      this.coronas.vehicle(x, 0, z, heading, size.length, size.width, c.kind === 'bus' ? 0.85 : 0.65, c.braking, signalLit(c.signal, c.blink));
      const { build, tint } = bodyOf(c.kind, c.look);
      this.fleet.add(`t${i}`, build, x, 0, z, heading, tint, c.braking, signalLit(c.signal, c.blink));
    });
  }
}
