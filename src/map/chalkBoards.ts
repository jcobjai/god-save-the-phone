import { GFX } from '../config';
import { toSeg } from './backStreets';
import { hash01 } from './geom2d';
import type { NavData } from './types';

/**
 * GFX-MAP, step 531: what is chalked on the boards on the pavement, by the kinds of shop that would put it out (`src/map/shops.ts`).
 * `head`: the first line, large, in its colour.
 */
export const SAYS: readonly { of: readonly string[]; head: string; color: string; lines: readonly string[] }[] = [
  { of: ['cafe', 'lunch', 'corner', 'foodhall'], head: 'LUNCH', color: '#ece8dc', lines: ['soup of the day', 'toasties', 'flat white', 'cake, obviously'] },
  { of: ['cafe', 'coffee', 'bakery', 'moon'], head: 'COFFEE', color: '#ffe0a0', lines: ['hot', 'or, on request,', 'less hot'] },
  { of: ['bakery', 'moon', 'lunch', 'sweets'], head: 'BUNS', color: '#ff9ac2', lines: ['fresh today', 'yesterday\'s', 'are also here'] },
  { of: ['restaurant', 'chinese'], head: 'A TABLE', color: '#ffe0a0', lines: ['is free', 'it is by the door', 'hold on to', 'your phone'] },
  { of: ['restaurant', 'chinese', 'chicken', 'takeaway'], head: 'SUPPER', color: '#9ad0ff', lines: ['two courses', 'or one course', 'announced twice'] },
  { of: ['restaurant', 'chicken', 'takeaway'], head: 'HUNGRY?', color: '#a8e6a0', lines: ['so were we', 'then we opened', 'this'] },
  { of: ['pub', 'bar'], head: 'QUIZ', color: '#ffe0a0', lines: ['Tuesday', 'question one:', 'where is', 'your phone'] },
  { of: ['pub', 'bar'], head: 'BEER', color: '#ece8dc', lines: ['this way', 'it is warmer', 'than the rain'] },
  { of: ['clothes', 'shoes', 'boutique', 'basics', 'value', 'sport', 'tailor', 'department'], head: 'SALE', color: '#ff8a80', lines: ['it was more', 'it is now less', 'it may be', 'more again'] },
  { of: ['department', 'clothes', 'value', 'gifts', 'jeweller'], head: 'INSIDE', color: '#9ad0ff', lines: ['things', 'and upstairs', 'further things'] },
  { of: ['department', 'foodhall', 'gallery', 'toys', 'optician', 'basics', 'boutique'], head: 'OPEN', color: '#a8e6a0', lines: ['do come in', 'look around', 'nobody will', 'announce you'] },
  { of: ['books'], head: 'BOOKS', color: '#ffe0a0', lines: ['no battery', 'nobody has ever', 'ridden off', 'with one'] },
  { of: ['records', 'guitars'], head: 'RECORDS', color: '#ff9ac2', lines: ['still round', 'still here', 'too large', 'to snatch'] },
  { of: ['phones', 'tech', 'repair'], head: 'PHONES', color: '#9ad0ff', lines: ['for anybody', 'who had one', 'this morning'] },
  { of: ['barber', 'beauty'], head: 'WALK IN', color: '#ffe0a0', lines: ['sit down', 'leave with less'] },
  { of: ['theatre'], head: 'TONIGHT', color: '#ff8a80', lines: ['some seats', 'face the stage', 'phones off', 'or gone'] },
  { of: ['florist'], head: 'FLOWERS', color: '#ff9ac2', lines: ['for birthdays', 'for apologies', 'for telephones', 'we have lost'] },
  { of: ['chemist', 'beauty'], head: 'PLASTERS', color: '#a8e6a0', lines: ['small', 'medium', 'and for pride'] },
  { of: ['tattoo'], head: 'TATTOOS', color: '#ff9ac2', lines: ['yours for life', 'unlike', 'your phone'] },
];

/** What a shop of this kind has chalked up (1 for the first of `SAYS`), 0 for one that puts nothing out: a bank, an empty shop. */
export function chalkOf(kind: string, x: number, z: number): number {
  const fit = SAYS.flatMap((s, i) => (s.of.includes(kind) ? [i + 1] : []));
  return fit.length ? fit[Math.floor(hash01(Math.round(x * 10), Math.round(z * 10)) * fit.length)]! : 0;
}

/** Every board its own shop's words, or none before a house, a bank, a wall. */
export function withChalk(nav: NavData): NavData {
  const shops = nav.shops ?? [];
  return {
    ...nav,
    props: nav.props.flatMap((p) => {
      if (p.type !== 'aboard') return [p];
      let best: number = GFX.chalk.shop;
      let kind = '';
      for (const q of shops) {
        const d = toSeg(p.x, p.z, q[0], q[1], q[2], q[3]);
        if (d < best) [best, kind] = [d, q[4] ?? ''];
      }
      const s = chalkOf(kind, p.x, p.z);
      return s ? [{ ...p, s }] : [];
    }),
  };
}
