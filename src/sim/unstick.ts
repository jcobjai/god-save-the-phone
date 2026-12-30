import type { Bike } from './Bike';
import type { Gameplay } from './Gameplay';

/** Puts a wedged rider on the nearest clear bit of road, facing along it, with the boost they had. False if there is none near. */
export function ontoRoad(bike: Bike, { roads, traffic }: Gameplay, others: readonly { x: number; z: number }[] = []): boolean {
  const { x, z } = bike.curr;
  const s = roads.nearestSample(x, z, (q) => !others.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 3) && !traffic.cars.some((c) => c.active && Math.hypot(c.x - q.x, c.z - q.z) < 8));
  if (!s) return false;
  const pt = roads.pointAt(s.edge, s.dist, { x: 0, z: 0, tx: 0, tz: 0 });
  const { charge } = bike.motion;
  bike.placeAt({ x: s.x, z: s.z, heading: Math.atan2(pt.tx, -pt.tz) });
  bike.motion.charge = charge;
  return true;
}
