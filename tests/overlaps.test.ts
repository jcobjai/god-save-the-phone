import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { findOverlaps } from '../scripts/lib/overlaps';
import { STAGE } from '../src/map/stage';

const GLB = `public/${STAGE.mapDir}/city.glb`;
const area = (l: { area: number }[]): number => l.reduce((s, o) => s + o.area, 0);

/** Two same-facing faces in one plane flicker as the camera moves. Run `npm run overlaps` to see where they are. */
describe.skipIf(!existsSync(GLB))('baked city has no flickering faces', () => {
  it('draws no wall or roof twice', () => {
    const found = findOverlaps(GLB, 'bld_', 0.015, 0.3);
    expect(Math.max(0, ...found.map((o) => o.area))).toBeLessThan(6);
    expect(area(found)).toBeLessThan(200);
  }, 30_000);
  it('paints no marking over another', () => {
    expect(area(findOverlaps(GLB, 'mrk_', 0.004, 0.05))).toBeLessThan(3);
  });
});
