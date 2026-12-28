import { PEDICABS } from '../config';
import { chance } from './backStreets';
import { tableProps } from './tables';
import type { CollisionData, NavData } from './types';

/**
 * GFX-MAP, step 471: pedicabs, waiting outside the theatres for whoever comes out: on the pavement, at the kerb where it is wide
 * enough and against the wall where not. Worked out at load as the tables are, after them, and never in anybody's way.
 */
export function withPedicabs(nav: NavData, collision: CollisionData): NavData {
  const { dress, kind, ...what } = PEDICABS;
  const kinds = Object.keys(dress);
  const put = tableProps(nav, collision.walls, { ...what, types: Object.fromEntries(what.at.map((t) => [t, 'pedicab'])), kinds: { pedicab: kind } });
  return { ...nav, props: [...nav.props, ...put.map((p) => ({ ...p, type: kinds[Math.floor(chance(p.x, p.z, what.salt + 5) * kinds.length)]! }))] };
}
