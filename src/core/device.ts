import { GFX, PHONE_GFX, PHONE_LESS } from '../config';

/** MOBILE (D-053): what the game is being played on, asked once before anything large is fetched. */

/** What the player has in hand: whose names the instructions use. */
export type Device = 'keys' | 'pad' | 'touch';

export interface Pointers {
  /** Something exact: a mouse or a trackpad. */
  fine: boolean;
  /** The main pointer is a finger. */
  coarse: boolean;
}

export const byHand = (p: Pointers): boolean => p.coarse && !p.fine;

export const pointers = (ask: (query: string) => boolean = (q) => matchMedia(q).matches): Pointers => ({ fine: ask('(any-pointer: fine)'), coarse: ask('(pointer: coarse)') });

// (Another thread has a `location`, its script's, and no screen to ask about: what it needs to know of the phone comes with its job.)
const page = typeof document === 'undefined' || typeof location === 'undefined' ? null : new URLSearchParams(location.search);

/** Played with the fingers: a phone or a tablet. `?touch` tries it with a mouse, `?touch=0` turns it off. */
export const TOUCH: boolean = page !== null && (page.has('touch') ? page.get('touch') !== '0' : byHand(pointers()));

/**
 * MOBILE: how much of the picture a phone is given: all of it (`PHONE_GFX`), all of it with less near and smaller (`PHONE_LESS`),
 * or the town, people and vehicles as they are baked, without what is built by hand near the camera and without the new light.
 */
export type Picture = 'whole' | 'less' | 'light';

/** What this tab was last seen doing: the picture it had, and `.away` when it was not looked at or had been left. */
const MARK = 'gstp.picture';
/**
 * The picture for a tab that left this mark. One that went down while it was looked at is given the next one down. (A page that
 * runs out of memory never says so, and Safari loads it again.) One that Safari put away meanwhile, or left or loaded again by
 * hand, did not go down for its size: the same again.
 */
export function pictureAfter(was: string | null): Picture {
  const [had, away] = (was ?? '').split('.');
  if (away) return had === 'less' || had === 'light' ? had : 'whole';
  return had === 'whole' ? 'less' : had === 'less' || had === 'light' ? 'light' : 'whole';
}
function given(): Picture {
  try {
    const p = pictureAfter(sessionStorage.getItem(MARK));
    const mark = (away: boolean): void => sessionStorage.setItem(MARK, away ? `${p}.away` : p);
    mark(document.hidden);
    document.addEventListener('visibilitychange', () => mark(document.hidden));
    window.addEventListener('pagehide', () => mark(true));
    return p;
  } catch {
    return 'whole';
  }
}

/** `?plain` and `?less`: to compare. */
export const PICTURE: Picture = page === null ? 'whole' : page.has('plain') ? 'light' : TOUCH ? (page.has('less') ? 'less' : given()) : 'whole';

/** The light picture: a fifth of the memory and a ninth of the triangles, for a phone that could not hold more (until the tab is closed). */
export const LIGHT: boolean = PICTURE === 'light';

/** `to`'s own numbers changed for those `some` has. */
export function put(to: object, some: object): void {
  const t = to as Record<string, unknown>;
  for (const [k, v] of Object.entries(some)) {
    if (typeof v === 'object' && v !== null && !Array.isArray(v)) put(t[k] as object, v as object);
    else t[k] = v;
  }
}
// (`main.ts` reads this file before any that reads the numbers.)
if (TOUCH) put(GFX, PHONE_GFX);
if (PICTURE === 'less') put(GFX, PHONE_LESS);
