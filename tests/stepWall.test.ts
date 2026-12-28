import { describe, expect, it } from 'vitest';
import { stepAlone } from '../src/slice/party';

// GFX-MAP, step 297: the short wall between a house and the next one that stands further out was hidden with the old
// front beside it, and nothing was built for it: one looked in through the crack.
const house = (a: [number, number], b: [number, number], free: [boolean, boolean] = [true, true]) => ({ a, b, free });
// Streets lie at +z: a -> b along +x.
const back = house([0, 0], [10, 0]);
const step: [number, number][] = [[10, 0], [10, 0.9], [10, 0.9]];
describe('a wall between two fronts that do not meet', () => {
  it('stays where no front is built at its outer foot', () => {
    expect(stepAlone(step, [-1, 0], [back])).toBe(true);
    expect(stepAlone([[0, 0.9], [0, 0], [0, 0.9]], [1, 0], [back])).toBe(true);
  });
  it('goes where the next front closes its own end there, and stays where it does not', () => {
    expect(stepAlone(step, [-1, 0], [back, house([10, 0.9], [20, 0.9])])).toBe(false);
    expect(stepAlone(step, [-1, 0], [back, house([10, 0.9], [20, 0.9], [false, true])])).toBe(true);
  });
  it('is none along a front, behind it, of a hand’s depth, or facing the street', () => {
    expect(stepAlone([[5, 0], [5, 0.9], [5, 0.9]], [-1, 0], [back])).toBe(false);
    expect(stepAlone([[10, 0], [10, -0.9], [10, -0.9]], [1, 0], [back])).toBe(false);
    expect(stepAlone([[10, 0], [10, 0.2], [10, 0.2]], [-1, 0], [back])).toBe(false);
    expect(stepAlone([[10, 0], [10.4, 0], [10.4, 0]], [0, 1], [back])).toBe(false);
    expect(stepAlone([[10, 0], [10, 3], [10, 3]], [-1, 0], [back])).toBe(false);
  });
});
