import * as THREE from 'three';
import { giveBack } from '../core/giveBack';
import { dissolveWhole } from '../render/dissolve';
import type { Packed } from './kit';

/**
 * GFX-MAP, step 145: the fronts near the rider are some 18 million points, and at 60 bytes a point, kept both here and on the
 * graphics card, they were over a gigabyte twice over: half of what a page may have at all. Which way a face looks, its colour
 * and `aSurf` need nothing like a float each (`slim`: 40 bytes a point; done by the worker that made them), and once the
 * graphics card has them nobody reads them here again (`spend`).
 */
const { toHalfFloat } = THREE.DataUtils;

/** Four half floats a point from `size` floats a point. Most points are like the one before, so that is looked at first. */
function halves(from: Float32Array, size: 3 | 4): Uint16Array {
  const n = from.length / size;
  const out = new Uint16Array(n * 4);
  const last = [NaN, NaN, NaN, NaN];
  const as = [0, 0, 0, 0];
  for (let i = 0; i < n; i++)
    for (let c = 0; c < size; c++) {
      const v = from[i * size + c]!;
      if (v !== last[c]) {
        last[c] = v;
        as[c] = toHalfFloat(v);
      }
      out[i * 4 + c] = as[c]!;
    }
  return out;
}

/** Which way each point faces, in a byte a number (four to a point). */
function bytes(from: Float32Array): Int8Array {
  const n = from.length / 3;
  const out = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(from[i * 3 + c]! * 127);
  return out;
}

/** The same numbers in less room. */
export function slim(p: Packed): Packed {
  if (!(p.normal instanceof Float32Array)) return p;
  return { ...p, normal: bytes(p.normal), color: halves(p.color as Float32Array, 3), surf: p.surf && halves(p.surf as Float32Array, 4) };
}

/** MOBILE (D-057): what `make` makes of it, and the room of whatever it did not take over given back: only for what nobody else has. */
export function madeOver(p: Packed, make: (p: Packed) => Packed): Packed {
  const out = make(p);
  const kept = new Set<unknown>(Object.values(out));
  giveBack(...[p.position, p.normal, p.uv, p.color, p.surf].filter((a) => !kept.has(a)));
  return out;
}

/** MOBILE: the same for a geometry already made: what of it is still in floats. (Its places and its picture's stay exact.) */
export function thin(g: THREE.BufferGeometry): void {
  const floats = (n: string, size: number): Float32Array | null => {
    const a = g.attributes[n];
    return a && !(a instanceof THREE.InterleavedBufferAttribute) && !(a instanceof THREE.InstancedBufferAttribute) && a.itemSize === size && a.array instanceof Float32Array ? a.array : null;
  };
  const normal = floats('normal', 3);
  if (normal) g.setAttribute('normal', numbers(bytes(normal), 3));
  const color = floats('color', 3);
  if (color) g.setAttribute('color', numbers(halves(color, 3), 3));
  const surf = floats('aSurf', 4);
  if (surf) g.setAttribute('aSurf', numbers(halves(surf, 4), 4));
}

/** How many corners back a repeat is looked for. */
const BACK = 6;
/** MOBILE: `slim` numbers with corners that repeat close by kept once, and the order they are drawn in. */
export function joined(p: Packed): Packed {
  if (p.normal instanceof Float32Array || p.index) return p;
  const count = p.position.length / 3;
  // (A word a corner at a time: the numbers are looked at as they lie, four bytes together.)
  const words = (a: Float32Array | Int8Array | Uint16Array): { from: Uint32Array; size: number } => ({ from: new Uint32Array(a.buffer, a.byteOffset, a.byteLength / 4), size: a.byteLength / 4 / count });
  const all = [words(p.position), words(p.uv), words(p.normal), words(p.color), ...(p.surf ? [words(p.surf)] : [])];
  const kept = new Uint32Array(count);
  const index = new Uint32Array(count);
  let n = 0;
  const same = (v: number, w: number): boolean => {
    for (const { from, size } of all) for (let c = 0; c < size; c++) if (from[v * size + c] !== from[w * size + c]) return false;
    return true;
  };
  for (let v = 0; v < count; v++) {
    let at = -1;
    for (let k = n - 1; k >= Math.max(0, n - BACK) && at < 0; k--) if (same(v, kept[k]!)) at = k;
    if (at < 0) kept[(at = n++)] = v;
    index[v] = at;
  }
  const few = <A extends Float32Array | Int8Array | Uint16Array>(a: A): A => {
    const { from, size } = words(a);
    const out = new Uint32Array(n * size);
    for (let v = 0; v < n; v++) for (let c = 0; c < size; c++) out[v * size + c] = from[kept[v]! * size + c]!;
    return new (a.constructor as new (b: ArrayBuffer) => A)(out.buffer);
  };
  return { ...p, position: few(p.position), uv: few(p.uv), normal: few(p.normal as Int8Array), color: few(p.color as Uint16Array), surf: p.surf && few(p.surf as Uint16Array), index: n < 65536 ? Uint16Array.from(index) : index };
}

