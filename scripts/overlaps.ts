/** Report geometry that will flicker in the baked city: `npm run overlaps`. */
import { findOverlaps } from './lib/overlaps';
import { CITY_GLB_PATH } from './lib/paths';

for (const [prefix, gap, min] of [['bld_', 0.015, 0.3], ['mrk_', 0.004, 0.05], ['gnd_', 0.004, 0.2], ['lmk_', 0.01, 0.3]] as const) {
  const found = findOverlaps(CITY_GLB_PATH, prefix, gap, min);
  const walls = found.filter((o) => Math.abs(o.normal[1]) < 0.5);
  const total = (l: typeof found): string => l.reduce((s, o) => s + o.area, 0).toFixed(0);
  console.log(`${prefix}: ${found.length} overlapping pairs, ${total(found)} m2 (${walls.length} on walls, ${total(walls)} m2)`);
  const kinds = new Map<string, number>();
  for (const o of found) kinds.set([...o.tiles].sort().join(' / '), (kinds.get([...o.tiles].sort().join(' / ')) ?? 0) + o.area);
  for (const [k, a] of [...kinds].sort((x, y) => y[1] - x[1]).slice(0, 12)) console.log(`   ${a.toFixed(0).padStart(6)} m2  ${k}`);
  for (const o of found.slice(0, 6)) console.log(`   e.g. ${o.area.toFixed(1)} m2 at (${o.at.map((v) => v.toFixed(1)).join(', ')}) ${o.tiles.join(' / ')} gap ${(o.gap * 1000).toFixed(1)} mm`);
}
