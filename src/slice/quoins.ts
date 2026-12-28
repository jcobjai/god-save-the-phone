import type { Kit } from './kit';

type Span = readonly [number, number];

/** Long and short side of a stone, its height with its joint, the joint, how far proud of the wall (m). */
const STONE = { long: 0.72, short: 0.44, course: 0.56, joint: 0.03, proud: 0.03 } as const;

/**
 * Step 344: stones at the four corners of a brick box, one on the other, long and short by turns, let into the wall and
 * just proud of it. `skip` leaves a course out (where a band of stone goes round).
 */
export function quoins(k: Kit, box: { x: Span; z: Span; y: Span }, colors: readonly [number, number], skip: (y: number) => boolean = () => false): void {
  const n = Math.max(1, Math.round((box.y[1] - box.y[0]) / STONE.course));
  const each = (box.y[1] - box.y[0]) / n;
  for (const sx of [0, 1] as const)
    for (const sz of [0, 1] as const)
      for (let i = 0; i < n; i++) {
        const y = box.y[0] + i * each;
        if (skip(y)) continue;
        const [w, d] = i % 2 ? [STONE.short, STONE.long] : [STONE.long, STONE.short];
        k.box('portland', box.x[sx] + (sx ? -1 : 1) * (w / 2 - STONE.proud), y, box.z[sz] + (sz ? -1 : 1) * (d / 2 - STONE.proud), w, each - STONE.joint, d, colors[i % 3 ? 0 : 1]);
      }
}
