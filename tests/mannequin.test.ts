import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { mannequin, type Dress } from '../src/slice/mannequin';

// GFX-MAP, step 394: the dummies in clothes shops had arms of pipe on a box of a chest.
const built = (d: Partial<Dress>, lean = false): { v: [number, number, number][]; tris: number; out: number } => {
  const k = new Kit();
  k.lean = lean;
  mannequin(k, { top: 0xff0000, legs: 0x0000ff, coat: 0, pose: 0, ...d });
  const p = k.pack(false).find((q) => q.name === 'shop')!;
  const v: [number, number, number][] = [];
  let volume = 0;
  for (let i = 0; i < p.position.length; i += 3) v.push([p.position[i]!, p.position[i + 1]!, p.position[i + 2]!]);
  for (let i = 0; i < v.length; i += 3) {
    const [a, b, c] = [v[i]!, v[i + 1]!, v[i + 2]!];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
  }
  return { v, tris: v.length / 3, out: volume };
};
/** Half the width of what is at height y, about the middle, leaving the arms out beyond `most`. */
const half = (v: readonly [number, number, number][], y: number, most = 1): number => Math.max(...v.filter((q) => Math.abs(q[1] - y) < 0.035 && Math.abs(q[0]) < most).map((q) => Math.abs(q[0])));

describe('a dummy in a shop window (step 394)', () => {
  it('has the shape of a person: neck, sloping shoulders, waist', () => {
    const { v } = built({});
    expect(Math.max(...v.map((q) => q[1]))).toBeGreaterThan(1.74);
    expect(Math.max(...v.map((q) => q[1]))).toBeLessThan(1.86);
    expect(Math.min(...v.map((q) => q[1]))).toBeGreaterThan(-0.07);
    expect(half(v, 1.53)).toBeLessThan(0.075);
    expect(half(v, 1.36)).toBeGreaterThan(0.17);
    expect(half(v, 1.36)).toBeLessThan(0.26);
    expect(half(v, 1.47)).toBeLessThan(half(v, 1.4) * 0.85);
  });
  it('is turned right side out', () => {
    for (const pose of [0, 1, 2]) for (const coat of [0, 0.58]) expect(built({ pose, coat }).out).toBeGreaterThan(0.03);
  });
  it('stands in more ways than one, and is dressed in more than one', () => {
    const tips = [0, 1, 2].map((pose) => JSON.stringify(built({ pose }).v));
    expect(new Set(tips).size).toBe(3);
    // A coat or a dress is wider at the knee than trousers are.
    expect(half(built({ coat: 0.58 }).v, 0.62)).toBeGreaterThan(half(built({}).v, 0.62) + 0.03);
  });
  it('or in a frock, taken in at the waist and full at the hem, right side out (step 410)', () => {
    const { v, out } = built({ gown: 0.5 });
    expect(out).toBeGreaterThan(0.03);
    expect(half(v, 1.12, 0.2)).toBeLessThan(half(built({}).v, 1.12, 0.2));
    expect(half(v, 0.53)).toBeGreaterThan(0.24);
  });
  it('some with a hat on, sitting on the head, and a bag held by its handle', () => {
    const bare = Math.max(...built({}).v.map((q) => q[1]));
    for (const hat of [1, 2, 3]) {
      const { v } = built({ hat });
      expect(Math.max(...v.map((q) => q[1])), `${hat}`).toBeGreaterThan(bare + 0.01);
      expect(Math.max(...v.map((q) => q[1]))).toBeLessThan(bare + 0.12);
      // Over the brow, not over the eyes.
      expect(half(v, 1.735, 0.3)).toBeGreaterThan(0.08);
    }
    const low = (d: Partial<Dress>): number => half(built(d).v, 0.62);
    expect(low({ bag: 0x804020 })).toBeGreaterThan(low({}) + 0.05);
  });
  // Step 537: the shops' paint takes no light, and nothing was put in its colours: from the street they were the men on lavatory doors.
  it('is lit from above and before, not one flat colour', () => {
    for (const d of [{}, { coat: 0.58 }, { gown: 0.5 }]) {
      const k = new Kit();
      mannequin(k, { top: 0xb0b0b0, legs: 0x606060, coat: 0, pose: 0, ...d });
      const p = k.pack(false).find((q) => q.name === 'shop')!;
      const chest = { front: 0, side: 0 };
      const legs: number[] = [];
      for (let i = 0; i < p.position.length; i += 3) {
        const [x, y, z, c] = [p.position[i]!, p.position[i + 1]!, p.position[i + 2]!, p.color[i]!];
        if (Math.abs(y - 1.36) < 0.04 && Math.abs(x) < 0.05 && z > 0.05) chest.front = Math.max(chest.front, c);
        if (Math.abs(y - 1.36) < 0.04 && z < -0.02 && Math.abs(x) < 0.19 && Math.abs(x) > 0.1) chest.side = Math.max(chest.side, c);
        if (y > 0.4 && y < 0.8) legs.push(c);
      }
      expect(chest.front).toBeGreaterThan(chest.side * 1.4);
      expect(Math.max(...legs)).toBeGreaterThan(Math.min(...legs) * 1.7);
    }
  });
  // Step 601: its head was a light bulb with no neck, its hands were pegs.
  it('has a chin over a neck, a nose, and a thumb to each hand', () => {
    for (const lean of [false, true]) {
      const { v } = built({}, lean);
      const mid = v.filter((q) => Math.abs(q[0]) < 0.012);
      const front = (y: number, d = 0.012): number => Math.max(...mid.filter((q) => Math.abs(q[1] - y) < d).map((q) => q[2]));
      // The chin stands out before the throat; the nose before the eyes.
      const throat = Math.max(...v.filter((q) => Math.abs(q[0]) < 0.03 && q[1] > 1.5 && q[1] < 1.545).map((q) => q[2]));
      expect(front(1.575)).toBeGreaterThan(throat + 0.02);
      expect(front(1.625)).toBeGreaterThan(front(1.657) + 0.012);
      // From the wrist down the hand is wider than the wrist by its thumb.
      const hand = v.filter((q) => q[0] > 0.2 && q[1] < 0.9 && q[1] > 0.72);
      const deep = Math.max(...hand.map((q) => q[2])) - Math.min(...hand.map((q) => q[2]));
      expect(deep).toBeGreaterThan(0.085);
    }
  });
  it('costs little as the town builds it', () => {
    for (const pose of [0, 1, 2]) for (const more of [{ coat: 0.58 }, { gown: 0.5 }]) expect(built({ pose, ...more, hat: 1 + pose, bag: 0x804020 }, true).tris).toBeLessThan(1200);
    for (const pose of [0, 1, 2]) expect(built({ pose, coat: 0.58 }, true).tris).toBeLessThan(970);
  });
});
