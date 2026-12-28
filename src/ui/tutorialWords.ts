import { TUTORIAL } from '../config';
import type { Device } from '../core/device';
import { PARTS, type PartId, type Tutorial, partOf } from '../sim/tutorial';

/** What the tutorial says: which part, what it is, the keys to press, what to do with them, and where the arrow points. */
export interface Card {
  title: string;
  head: string;
  keys: readonly string[];
  text: string;
  /** How to leave a part out, once it has gone on a while. */
  aside: string;
  goal: 'Stash' | 'Item' | null;
  done: boolean;
}

interface Part {
  head: string;
  keys: readonly string[];
  pad: readonly string[];
  /** The buttons on a touch screen, and what to do with them where that is not the same. */
  touch: readonly string[];
  text: string;
  byHand?: string;
  /** Said when it has been done. */
  thanks: string;
}

const WORDS: Record<PartId, Part> = {
  ride: { head: 'Ride', keys: ['W', 'A', 'D'], pad: ['RT', 'Stick'], touch: [], byHand: 'It goes by itself. Slide a finger anywhere to steer, and pull it back to brake', text: 'Go, and steer. Ride a little way down the street', thanks: 'A competent start' },
  boost: { head: 'Boost', keys: ['Shift'], pad: ['X'], touch: ['Boost'], text: 'Hold it while riding, to go faster', thanks: 'Haste has been noted' },
  snatch: { head: 'Take a phone', keys: ['E'], pad: ['RB'], touch: ['Take'], text: 'Ride close to somebody under a diamond, and press it', thanks: 'The owner has been informed' },
  double: { head: 'Take two at once', keys: ['E', 'E'], pad: ['RB', 'RB'], touch: ['Take', 'Take'], text: 'Where two stand close together, press it twice, quickly', thanks: 'A matching pair' },
  stash: { head: 'Bank the phones', keys: ['F'], pad: ['LB'], touch: [], byHand: 'Pull a finger back to stop in the cyan ring, then hold the button that comes up', text: 'Stop in the cyan ring, and hold it. Banked phones are safe', thanks: 'All in order' },
  hop: { head: 'Hop', keys: ['Space'], pad: ['B'], touch: ['Stunt'], text: 'Tap it while riding', thanks: 'Airborne, briefly' },
  wheelie: { head: 'Ride on one wheel', keys: ['Space'], pad: ['B'], touch: ['Stunt'], text: 'Hold it for two seconds while riding, then let go', thanks: 'One wheel was sufficient' },
  item: { head: 'Use an item', keys: ['X'], pad: ['D-pad down'], touch: [], byHand: 'Tap its picture, near some people', text: 'Use it, near some people', thanks: 'More or less as intended' },
  throw: { head: 'Distract the Patrol', keys: ['X'], pad: ['D-pad down'], touch: ['Throw'], text: 'Throw an Anadroid. Once they have lost sight of the rider, they go and look at it', thanks: 'They will be some time with that' },
  escape: { head: 'Get away', keys: [], pad: [], touch: [], text: 'Get out of sight, and stay out of it until the star goes. An alley will do', thanks: 'Lost, as arranged' },
};

const keysOf = (w: Part, d: Device): readonly string[] => (d === 'pad' ? w.pad : d === 'touch' ? w.touch : w.keys);
const textOf = (w: Part, d: Device): string => (d === 'touch' ? w.byHand : undefined) ?? w.text;
const titleOf = (r: Tutorial): string => `Tutorial, ${r.at + 1} of ${PARTS.length}`;

/** The instruction, given while the world is stopped. */
export function briefCard(r: Tutorial, device: Device): Card | null {
  const part = partOf(r);
  if (part === null) return null;
  const w = WORDS[part];
  const card: Card = { title: titleOf(r), head: w.head, keys: keysOf(w, device), text: textOf(w, device), aside: '', goal: null, done: false };
  return part === 'item' && r.lacking ? { ...card, keys: [], text: `Ride over a thing under a gold light to pick it up. Then ${device === 'touch' ? 'tap its picture' : `press ${card.keys[0]}`}, near some people` } : card;
}

/** The panel while the rider is at it. `held`: street items in hand (X uses those before it throws anything). */
export function partCard(r: Tutorial, device: Device, held: number): Card | null {
  const part = partOf(r);
  if (part === null) return null;
  const w = WORDS[part];
  const card: Card = { title: titleOf(r), head: w.head, keys: keysOf(w, device), text: textOf(w, device), aside: '', goal: part === 'stash' ? 'Stash' : null, done: false };
  if (r.rest > 0) return { ...card, keys: [], text: `Done. ${w.thanks}`, goal: null, done: true };
  // The street goes on for a moment, until there is something to show.
  if (r.brief) return { ...card, keys: [], text: part === 'throw' ? 'The Patrol is on its way' : w.head, goal: null };
  if (r.waited > TUTORIAL.nudge) card.aside = `${device === 'pad' ? 'Start' : device === 'touch' ? 'Pause' : 'Esc'}, then "Move on", leaves this out`;
  if (part === 'stash' && r.lacking) return { ...card, keys: keysOf(WORDS.snatch, device), text: 'There is nothing to bank. Take a phone first', goal: null };
  if (part === 'item' && r.lacking) return { ...card, keys: [], text: 'Ride over a thing under a gold light, to pick it up', goal: 'Item' };
  if (part === 'item' && !r.ready) return { ...card, text: 'Use it near people with their phones out' };
  if (part === 'throw' && held > 0) return { ...card, text: 'Use what is held first. The next press throws an Anadroid' };
  return card;
}
