import * as THREE from 'three';
import { giveBack } from '../core/giveBack';

/** How many corners back a repeat is looked for: a quad is two triangles with two corners in common, one after the other. */
const BACK = 6;

/** MOBILE: the same triangles, with corners that repeat close by kept once. In place; what is one to an instance stays as it is. */
export function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const names = Object.keys(g.attributes).filter((n) => !(g.attributes[n] instanceof THREE.InstancedBufferAttribute));
  const from = names.map((n) => g.attributes[n] as THREE.BufferAttribute);
  if (g.index || from.some((a) => a instanceof THREE.InterleavedBufferAttribute)) return g;
  const count = g.attributes.position!.count;
  const kept = new Uint32Array(count);
  const index = new Uint32Array(count);
  let n = 0;
  for (let v = 0; v < count; v++) {
    let same = -1;
    for (let k = n - 1; k >= Math.max(0, n - BACK) && same < 0; k--) {
      const w = kept[k]!;
      if (from.every(({ array, itemSize }) => {
        for (let c = 0; c < itemSize; c++) if (array[v * itemSize + c] !== array[w * itemSize + c]) return false;
        return true;
      })) same = k;
    }
    if (same < 0) kept[(same = n++)] = v;
    index[v] = same;
  }
  names.forEach((name, i) => {
    const { array, itemSize, normalized } = from[i]!;
    const out = new (array.constructor as Float32ArrayConstructor)(n * itemSize);
    for (let v = 0; v < n; v++) for (let c = 0; c < itemSize; c++) out[v * itemSize + c] = array[kept[v]! * itemSize + c]!;
    g.setAttribute(name, new THREE.BufferAttribute(out, itemSize, normalized));
  });
  g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(index) : index, 1));
  giveBack(kept, n < 65536 ? index : null);
  return g;
}

/**
 * MOBILE (D-053): street furniture in less than half the room: `indexed`, and normals and colours (never above 1 here) in a
 * byte each. In place; places and pictures stay as exact as they were.
 */
export function packGeometry(g: THREE.BufferGeometry): THREE.BufferGeometry {
  if (g.index || Object.values(g.attributes).some((a) => a instanceof THREE.InterleavedBufferAttribute)) return g;
  indexed(g);
  for (const name of ['normal', 'color']) {
    const a = g.attributes[name];
    if (!(a?.array instanceof Float32Array) || a.itemSize !== 3) continue;
    // (Four to a corner: cards want each one to start on a fourth byte.)
    const signed = name === 'normal';
    const out = signed ? new Int8Array(a.count * 4) : new Uint8Array(a.count * 4);
    const most = signed ? 127 : 255;
    for (let v = 0; v < a.count; v++) {
      for (let c = 0; c < 3; c++) out[v * 4 + c] = Math.round(Math.max(signed ? -1 : 0, Math.min(1, a.array[v * 3 + c]!)) * most);
      out[v * 4 + 3] = most;
    }
    g.setAttribute(name, new THREE.BufferAttribute(out, 4, true));
    // (`indexed` made it, and nobody else has it.)
    giveBack(a.array);
  }
  return g;
}
