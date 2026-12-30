import { unpacked } from './download';
import { type Written, read, write } from './written';

/**
 * LOAD (D-060): the town is worked out from the map each time the game is opened, and comes out the same each time. So the release
 * does it once beforehand (`scripts/foretell.ts`, which opens the finished game and takes down what it works out) and the game reads
 * it. Where things go, not their shapes: those are many times the size and quicker made than fetched.
 *
 * Nothing depends on it. Not there, or not to be had, and everything is worked out as it always was (`npm run dev` always does).
 * The page itself names the file (and asks for it at once), so a page and the file of another build never meet.
 */
interface Page {
  words: Uint8Array;
  room: Uint8Array;
}
/** (Its words are made out only when it is asked for: a phone has no room for all of them at once.) */
export const opened = ({ words, room }: Page): Written => ({ text: new TextDecoder().decode(words), room });
type Mode = 'use' | 'record' | 'check' | 'no';

/** With anything else in the address the town may come out otherwise, and is worked out. */
const HARMLESS = new Set(['foretold', 'less', 'nowarm']);

export function modeOf(search: string): Mode {
  const asked = new URLSearchParams(search);
  if ([...asked.keys()].some((k) => !HARMLESS.has(k))) return 'no';
  const how = asked.get('foretold');
  return how === 'record' || how === 'check' || how === 'no' ? how : 'use';
}

const mode: Mode = typeof location === 'undefined' ? 'no' : modeOf(location.search);
let pages = new Map<string, Page>();
let asked: Promise<void> | null = null;
const taken: Record<string, Written> = {};
/** `foretold=check`: what came out otherwise than the file has it, and what was looked up. */
const checked: { wrong: string[]; asked: string[] } = { wrong: [], asked: [] };

/** One file: how long the index is, the index (each name, where its words and its numbers begin and how long they are), and all of those. */
export function bind(all: Readonly<Record<string, Written>>): Uint8Array {
  const index: Record<string, [number, number, number, number]> = {};
  const parts: Uint8Array[] = [];
  let at = 0;
  const put = (b: Uint8Array): number => {
    const from = at;
    parts.push(b);
    at += b.length;
    const gap = (8 - (at % 8)) % 8;
    if (gap) parts.push(new Uint8Array(gap));
    at += gap;
    return from;
  };
  for (const [k, { text, room }] of Object.entries(all)) {
    const words = new TextEncoder().encode(text);
    index[k] = [put(words), words.length, put(room), room.length];
  }
  const head = new TextEncoder().encode(JSON.stringify(index));
  const start = Math.ceil((4 + head.length) / 8) * 8;
  const out = new Uint8Array(start + at);
  new DataView(out.buffer).setUint32(0, head.length, true);
  out.set(head, 4);
  let to = start;
  for (const p of parts) {
    out.set(p, to);
    to += p.length;
  }
  return out;
}

export function unbind(file: Uint8Array): Map<string, Page> {
  const long = new DataView(file.buffer, file.byteOffset).getUint32(0, true);
  const index = JSON.parse(new TextDecoder().decode(file.subarray(4, 4 + long))) as Record<string, [number, number, number, number]>;
  const start = Math.ceil((4 + long) / 8) * 8;
  const part = (from: number, length: number): Uint8Array => file.subarray(start + from, start + from + length);
  return new Map(Object.entries(index).map(([k, [t, tl, r, rl]]) => [k, { words: part(t, tl), room: part(r, rl) }]));
}

/** Asks for the file, if the page has one. Never fails. */
export function openForetold(): Promise<void> {
  return (asked ??= (async () => {
    const url = mode === 'use' || mode === 'check' ? document.querySelector<HTMLLinkElement>('link#foretold')?.href : undefined;
    if (!url) return;
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      pages = unbind(new Uint8Array(await unpacked(r)));
    } catch (err) {
      console.warn('foretold:', err);
    }
  })());
}

/** Is it there to be read? (While it is being taken down or checked, everything is worked out.) */
export const isForetold = (name: string): boolean => mode === 'use' && pages.has(name);

/** What is `without`, and how it is had again from what was read. */
export interface Rest<T> {
  without: ReadonlySet<string>;
  again: (value: T) => void;
}

function take<T>(name: string, rest?: Rest<T>): T {
  const v = read<T>(opened(pages.get(name)!));
  // (Asked for once in a game: the room can go.)
  if (mode === 'use') pages.delete(name);
  rest?.again(v);
  return v;
}

/** Something worked out: as it is now, before anybody changes it. */
function note<T>(name: string, value: T, rest?: Rest<T>): void {
  if (mode === 'record') {
    if (taken[name]) throw new Error(`Foretold twice: ${name}`);
    taken[name] = write(value, rest?.without);
  } else if (mode === 'check') {
    checked.asked.push(name);
    const page = pages.get(name);
    // (All of it, with what was left out of the file.)
    const [is, was] = [write(value), page ? write(take(name, rest)) : null];
    if (!was || is.text !== was.text || is.room.length !== was.room.length || is.room.some((v, i) => v !== was.room[i])) checked.wrong.push(name);
  }
}

/** What the file has under `name`, or null: for whoever has something else to fetch if it has not. */
export const told = <T>(name: string): T | null => (isForetold(name) ? take<T>(name) : null);

/** `work()`, or what it came to when the game was released. `name` is asked for once in a game. */
export function foretold<T>(name: string, work: () => T, rest?: Rest<T>): T {
  if (isForetold(name)) return take(name, rest);
  const value = work();
  note(name, value, rest);
  return value;
}

/** The same for what is worked out in parts (`breathe.ts`). */
export function* foretoldInParts<T>(name: string, work: () => Generator<void, T>, rest?: Rest<T>): Generator<void, T> {
  if (isForetold(name)) return take(name, rest);
  const value = yield* work();
  note(name, value, rest);
  return value;
}

if (mode === 'record') Object.assign(window, { __foretold: () => bind(taken) });
if (mode === 'check') Object.assign(window, { __foretold: () => ({ ...checked, unasked: [...pages.keys()].filter((k) => !checked.asked.includes(k)) }) });
