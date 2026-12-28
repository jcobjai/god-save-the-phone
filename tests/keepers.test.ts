import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { type Standing, idle, indoors, onAnotherJob, reserved, seat, swap } from '../src/slice/keepers';

const at = (x: number, z: number): Standing => ({ at: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, 0, z, 1], shirt: 0, apron: 0, sit: false });
const none = (n: number): (Standing | null)[] => Array.from({ length: n }, () => null);

describe('who is in the shops (GFX-MAP, step 89)', () => {
  const row = Array.from({ length: 10 }, (_, i) => at(i * 4, 0));
  it('the nearest, as many as there are people for, and nobody beyond the reach', () => {
    expect(new Set(seat(row, none(3), 0, 0, 30, 2))).toEqual(new Set(row.slice(0, 3)));
    expect(seat(row, none(6), 0, 0, 9, 2).filter(Boolean)).toHaveLength(3);
  });
  it('nobody in a shop is changed for somebody else while they are still among the nearest', () => {
    let held = seat(row, none(4), 0, 0, 30, 2);
    for (let x = 0; x < 20; x += 0.5) {
      const next = seat(row, held, x, 0, 30, 2);
      const kept = next.filter((q) => q && held.includes(q));
      for (const q of kept) expect(next.indexOf(q)).toBe(held.indexOf(q));
      held = next;
    }
  });
  it('two as near as each other do not take turns', () => {
    const two = [at(-5, 0), at(5, 0)];
    const held = seat(two, none(1), -0.2, 0, 30, 2);
    expect(held[0]).toBe(two[0]);
    expect(seat(two, held, 0.3, 0, 30, 2)[0]).toBe(two[0]);
    expect(seat(two, held, 3, 0, 30, 2)[0]).toBe(two[1]);
  });
  it('nobody whose dress may mean they would not be there stands in a pub or a tattooist\'s (step 595); the place stays empty if there is nobody else', () => {
    const shut = [false, true, true];
    const bar = [{ ...at(0, 0), wary: true }, at(4, 0), { ...at(8, 0), wary: true }];
    const s = seat(bar, none(3), 0, 0, 30, 2, (i) => shut[i]!);
    expect(s[1]?.wary).toBeUndefined();
    expect(s[2]?.wary).toBeUndefined();
    expect(s[0]?.wary).toBe(true);
    expect(s[1] ?? s[2]).toBe(bar[1]);
    const all = Array.from({ length: GFX.keepers.most }, (_, i) => indoors(i, 0, false));
    const n = all.filter(reserved).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(all.length / 2);
    for (const o of all) if (o.hair === 'hijab' || o.recipe === 'thobe') expect(reserved(o)).toBe(true);
  });
  it('nobody in a high-visibility vest or a rider\'s jacket serves in a shop (step 606): they may well be buying something', () => {
    const [clerk, buyer] = [{ ...at(0, 0), apron: 0x20463a }, at(4, 0)];
    const dressed = (i: number) => i === 0;
    const s = seat([clerk, buyer], none(2), 0, 0, 30, 2, () => false, dressed);
    expect(s[1]).toBe(clerk);
    expect(s[0]).toBe(buyer);
    expect(seat([clerk], none(1), 0, 0, 30, 2, () => false, dressed)[0]).toBeNull();
    expect(seat([clerk], [clerk], 0, 0, 30, 2, () => false, dressed)[0]).toBeNull();
    const all = Array.from({ length: GFX.keepers.most }, (_, i) => indoors(i, 0, false));
    const n = all.filter(onAnotherJob).length;
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(all.length / 5);
    for (const o of all) if (o.recipe === 'builder') expect(onAnotherJob(o)).toBe(true);
  });
  it('one whose shop has gone is not kept', () => {
    const held = seat(row, none(2), 0, 0, 30, 2);
    expect(seat(row.slice(5), held, 0, 0, 30, 2).every((q) => q === null || row.indexOf(q) >= 5)).toBe(true);
  });
  it('people never share a place', () => {
    const s = seat(row, none(20), 10, 3, 60, 2).filter(Boolean);
    expect(new Set(s).size).toBe(10);
  });
});

