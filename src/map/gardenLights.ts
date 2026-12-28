import { GFX } from '../config';
import type { NavData, NavProp } from './types';

/**
 * GFX-MAP, step 319: lamps along the paths of the gardens, which had none and were black by night. A path is a way for
 * walking with grass to its side: on that grass, a little off the slabs, now on one side and now on the other.
 */
export function gardenLights(nav: NavData, lawn: (x: number, z: number) => boolean): NavProp[] {
  const G = GFX.gardenLamp;
  const out: NavProp[] = [];
  const free = (x: number, z: number): boolean =>
    out.every((q) => Math.hypot(q.x - x, q.z - z) >= G.apart) && nav.props.every((q) => Math.hypot(q.x - x, q.z - z) >= (q.type === 'lamp' ? G.street : G.clear));
  for (const e of nav.pavements.edges) {
    if (e.kind !== 'footway' && e.kind !== 'pedestrian') continue;
    for (let i = 1; i < e.points.length; i++) {
      const [a, b] = [e.points[i - 1]!, e.points[i]!];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ux, uz] = [(b[0] - a[0]) / (L || 1), (b[1] - a[1]) / (L || 1)];
      for (let s = G.step / 2; s < L; s += G.step) {
        const [px, pz] = [a[0] + ux * s, a[1] + uz * s];
        // (Which side first: the one its number says, so that they change about along a path.)
        const first = out.length % 2 ? 1 : -1;
        for (const side of [first, -first]) {
          const at = (d: number): [number, number] => [px - uz * side * d, pz + ux * side * d];
          const [x, z] = at(G.off);
          // Grass all round its foot and beyond: not on the strip between a path and the railings.
          if (!lawn(x, z) || !lawn(...at(G.off + G.verge)) || !lawn(x + ux * 0.4, z + uz * 0.4) || !lawn(x - ux * 0.4, z - uz * 0.4) || !free(x, z)) continue;
          // It faces the path.
          out.push({ type: 'garden_lamp', x, z, h: Math.atan2(uz * side, ux * side) });
          break;
        }
      }
    }
  }
  return out;
}

export const withGardenLights = (nav: NavData, lawn: (x: number, z: number) => boolean): NavData => ({ ...nav, props: [...nav.props, ...gardenLights(nav, lawn)] });
