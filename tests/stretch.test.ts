import { describe, expect, it } from 'vitest';
import { Kit, planned } from '../src/slice/kit';
import type { MergeTo } from '../src/slice/merge';
import { packStretch } from '../src/slice/stretch';

describe('the hand-built street is put together beside the loading screen (GFX-MAP, step 56)', () => {
  const plan = new Map<string, MergeTo>([
    ['brickRed', { to: 'surf', data: [1, 0.9, 0, 0], repeat: [0.5, 0.25] }],
    ['trim', { to: 'surf', data: [0, 0.6, 0, 0] }],
    ['bulb', { to: 'unlit', data: [2, 0, 0, 0] }],
  ]);

  it('merging what came back is the same as merging while it is made', () => {
    const k = new Kit();
    k.box('brickRed', 0, 0, 0, 1, 2, 3, 0xffffff);
    k.box('iron', 1, 0, 0, 1, 1, 1, 0x222222);
    k.box('trim', 0, 3, 0, 1, 0.1, 1, 0xf0f0f0);
    k.box('bulb', 0, 4, 0, 0.1, 0.1, 0.1, 0xffeeaa);
    k.box('brickRed', 5, 0, 0, 1, 1, 1, 0x884444);
    const after = planned(k.pack(false), plan);
    const during = k.pack(false, plan);
    expect(after.map((p) => p.name)).toEqual(['surf', 'iron', 'unlit']);
    expect(after).toEqual(during);
    expect(planned(k.pack(false), undefined)).toEqual(k.pack(false));
  });

  it('is plain numbers, needs no page, and is the same street every time', () => {
    const a = packStretch();
    const b = packStretch();
    expect(a.full.length).toBeGreaterThan(20);
    expect(a.lite.length).toBeGreaterThan(5);
    // (28 until its shops were furnished anew, steps 103 to 105; 32 until its diners sat by table, step 457; 35 until its sweet shop had a customer, step 606.)
    expect(a.people).toHaveLength(36);
    expect(a.people[0]!.at).toHaveLength(16);
    const tris = (l: typeof a.full): number => l.reduce((n, p) => n + p.position.length / 9, 0);
    expect(tris(a.lite)).toBeLessThan(tris(a.full));
    expect(b.people).toEqual(a.people);
    for (const [i, p] of a.full.entries()) expect(Buffer.from(b.full[i]!.position.buffer).equals(Buffer.from(p.position.buffer)), p.name).toBe(true);
  }, 30_000);

  // Step 489: every shop here stood open all night, in a town that shuts at nine.
  it('shuts four of its shops for the night, and sends home who is in them', () => {
    const { full, lite, people } = packStretch();
    for (const form of [full, lite]) expect(form.find((p) => p.name === 'shutter')!.position.length / 18).toBe(4);
    const home = people.filter((p) => p.day).length;
    expect(home).toBeGreaterThan(4);
    expect(home).toBeLessThan(people.length - 10);
  }, 30_000);
});
