import type { GameEvent } from '../sim/events';
import type { RunStats } from '../sim/runStats';
import { CARRY } from '../config';

/** "TWO WHEELS GOOD" -> "Two wheels good"; proper names in mixed case are left alone, and so is a price. */
export function sentence(t: string): string {
  return /[a-z]/.test(t) ? t : t.charAt(0) + t.slice(1).toLowerCase().replace(/(: )([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase());
}

/** "SOHO GETAWAY" -> "Soho Getaway". */
export function titled(t: string): string {
  return t.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase()).replace(/\b(Of|And|The)\b/g, (w, _g, at: number) => (at === 0 ? w : w.toLowerCase()));
}

/** A broadcaster's clock: 13.05. */
export function onAir(hours: number): string {
  const m = Math.floor(hours * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}.${String(m % 60).padStart(2, '0')}`;
}

/** The line on the busted screen. A ride that ends in hospital is not a bust, and says what it cost. */
export function bustedDetail(e: Extract<GameEvent, { type: 'busted' }>, cash: number): string {
  if (e.how === 'hospital') {
    const fine = e.fine > 0 ? `A fine of £${e.fine} has been taken from the bank. £${cash} remains.` : 'There was no fine, as there was nothing to take.';
    return `The rider has been taken to hospital. The phones have been taken into care. ${fine}`;
  }
  const phones = e.lostPhones === 0 ? 'No phones' : e.lostPhones === 1 ? 'One phone' : `${e.lostPhones} phones`;
  return `Busted. ${phones} returned to the public${e.lostValue > 0 ? ` (£${e.lostValue})` : ''}. The £${cash} in the bank is safe.`;
}

/** Who made the arrest, or what put the rider in hospital (FB-1211-11). */
export function caughtHow(e: Extract<GameEvent, { type: 'busted' }>): string {
  if (e.how === 'hospital') {
    const what: Record<string, string> = { traffic: 'Traffic', hero: 'A have-a-go hero', patrol: 'The Patrol', dog: 'The dog', wall: 'A wall' };
    return `${what[e.by ?? 'wall'] ?? 'A wall'} put the rider down`;
  }
  const who: Record<string, string> = { foot: 'An officer on foot', moped: 'A Patrol moped', car: 'A Patrol car', dog: 'The dog' };
  return `${who[e.by ?? 'foot'] ?? 'An officer on foot'} made the arrest`;
}

/** The lines under a result: what was done, the best of it, and how it ended. */
export function runSummary(s: RunStats): string[] {
  const lines: string[] = [];
  const phones = s.taken === 0 ? 'No phones taken' : s.taken === 1 ? 'One phone taken' : `${s.taken} phones taken`;
  lines.push(`${phones}, £${s.banked} banked`);
  const moments: string[] = [];
  if (s.best) moments.push(`${/^[AEIOU]/.test(CARRY.tiers[s.best.tier].label) ? 'an' : 'a'} ${titled(CARRY.tiers[s.best.tier].label)} worth £${s.best.gain}`);
  if (s.longest >= 3) moments.push(`${s.longest} in a row`);
  if (moments.length > 0) lines.push(`Best moment: ${moments.join(', and ')}`);
  if (s.topStars > 0) lines.push(`Most wanted: ${s.topStars} star${s.topStars === 1 ? '' : 's'}`);
  if (s.lastBust) {
    const lost = s.lastBust.lostPhones === 0 ? 'nothing lost' : `${s.lastBust.lostPhones === 1 ? 'one phone' : `${s.lastBust.lostPhones} phones`} lost${s.lastBust.lostValue > 0 ? ` (£${s.lastBust.lostValue})` : ''}`;
    lines.push(`${caughtHow(s.lastBust)}, ${lost}${s.lastBust.fine > 0 ? `, fined £${s.lastBust.fine}` : ''}`);
  }
  return lines;
}

/** STUNTS: what was just done, as it would be read out. */
export function turnWords(trick: 'backflip' | 'frontflip' | 'spin', turns: number): string {
  const what = trick === 'spin' ? 'full turn' : trick === 'backflip' ? 'backward somersault' : 'forward somersault';
  return turns === 1 ? `A ${what}` : `A ${what}, ${turns === 2 ? 'twice' : `${turns} times`}`;
}

const phones = (n: number): string => (n === 1 ? '1 phone' : `${n} phones`);

const USE_ICONS = {
  stash: 'M12 2.5V12M8 8.5L12 12.5L16 8.5M5 11H3.5V21H20.5V11H19',
  food: 'M7 3V9A2.5 2.5 0 0 1 4.5 9V3M5.8 11.5V21M17 21V3C14.5 4.5 13.5 8 14 13H17',
  shop: 'M4 9L5.5 3.5H18.5L20 9M4 9H20M5.5 9V20.5H18.5V9M10 20.5V14H14V20.5',
  wash: 'M12 3C8 8.5 6 11.5 6 14.5A6 6 0 0 0 18 14.5C18 11.5 16 8.5 12 3Z',
  down: 'M3.5 5H8.5V10H13.5V15H18.5V20',
} as const;

/** MOBILE (D-058): what can be used here, as a button: one word, what it costs or how many, and a picture (24 x 24, drawn in lines). */
export function useButton(o: { id: string; label: string }): { word: string; icon: string } {
  const [kind] = o.id.split(':');
  const cost = /£\d+/.exec(o.label)?.[0];
  if (kind === 'stash') return { word: `Stash ${/\d+/.exec(o.label)?.[0] ?? ''}`.trim(), icon: USE_ICONS.stash };
  if (kind === 'food') return { word: `Eat ${cost ?? ''}`.trim(), icon: USE_ICONS.food };
  if (kind === 'shop') return { word: 'Shop', icon: USE_ICONS.shop };
  if (kind === 'wash') return { word: 'Wash', icon: USE_ICONS.wash };
  return { word: 'Go down', icon: USE_ICONS.down };
}

/** VERSUS: this rider is off, by whom, and what it cost. */
export function rammedWords(e: Extract<GameEvent, { type: 'rammed' }>): string {
  if (!e.by) return `Your own banana skin. ${phones(e.phones)} on the road`;
  if (e.what === 'banana') return `${e.by}’s banana skin. You are off`;
  if (e.what === 'ball') return `Bowled by ${e.by}`;
  if (e.what === 'horn') return `${e.by}’s air horn. You are off`;
  if (e.what === 'vest') return `${e.by} is in hi-vis. You are off`;
  if (e.how === 'head') return `Head-on with ${e.by}. Both off`;
  return e.taken > 0 ? `${e.by} knocked you off and took ${phones(e.taken)}` : `${e.by} knocked you off`;
}

/** VERSUS: somebody else is, by this rider. */
export function ramWords(e: Extract<GameEvent, { type: 'ram_landed' }>): string {
  const how = e.how === 'turn' ? 'Turn hit. ' : e.how === 'wheelie' ? 'Wheelie hit. ' : '';
  return e.taken > 0 ? `${how}+${phones(e.taken)} from ${e.who}` : `${how}${e.who} is off`;
}

/** VERSUS (D-045): a stunt or a thing that came to nothing, and why. */
export function missWords(e: Extract<GameEvent, { type: 'ram_missed' }>): string {
  if (e.why === 'up') return `No hit. ${e.who} has only just got up`;
  if (e.why === 'vest') return `No hit. ${e.who} is in hi-vis`;
  return e.by < 0.75 ? `Just missed ${e.who}` : `Missed ${e.who} by ${Math.round(e.by)} m`;
}

/** VERSUS (D-045): phones gone out of the bag without a fall. */
export function robbedWords(e: Extract<GameEvent, { type: 'robbed' }>): string {
  return e.what === 'bird' ? `${e.by}’s pigeon took ${phones(e.phones)}` : `${e.by}’s many hands took ${phones(e.phones)}`;
}
