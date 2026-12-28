import { describe, expect, it } from 'vitest';
import { GFX, SCAFFOLD } from '../src/config';
import type { NavData } from '../src/map/types';
import { crewOf, workwear } from '../src/slice/crew';
import { openBay } from '../src/slice/scaffold';
import { siteCrew } from '../src/slice/site';

// GFX-MAP, step 378: there was nobody on the scaffolding.
const nav = { kerbHeight: 0.14, scaffolds: [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ a: [0, i * 40], b: [9, i * 40], h: 16 })) } as unknown as NavData;
describe('the builders', () => {
  const all = crewOf(nav);
  it('are on every scaffold, on the boards, between the poles', () => {
    expect(all.length).toBeGreaterThanOrEqual(8);
    expect(all.length).toBeLessThanOrEqual(8 * 3);
    for (const s of nav.scaffolds!) expect(all.some((q) => Math.abs(q.at[14]! - s.a[1]) < 3)).toBe(true);
    for (const q of all) {
      const y = q.at[13]! - 0.14;
      const lift = Math.round((y - SCAFFOLD.deck) / SCAFFOLD.lift);
      expect(y).toBeCloseTo(SCAFFOLD.deck + lift * SCAFFOLD.lift - 0.02, 2);
      const z = q.at[14]! - Math.round((q.at[14]! - 1.1) / 40) * 40;
      expect(z).toBeGreaterThan(SCAFFOLD.inner);
      expect(z).toBeLessThan(SCAFFOLD.outer);
    }
  });
  it('are to be seen: where nothing hangs before them, or above all of it', () => {
    const lifts = Math.floor((16 - 0.14 - SCAFFOLD.under - SCAFFOLD.deck) / SCAFFOLD.lift);
    for (const q of all) {
      const i = Math.round((q.at[14]! - 1.1) / 40);
      const j = Math.round((q.at[13]! - 0.12 - SCAFFOLD.deck) / SCAFFOLD.lift);
      expect(j === lifts || openBay(i, Math.floor(q.at[12]! / (9 / 4)), j)).toBe(true);
    }
  });
  it('wear what builders wear, each their own', () => {
    const l = [0, 1, 2, 3].map(workwear);
    for (const o of l) expect(o.torsoTile).toBe('fig_hivis');
    expect(l.every((o) => o.hair === 'hardhat')).toBe(true);
  });
});

// Step 461: nor on the building sites.
describe('the builders of a site', () => {
  const site = { x: 100, z: 50, w: 40, d: 30, u: [0.6, 0.8] };
  const l = siteCrew({ kerbHeight: 0.14, sites: [site], roads: { edges: [{ points: [[100, 90], [140, 90]] }] } } as unknown as NavData);
  it('stand on its top floor, near the edge, where the street sees them', () => {
    const up = l.filter((q) => !q.sit);
    expect(up.length).toBeGreaterThanOrEqual(3);
    for (const q of up) {
      expect(q.at[13]).toBeCloseTo(0.14 + GFX.site.floors * GFX.site.storey, 1);
      const [dx, dz] = [q.at[12]! - site.x, q.at[14]! - site.z];
      const [a, b] = [dx * site.u[0]! + dz * site.u[1]!, -dx * site.u[1]! + dz * site.u[0]!];
      expect(Math.abs(a)).toBeLessThan(site.w / 2 - 1);
      expect(Math.abs(b)).toBeLessThan(site.d / 2 - 1);
    }
    for (const [i, q] of up.entries()) for (const o of up.slice(i + 1)) expect(Math.hypot(q.at[12]! - o.at[12]!, q.at[14]! - o.at[14]!)).toBeGreaterThan(1);
  });
  it('and one is trying the throne, with tea', () => {
    expect(l.filter((q) => q.sit && q.has === 'cup')).toHaveLength(1);
  });
});
