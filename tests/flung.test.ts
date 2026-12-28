import { describe, expect, it } from 'vitest';
import { FLUNG } from '../src/config';
import { Flung, flungAt } from '../src/render/Flung';

// GFX-MAP, step 186: riding into a lamp post was heard and not seen.
describe('what flies off when something is hit', () => {
  const hit = (surface: Parameters<Flung['hit']>[0], heavy = true): Flung => {
    const f = new Flung();
    f.begin(1 / 60);
    f.hit(surface, heavy, 10, 0.8, 20, 0, 9, 0.14);
    f.end();
    return f;
  };
  it('metal gives sparks, stone does not, and a person nothing at all', () => {
    const sparks = (f: Flung): number => f.all().filter((p) => p.hot).length;
    expect(sparks(hit('lamp'))).toBeGreaterThan(8);
    expect(sparks(hit('wall'))).toBe(0);
    expect(hit('wall').thrown).toBeGreaterThan(5);
    expect(hit('ped').thrown).toBe(0);
  });
  it('a hard one more than a light one', () => {
    expect(hit('car').thrown).toBeGreaterThan(hit('car', false).thrown);
  });
  it('they fly up and back from it, fall, bounce lower and lie on the ground, never under it', () => {
    let up = 0;
    for (const p of hit('car').all()) {
      if (p.v[1] > 0) up++;
      let was = flungAt(p, 0)[1];
      expect(was).toBeGreaterThan(0.5);
      let top = 0;
      for (let t = 0.01; t < 4; t += 0.01) {
        const y = flungAt(p, t)[1];
        expect(y).toBeGreaterThanOrEqual(0.14 - 1e-6);
        expect(Math.abs(y - was)).toBeLessThan(0.15);
        if (t > 1.5) top = Math.max(top, y);
        was = y;
      }
      expect(top).toBeLessThan(0.7);
      expect(flungAt(p, 4)[1]).toBeCloseTo(0.14, 2);
    }
    expect(up).toBeGreaterThan(5);
  });
  it('are sent to be drawn though the hit is told between two frames, as the game tells it', () => {
    const f = new Flung();
    f.begin(1 / 60); f.end();
    const sent = (): number => (f.mesh.geometry.getAttribute('aAt') as unknown as { version: number }).version;
    const was = sent();
    f.hit('car', true, 0, 1, 0, 0, 9, 0);
    f.begin(1 / 60); f.end();
    expect(sent()).toBe(was + 1);
    f.begin(1 / 60); f.end();
    expect(sent()).toBe(was + 1);
  });
  it('are kept to a number', () => {
    const f = new Flung();
    for (let i = 0; i < 60; i++) { f.begin(1 / 60); f.hit('car', true, 0, 1, 0, 0, 9, 0); f.end(); }
    expect(f.all().length).toBeLessThanOrEqual(FLUNG.most);
  });
});