// GFX-MAP, step 102: they stood like dummies, and came and went in one frame.
describe('what they do there', () => {
  const kinds = [[true, false], [false, false], [false, true]] as const;
  const at60 = (i: number, staff: boolean, sit: boolean) => Array.from({ length: 60 * 40 }, (_, k) => ({ ...idle(i, staff, sit, k / 60) }));
  for (const [staff, sit] of kinds) {
    const who = staff ? 'staff' : sit ? 'sitters' : 'customers';
    it(`${who} are never quite still, and never jerk`, () => {
      for (const i of [0, 1, 2, 3, 7]) {
        const all = at60(i, staff, sit);
        for (const key of ['armL', 'armR', 'elbow', 'lean', 'turn', 'twist'] as const) {
          const steps = all.slice(1).map((p, k) => Math.abs(p[key] - all[k]![key]));
          expect(Math.max(...steps), `${key} ${i}`).toBeLessThan(0.12);
        }
        const turns = all.map((p) => p.turn);
        expect(Math.max(...turns) - Math.min(...turns)).toBeGreaterThan(0.25);
        // No head goes round further than a neck does, and no arm behind the back.
        expect(Math.max(...turns.map(Math.abs))).toBeLessThan(1.1);
        for (const p of all) {
          expect(p.armL).toBeGreaterThan(-0.3);
          expect(p.elbow).toBeGreaterThan(0);
          expect(p.elbow).toBeLessThan(2.5);
          expect(p.sit).toBe(sit);
        }
      }
    });
  }
  it('a drink, or what somebody holds, is lifted with one hand', () => {
    for (const [i, sit] of [[1, true], [0, false]] as const) {
      const all = at60(i, false, sit);
      const reach = (key: 'elbow' | 'elbowL') => Math.max(...all.map((p) => p[key])) - Math.min(...all.map((p) => p[key]));
      expect(reach('elbow')).toBeGreaterThan(0.25);
      expect(reach('elbowL')).toBeLessThan(0.12);
    }
  });
  it('no two of them do the same at the same time', () => {
    const turns = Array.from({ length: 12 }, (_, i) => idle(i, false, false, 100).turn.toFixed(3));
    expect(new Set(turns).size).toBeGreaterThan(8);
  });
});

describe('one going and another coming', () => {
  const [a, b] = [at(0, 0), at(4, 0)];
  const run = (s: { now: Standing | null; there: number }, want: Standing | null, seen: boolean, dt = 0.1) => swap(s, want, seen, dt, 0.5);
  it('the one there goes first, then the other comes, neither at once', () => {
    let s = { now: a as Standing | null, there: 1 };
    const seen: [Standing | null, number][] = [];
    for (let k = 0; k < 12; k++) seen.push([(s = run(s, b, true)).now, s.there]);
    const turn = seen.findIndex(([q]) => q === b);
    expect(turn).toBeGreaterThan(3);
    expect(seen[turn - 1]![1]).toBeLessThan(0.25);
    expect(seen[turn]![1]).toBeLessThan(0.25);
    expect(seen.at(-1)).toEqual([b, 1]);
  });
  it('at once where nobody is looking', () => {
    expect(run({ now: a, there: 1 }, b, false)).toEqual({ now: b, there: 1 });
    expect(run({ now: a, there: 1 }, null, false)).toEqual({ now: null, there: 0 });
  });
  it('and one who is wanted after all comes back', () => {
    const s = run(run({ now: a, there: 1 }, null, true), a, true);
    expect(s).toEqual({ now: a, there: 1 });
  });
  it('takes as long as the setting says', () => {
    expect(GFX.keepers.fade).toBeGreaterThan(0.2);
  });
});
