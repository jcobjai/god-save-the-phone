import { describe, expect, it } from 'vitest';
import { ReflectPlan } from '../src/slice/reflectPlan';

describe('GFX-MAP: the reflection is re-shot a face a frame', () => {
  it('shoots all six faces and finishes at once when there is no reflection yet', () => {
    const p = new ReflectPlan();
    expect(p.step(true, false)).toEqual({ faces: [0, 1, 2, 3, 4, 5], finish: true });
    expect(p.step(false, true)).toEqual({ faces: [], finish: false });
  });

  it('takes seven frames over a re-shot: a face each, then the finish', () => {
    const p = new ReflectPlan();
    const seen: number[] = [];
    let finishedAt = -1;
    for (let frame = 0; frame < 10; frame++) {
      const s = p.step(frame === 0, true);
      expect(s.faces.length).toBeLessThanOrEqual(1);
      seen.push(...s.faces);
      if (s.finish) {
        expect(finishedAt).toBe(-1);
        expect(s.faces).toEqual([]);
        finishedAt = frame;
      }
    }
    expect(seen).toEqual([0, 1, 2, 3, 4, 5]);
    expect(finishedAt).toBe(6);
    expect(p.busy).toBe(false);
  });

  it('starts again from the first face when a new one is due part way through', () => {
    const p = new ReflectPlan();
    expect(p.step(true, true).faces).toEqual([0]);
    expect(p.step(false, true).faces).toEqual([1]);
    expect(p.busy).toBe(true);
    expect(p.step(true, true).faces).toEqual([0]);
    const rest: number[] = [];
    for (let i = 0; i < 5; i++) rest.push(...p.step(false, true).faces);
    expect(rest).toEqual([1, 2, 3, 4, 5]);
    expect(p.step(false, true).finish).toBe(true);
  });
});
