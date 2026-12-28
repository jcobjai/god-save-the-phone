/** Overlapping OSM extracts as one: what is in more than one is taken once, as the first has it. */
export function joinExtracts<T extends { type: string; id: number }>(extracts: readonly (readonly T[])[]): T[] {
  const seen = new Map<string, T>();
  for (const e of extracts) for (const el of e) if (!seen.has(`${el.type}/${el.id}`)) seen.set(`${el.type}/${el.id}`, el);
  return [...seen.values()];
}
