import { describe, expect, it } from 'vitest';
import { LITTER } from '../src/config';
import { Litter } from '../src/render/Litter';

// GFX-MAP, step 188: under plane trees, after rain, between shops, there was not one leaf nor scrap on the ground.
const KERB = 0.14;
const flat = (x: number): number => (x > 0 ? KERB : 0);
const still = { ...LITTER, gust: { ...LITTER.gust, every: 1e9 } };
const run = (l: Litter, n: number, x = 0, z = 0, each = (_i: number): void => undefined): void => {
  for (let i = 0; i < n; i++) { l.begin(1 / 60, x, z); each(i); l.end(); }
};
describe('leaves and scraps on the ground', () => {
  it('lie on it, road or pavement, and stay where they are', () => {
    const l = new Litter(flat, still);
    run(l, 2);
    const was = l.all();
    expect(was.length).toBeGreaterThan(40);
    for (const p of was) expect(p.y).toBeCloseTo(flat(p.x), 5);
    run(l, 120);
    expect(l.all()).toEqual(was);
  });
  it('gather in the gutter where there is one near', () => {
    const l = new Litter(flat, still);
    run(l, 1);
    const near = l.all().filter((p) => Math.abs(p.x) < 3);
    const gutter = near.filter((p) => p.x <= 0 && p.x > -0.75);
    expect(gutter.length).toBeGreaterThan(near.length * 0.5);
  });
  it('are where they were when one comes back', () => {
    const l = new Litter(flat, still);
    run(l, 1);
    const was = l.all();
    run(l, 1, 400, 90);
    expect(l.all()).not.toEqual(was);
    run(l, 1);
    expect(l.all()).toEqual(was);
  });
  it('fly up behind what passes fast, land further on, and nobody walking moves them', () => {
    const l = new Litter(flat, still);
    run(l, 1);
    const was = l.all();
    const pass = (speed: number): void => run(l, 60, 0, 0, (i) => l.stir(2, 12 - (speed * i) / 60, 0, -speed, 1.4));
    pass(1.4);
    expect(l.all()).toEqual(was);
    let high = 0;
    run(l, 100, 0, 0, (i) => { l.stir(-0.8, 12 - (12 * i) / 60, 0, -12, 1.4); for (const p of l.all()) high = Math.max(high, p.y); });
    expect(high).toBeGreaterThan(KERB + 0.25);
    expect(high).toBeLessThan(2.2);
    run(l, 400);
    const now = l.all();
    const moved = now.filter((p, i) => Math.hypot(p.x - was[i]!.x, p.z - was[i]!.z) > 0.2);
    expect(moved.length).toBeGreaterThan(0);
    expect(moved.length).toBeLessThan(now.length / 2);
    for (const p of now) expect(p.y).toBeCloseTo(flat(p.x), 5);
    expect(moved.filter((p) => p.z < was[now.indexOf(p)]!.z).length).toBeGreaterThan(moved.length / 2);
  });
  it('cost nothing to draw again while they lie still', () => {
    const l = new Litter(flat, still);
    run(l, 2);
    const was = l.mesh.instanceMatrix.version;
    run(l, 60);
    expect(l.mesh.instanceMatrix.version).toBe(was);
  });
  it('a gust lifts one now and then', () => {
    const l = new Litter(flat);
    run(l, 1);
    const was = l.all();
    run(l, 60 * 20);
    expect(l.all()).not.toEqual(was);
  });
  it('come from the trees: thick under one, thin without, and one falls now and then', () => {
    const tree = { x: 6, z: -4 };
    const near = (l: Litter): number => l.all().filter((p) => Math.hypot(p.x - tree.x, p.z - tree.z) < 9).length;
    const bare = new Litter(flat, still, []);
    const under = new Litter(flat, still, [tree]);
    run(bare, 1);
    run(under, 1);
    expect(near(under)).toBeGreaterThan(near(bare) * 1.3);
    // Wherever the tree is: not only where a drift happens to lie.
    for (let k = 0; k < 12; k++) {
      const t = { x: (k % 4) * 9 - 14, z: Math.floor(k / 4) * 9 - 9 };
      const l = new Litter(flat, still, [t]);
      run(l, 1);
      expect(l.all().filter((p) => Math.hypot(p.x - t.x, p.z - t.z) < 6).length, `tree ${k}`).toBeGreaterThan(45);
    }
    // On the pavement it stands in, not only down in the gutter by it.
    const street = new Litter((x) => (x > 0 ? 0.14 : 0), still, [{ x: 2, z: 0 }]);
    run(street, 1);
    const by = street.all().filter((p) => Math.hypot(p.x - 2, p.z) < 7);
    expect(by.filter((p) => p.x > 0.7).length).toBeGreaterThan(30);
    expect(by.filter((p) => p.x < 0).length).toBeGreaterThan(20);
    let high = 0;
    run(under, 60 * 10, 0, 0, () => { for (const p of under.all()) high = Math.max(high, p.y); });
    expect(high).toBeGreaterThan(3);
    let down = 0;
    run(bare, 60 * 10, 0, 0, () => { for (const p of bare.all()) down = Math.max(down, p.y); });
    expect(down).toBeLessThan(0.2);
  });
});
