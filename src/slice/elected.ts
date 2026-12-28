/**
 * GFX-MAP, step 751: what a wall is made of, from what the old picture shows there: a vote for each of its triangles. Those asked first
 * count first, and the next only if they say nothing: the whole wall for a piece of one, the piece, its house; yellow brick if nobody does.
 */
export function elected(ballots: Iterable<ReadonlyMap<string, number>>): string {
  for (const b of ballots) {
    const [first] = [...b].sort((p, q) => q[1] - p[1]);
    if (first) return first[0];
  }
  return 'stock';
}
