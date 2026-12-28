import { type Recipe, at, shapeOf } from './parts';

/** A shape to make on another thread, and the shape as plain numbers. */
export interface ShapeJob {
  id: number;
  recipe: Recipe;
  coarse: number;
}
export interface ShapeDone {
  id: number;
  attributes: { name: string; array: Float32Array | Uint16Array; itemSize: number }[];
  index: Uint32Array | Uint16Array | null;
}

export function makeShape(job: ShapeJob): { done: ShapeDone; transfer: ArrayBuffer[] } {
  const g = at(job.coarse, () => shapeOf(job.recipe));
  const attributes: ShapeDone['attributes'] = [];
  const buffers = new Set<ArrayBuffer>();
  for (const [name, a] of Object.entries(g.attributes)) {
    const array = a.array as Float32Array;
    attributes.push({ name, array, itemSize: a.itemSize });
    buffers.add(array.buffer as ArrayBuffer);
  }
  const index = g.index ? (g.index.array as Uint32Array) : null;
  if (index) buffers.add(index.buffer as ArrayBuffer);
  return { done: { id: job.id, attributes, index }, transfer: [...buffers] };
}
