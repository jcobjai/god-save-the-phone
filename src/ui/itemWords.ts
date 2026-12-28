import type { Device } from '../core/device';
import type { ItemKind } from '../sim/items';
import type { UnitKind } from '../sim/Police';

/** ITEMS: what each is called, and what is said on finding it, on using it (`n`: phones), and when it is over. Deadpan; never exclaims. */
export const ITEM_WORDS: Record<ItemKind, { name: string; found: string; used: (n: number) => string; over?: string }> = {
  banana: { name: 'Banana skin', found: 'A banana skin. X, for whoever is behind', used: () => 'The skin has been put down' },
  hands: { name: 'Many Hands', found: 'Many Hands. X, near several phones', used: (n) => (n === 1 ? 'Many hands, one phone' : `Many hands, light work. ${n} phones`) },
  queue: { name: 'Queue Here', found: 'A sign. X, and they will queue', used: () => 'A queue has formed', over: 'It was not a queue for anything' },
  stand: { name: 'Please Stand', found: 'Please Stand. X, and they do', used: () => 'Please stand', over: 'You may be seated' },
  ball: { name: 'Cricket ball', found: 'A cricket ball. X, at whoever is ahead', used: () => 'Bowled' },
  horn: { name: 'Air horn', found: 'An air horn. X, with riders near', used: () => 'The horn has been sounded' },
  vest: { name: 'Hi-vis vest', found: 'A hi-vis vest. X, and nobody can knock you off', used: () => 'Nobody questions a hi-vis vest', over: 'The vest is off' },
  bird: { name: 'Carrier pigeon', found: 'A pigeon. X, to rob whoever has most', used: () => 'The pigeon has been briefed' },
  feed: { name: 'Pigeon feed', found: 'Pigeon feed. X, to be harder to see', used: () => 'The pigeons have been informed' },
};

/** What is said on finding one; on a touch screen its picture is the button (MOBILE). */
export const foundText = (kind: ItemKind, device: Device): string => (device === 'touch' ? ITEM_WORDS[kind].found.replace('. X, ', '. Tap it, ') : ITEM_WORDS[kind].found);

/** X, with nothing here for it to do. */
export const ITEM_IDLE: Partial<Record<ItemKind, string>> = {
  hands: 'No phones within reach of the hands',
  ball: 'Nobody ahead to bowl at',
  horn: 'No riders near enough to hear it',
  bird: 'No bag worth a pigeon',
};

export const SLIPPED: Record<UnitKind, string> = {
  foot: 'An officer has met the banana',
  moped: 'A Patrol motorbike has met the banana',
  car: 'A Patrol car has met the banana',
  dog: 'The dog has met the banana',
};
