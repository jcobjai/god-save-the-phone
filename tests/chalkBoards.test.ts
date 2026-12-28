import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SAYS, chalkOf, withChalk } from '../src/map/chalkBoards';
import { toSeg } from '../src/map/backStreets';
import type { NavData } from '../src/map/types';
import { MODELS, fineKey } from '../src/slice/props';

// GFX-MAP, step 531: 321 boards stood on the pavements of the two maps and every one of them said LUNCH: before a tattooist, a bank, a row of houses.
describe('the chalk boards on the pavement', () => {
  for (const s of ['']) {
    const nav = JSON.parse(readFileSync(`public/assets/map/${s}nav.json`, 'utf8')) as NavData;
    const boards = withChalk(nav).props.filter((p) => p.type === 'aboard');
    it(`${s || 'soho'}: each stands by a shop, and says what that shop would`, () => {
      expect(boards.length).toBeGreaterThan(80);
      for (const b of boards) {
        const near = nav.shops!.map((q) => ({ d: toSeg(b.x, b.z, q[0], q[1], q[2], q[3]), t: q[4] })).sort((p, q) => p.d - q.d)[0]!;
        expect(near.d).toBeLessThan(7);
        expect(SAYS[b.s! - 1]!.of).toContain(near.t);
      }
    });
    it(`${s || 'soho'}: no words on more than a fifth of them, and nothing else is touched`, () => {
      const said = new Map<number, number>();
      for (const b of boards) said.set(b.s!, (said.get(b.s!) ?? 0) + 1);
      expect(said.size).toBeGreaterThan(10);
      expect(Math.max(...said.values())).toBeLessThan(boards.length / 5);
      expect(withChalk(nav).props.filter((p) => p.type !== 'aboard')).toEqual(nav.props.filter((p) => p.type !== 'aboard'));
    });
  }
  it('has a model for each, and lines that fit', () => {
    SAYS.forEach((q, i) => {
      expect(MODELS[fineKey({ type: 'aboard', x: 0, z: 0, s: i + 1 })]).toBeTypeOf('function');
      expect(q.head.length).toBeLessThanOrEqual(9);
      expect(q.lines.length).toBeLessThanOrEqual(4);
      for (const l of q.lines) expect(l.length, l).toBeLessThanOrEqual(17);
    });
    expect(chalkOf('bank', 0, 0)).toBe(0);
  });
});
