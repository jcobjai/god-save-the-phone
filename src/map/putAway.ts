import { GFX, SHUTTERS } from '../config';
import { shutsBy } from '../slice/shutter';
import { STANDS } from './tables';
import type { NavData } from './types';

/** How far they are gone, 0 to 1: for the far models, whose near ones go by the clock of the town's dissolves (`FineProps.away`). */
export const away = { value: 0 };
/** Added to where one of them stands (z), for the far models' shader to know it by. */
export const AWAY_MARK = 20000;

/** GFX-MAP, step 539: what a shop has out on the pavement (its board, its tables, its goods), marked to be taken in if it shuts for the night. */
export function withPutAway(nav: NavData): NavData {
  const shops = nav.shops ?? [];
  const reach = (type: string): number => (type === 'aboard' ? GFX.chalk.shop : type === 'table' || STANDS.includes(type) ? SHUTTERS.tables : 0);
  return { ...nav, props: nav.props.map((p) => (reach(p.type) && shutsBy(shops, p.x, p.z, reach(p.type)) ? { ...p, day: true } : p)) };
}
