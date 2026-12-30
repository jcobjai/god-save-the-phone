import * as THREE from 'three';

/**
 * LOAD (D-060): what was worked out, as numbers and words to be put in a file, and back: whatever is made of plain objects, lists,
 * maps, sets, typed arrays and three's vectors. What is one thing in two places is one thing again, rings of it included.
 * Anything else (a function, a class of our own) is refused: it could not come back as it was.
 *
 * It is JSON, which a browser reads faster than anything written by hand, with what that cannot say behind a mark.
 */
export interface Written {
  text: string;
  /** The typed arrays, one after another, each from a multiple of 8. */
  room: Uint8Array;
}

const MARK = '\u0001';
const LISTS = { Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array };
type List = InstanceType<(typeof LISTS)[keyof typeof LISTS]>;
/** Classes that are nothing but their numbers. */
const NUMBERS = {
  V2: [THREE.Vector2, (v: THREE.Vector2) => v.toArray(), (n: number[]) => new THREE.Vector2(...n)],
  V3: [THREE.Vector3, (v: THREE.Vector3) => v.toArray(), (n: number[]) => new THREE.Vector3(...n)],
  M4: [THREE.Matrix4, (v: THREE.Matrix4) => [...v.elements], (n: number[]) => new THREE.Matrix4().fromArray(n)],
} as const;
type Plain = Record<string, unknown>;

const isPlain = (v: object): boolean => Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype;
const isList = (v: object): v is List => ArrayBuffer.isView(v) && v.constructor.name in LISTS;
const kindOf = (v: object): keyof typeof NUMBERS | null => (Object.keys(NUMBERS) as (keyof typeof NUMBERS)[]).find((k) => Object.getPrototypeOf(v) === NUMBERS[k][0].prototype) ?? null;

/** `without`: names of what is left out wherever it is (and is `undefined` when read): what can be had again from the rest. */
export function write(value: unknown, without: ReadonlySet<string> = new Set()): Written {
  // What is met twice is written once. (With a list of its own to go by: a street of fronts, each beside the next, is deep.)
  const met = new Map<object, number>();
  const todo: unknown[] = [value];
  while (todo.length) {
    const v = todo.pop();
    if (typeof v !== 'object' || v === null) continue;
    const n = met.get(v) ?? 0;
    met.set(v, n + 1);
    if (n || isList(v) || kindOf(v)) continue;
    if (v instanceof Map) for (const [k, q] of v) todo.push(k, q);
    else if (v instanceof Set) todo.push(...v);
    else if (Array.isArray(v)) for (const q of v) todo.push(q);
    else for (const k of Object.keys(v)) if (!without.has(k)) todo.push((v as Plain)[k]);
  }
  const place = new Map<object, number>();
  const shared: object[] = [];
  const lists: List[] = [];
  let long = 0;
  const say = (v: unknown, at: string): unknown => {
    if (v === undefined) return `${MARK}u`;
    if (typeof v === 'number') return Number.isFinite(v) && !Object.is(v, -0) ? v : `${MARK}n${Object.is(v, -0) ? '-0' : v}`;
    if (typeof v === 'string' && v.startsWith(MARK)) throw new Error(`Cannot write ${at}: it starts with the mark`);
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v !== 'object') throw new Error(`Cannot write ${at}: a ${typeof v}`);
    if (met.get(v)! < 2) return whole(v, at);
    let i = place.get(v);
    if (i === undefined) place.set(v, (i = shared.push(v) - 1));
    return `${MARK}r${i}`;
  };
  const whole = (v: object, at: string): unknown => {
    if (v instanceof Map) return { [MARK]: 'map', v: [...v].flatMap(([k, q], i) => [say(k, `${at} key ${i}`), say(q, `${at}(${typeof k === 'object' ? i : String(k)})`)]) };
    if (v instanceof Set) return { [MARK]: 'set', v: [...v].map((q, i) => say(q, `${at}{${i}}`)) };
    if (isList(v)) {
      lists.push(v);
      const from = long;
      long += Math.ceil(v.byteLength / 8) * 8;
      return { [MARK]: v.constructor.name, v: [from, v.length] };
    }
    const kind = kindOf(v);
    if (kind) return { [MARK]: kind, v: (NUMBERS[kind][1] as (q: object) => number[])(v).map((q) => say(q, at)) };
    if (Array.isArray(v)) return Array.from(v, (q, i) => say(q, `${at}[${i}]`));
    if (!isPlain(v)) throw new Error(`Cannot write ${at}: a ${v.constructor?.name ?? 'thing without a class'}`);
    return Object.fromEntries(Object.entries(v).map(([k, q]) => [k, without.has(k) ? `${MARK}u` : say(q, `${at}.${k}`)]));
  };
  const root = say(value, 'it');
  const all: unknown[] = [];
  for (let i = 0; i < shared.length; i++) all.push(whole(shared[i]!, `shared ${i}`));
  const room = new Uint8Array(long);
  let to = 0;
  for (const l of lists) {
    room.set(new Uint8Array(l.buffer, l.byteOffset, l.byteLength), to);
    to += Math.ceil(l.byteLength / 8) * 8;
  }
  return { text: JSON.stringify({ all, root }), room };
}

/** What `write` was given. The typed arrays are copies: `room` can go. */
export function read<T>({ text, room }: Written): T {
  const { all, root } = JSON.parse(text) as { all: unknown[]; root: unknown };
  if (!text.includes('\\u0001')) return root as T;
  const things: unknown[] = [];
  const later: (() => void)[] = [];
  /** A thing whose own things may still be to come. */
  const made = (v: Plain): unknown => {
    const [kind, q] = [v[MARK] as string, v.v as unknown[]];
    if (kind === 'map') {
      const m = new Map<unknown, unknown>();
      later.push(() => {
        for (let i = 0; i < q.length; i += 2) m.set(heard(q[i]), heard(q[i + 1]));
      });
      return m;
    }
    if (kind === 'set') {
      const s = new Set<unknown>();
      later.push(() => {
        for (const o of q) s.add(heard(o));
      });
      return s;
    }
    if (kind in LISTS) {
      const List = LISTS[kind as keyof typeof LISTS];
      const [from, length] = q as [number, number];
      return new List(room.slice(from, from + length * List.BYTES_PER_ELEMENT).buffer);
    }
    return NUMBERS[kind as keyof typeof NUMBERS][2](q.map(heard) as number[]);
  };
  const heard = (v: unknown): unknown => {
    if (typeof v === 'string') return v.charCodeAt(0) !== 1 ? v : v[1] === 'u' ? undefined : v[1] === 'r' ? things[Number(v.slice(2))] : Number(v.slice(2));
    if (typeof v !== 'object' || v === null) return v;
    if (MARK in v) return made(v as Plain);
    fill(v);
    return v;
  };
  /** An object or a list as it was parsed, with its marks made good where they stand. */
  const fill = (v: object): void => {
    if (Array.isArray(v)) {
      for (let i = 0; i < v.length; i++) if (typeof v[i] !== 'number') v[i] = heard(v[i]);
    } else for (const k in v) if (typeof (v as Plain)[k] !== 'number') (v as Plain)[k] = heard((v as Plain)[k]);
  };
  for (const v of all) things.push(MARK in (v as object) ? made(v as Plain) : v);
  for (const v of all) if (!(MARK in (v as object))) fill(v as object);
  const out = heard(root);
  // (Filling one may find another.)
  for (let i = 0; i < later.length; i++) later[i]!();
  return out as T;
}