/** `size` numbers a point for the graphics card, whichever way they are kept. */
export function numbers(a: Float32Array | Int8Array | Uint16Array, size: number): THREE.BufferAttribute | THREE.InterleavedBufferAttribute {
  if (a instanceof Float32Array) return new THREE.BufferAttribute(a, size);
  // Four to a point, so that each begins on a whole word; the shader is given as many as it asks for.
  const four = new THREE.InterleavedBuffer(a, 4);
  // (What three looks for to read them as half floats.)
  if (a instanceof Uint16Array) (four as THREE.InterleavedBuffer & { isFloat16BufferAttribute?: boolean }).isFloat16BufferAttribute = true;
  return new THREE.InterleavedBufferAttribute(four, size, 0, a instanceof Int8Array);
}

/**
 * Let go of a geometry's numbers as soon as the graphics card has them. Only for what can be made again: should the card
 * lose everything, there is nothing here to give it (`Town.anew`).
 */
export function spend(g: THREE.BufferGeometry): void {
  spending.add(g);
  for (const a of Object.values(g.attributes)) {
    if (a instanceof THREE.InstancedBufferAttribute) continue;
    const held = a instanceof THREE.InterleavedBufferAttribute ? a.data : (a as THREE.BufferAttribute);
    held.onUpload(() => {
      const was = held.array;
      held.array = new (was.constructor as new (n: number) => Float32Array)(0);
      giveBack(was as Float32Array);
    });
  }
}

/** Every geometry that lets go of its numbers once the card has them. */
const spending = new WeakSet<THREE.BufferGeometry>();
export const willSpend = (g: THREE.BufferGeometry): boolean => spending.has(g);

/** MOBILE: and the order its corners are drawn in, for what is never drawn as anything less than it is now. */
export function spendOrder(g: THREE.BufferGeometry): void {
  const held = g.index;
  held?.onUpload(() => {
    const was = held.array;
    held.array = new (was.constructor as new (n: number) => Uint32Array)(0);
    giveBack(was as Uint32Array);
  });
}

/** A geometry of a block's that is thrown away: off the card, and the room of what the card never had. */
export function free(g: THREE.BufferGeometry): void {
  g.dispose();
  for (const a of Object.values(g.attributes)) if (!(a instanceof THREE.InstancedBufferAttribute)) giveBack((a instanceof THREE.InterleavedBufferAttribute ? a.data.array : (a as THREE.BufferAttribute).array) as Float32Array);
}

/** The same for a stack of pictures; what is returned makes it again (`make`) after the card has lost it. */
export function spendPicture(t: THREE.DataArrayTexture, make: () => Uint8Array): () => void {
  const image = t.image as { data: Uint8Array | null };
  t.onUpdate = () => {
    giveBack(image.data);
    image.data = null;
  };
  return () => {
    image.data = make();
    t.needsUpdate = true;
  };
}

/**
 * Meshes that have `spend`t their numbers and must have them again: from now they are not drawn, and what is returned
 * gives them those of `from` (the same meshes made anew, in the same order).
 */
export function refill(meshes: readonly THREE.Mesh[]): (from: readonly THREE.Mesh[]) => void {
  for (const m of meshes) m.geometry.setDrawRange(0, 0);
  return (from) => {
    meshes.forEach((m, i) => {
      const was = m.geometry;
      m.geometry = dissolveWhole(from[i]!.geometry);
      m.geometry.setAttribute('aDissolve', was.getAttribute('aDissolve'));
      spend(m.geometry);
      was.dispose();
    });
  };
}
