import * as THREE from 'three';
import { giveBack } from '../core/giveBack';
import { spend, spendOrder, thin } from '../slice/slim';
import { indexed } from './pack';

/**
 * MOBILE (D-054): what is built once and then only drawn, in as little room as it will go: corners that repeat kept once, which
 * way it faces and its colour in less than a float each (as the town's fronts are, `slim.ts`), and nothing kept here once the
 * graphics card has it. Not for anything whose points change, nor for a computer: a phone that loses its picture starts again.
 * What it was made of is given back at once, unless it `shares` that with something else (the mirror's streets are the city's own): then it
 * is first given its own (D-057: two houses lost their walls' places with their shadows', and none of either could be put away).
 */
export function lean(root: THREE.Object3D, shares = false): void {
  const done = new Set<THREE.BufferGeometry>();
  const old = new Set<ArrayBufferView>();
  if (shares) apart(root);
  root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (!g || done.has(g) || !(o as THREE.Mesh).isMesh || (o as THREE.BatchedMesh).isBatchedMesh || !g.attributes.position) return;
    done.add(g);
    // (A brake light is lit by writing its colours again: `stopLamp`.)
    if (o.name === 'slice_taillamp') return;
    if (Object.values(g.attributes).some((a) => !(a instanceof THREE.InterleavedBufferAttribute) && (a as THREE.BufferAttribute).usage !== THREE.StaticDrawUsage && !(a instanceof THREE.InstancedBufferAttribute))) return;
    if (!g.boundingSphere) g.computeBoundingSphere();
    for (const a of lists(g)) old.add(a);
    indexed(g);
    for (const a of lists(g)) old.add(a);
    thin(g);
    for (const a of lists(g)) old.delete(a);
    spend(g);
    spendOrder(g);
  });
  if (shares) return;
  let top = root;
  while (top.parent) top = top.parent;
  for (const from of new Set([top, root])) from.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (g?.attributes) for (const a of lists(g)) old.delete(a);
  });
  giveBack(...old);
}

/** Give what is under `root` its own copy of every list that anything else in the scene is drawn from as well. */
function apart(root: THREE.Object3D): void {
  type Any = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
  const users = new Map<Any, THREE.BufferGeometry>();
  const shared = new Set<Any>();
  let top = root;
  while (top.parent) top = top.parent;
  const each = (from: THREE.Object3D, tell: (g: THREE.BufferGeometry) => void): void => from.traverse((o) => {
    const g = (o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined;
    if (g?.attributes) tell(g);
  });
  for (const from of new Set([top, root])) each(from, (g) => {
    for (const a of [...Object.values(g.attributes), ...(g.index ? [g.index] : [])]) {
      if ((users.get(a) ?? g) !== g) shared.add(a);
      else users.set(a, g);
    }
  });
  each(root, (g) => {
    for (const [n, a] of Object.entries(g.attributes)) if (shared.has(a)) g.setAttribute(n, copy(a));
    if (g.index && shared.has(g.index)) g.setIndex(copy(g.index));
  });
}

/** The same numbers as they lie, in a list of their own. */
function copy(a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): THREE.BufferAttribute {
  const laid = a instanceof THREE.InterleavedBufferAttribute;
  const [from, stride, at] = laid ? [a.data.array, a.data.stride, a.offset] : [a.array, a.itemSize, 0];
  const out = new (from.constructor as Float32ArrayConstructor)(a.count * a.itemSize);
  for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) out[i * a.itemSize + c] = from[i * stride + at + c]!;
  const own = new THREE.BufferAttribute(out, a.itemSize, a.normalized);
  if (!laid) own.gpuType = a.gpuType;
  return own;
}

/** Every list of numbers a geometry is made of. */
function lists(g: THREE.BufferGeometry): ArrayBufferView[] {
  return [...Object.values(g.attributes), ...(g.index ? [g.index] : [])].map((a) => (a instanceof THREE.InterleavedBufferAttribute ? a.data.array : (a as THREE.BufferAttribute).array) as Float32Array);
}
