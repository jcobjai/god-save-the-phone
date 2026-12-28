import { describe, expect, it } from 'vitest';
import { GFX, PHONE_GFX, PHONE_LESS, PHONE_PICTURE } from '../src/config';
import { pictureAfter, put } from '../src/core/device';
import { Sharpness } from '../src/render/sharpness';
import { fineBand } from '../src/slice/fineList';
import { joined, slim } from '../src/slice/slim';
import { Kit } from '../src/slice/kit';
import { lessened } from '../src/slice/textures';

describe('the same picture on a phone (MOBILE, D-054)', () => {
  it('changes only numbers a computer has too, and nothing for a computer', () => {
    const was = JSON.stringify(GFX);
    const phone = structuredClone(GFX) as unknown as Record<string, unknown>;
    put(phone, PHONE_GFX);
    expect(JSON.stringify(GFX)).toBe(was);
    const same = (a: object, b: object, path: string): void => {
      for (const [k, v] of Object.entries(b)) {
        expect(k in a, `${path}${k}`).toBe(true);
        expect(typeof v, `${path}${k}`).toBe(typeof (a as Record<string, unknown>)[k]);
        if (v && typeof v === 'object' && !Array.isArray(v)) same((a as Record<string, object>)[k]!, v, `${path}${k}.`);
      }
    };
    same(GFX, PHONE_GFX, '');
    same(GFX, PHONE_LESS, '');
    expect((phone.shadow as { size: number }).size).toBe(PHONE_GFX.shadow!.size);
    expect((phone.shadow as { radius: number }).radius).toBeLessThan(GFX.shadow.radius);
    // What gives way to the far model still does so inside its reach (it throws if not).
    expect(fineBand(phone.props as typeof GFX.props).to).toBeLessThan(fineBand(GFX.props).to);
  });

  it('has a middle step: less of everything than a phone has, that still fits together', () => {
    const phone = structuredClone(GFX) as unknown as typeof GFX;
    put(phone, PHONE_GFX);
    const less = structuredClone(phone);
    put(less, PHONE_LESS);
    expect(fineBand(less.props).to).toBeLessThan(fineBand(phone.props).to);
    expect(less.fronts.near).toBeLessThan(phone.fronts.near);
    // Built before it is seen, and not let go of while it is: in this order, as a phone has them.
    for (const f of [phone.fronts, less.fronts]) expect(f.gap < f.near && f.near < f.far).toBe(true);
    expect(less.merge.size * less.tiles).toBeLessThan(phone.merge.size * phone.tiles);
    // The walls share a draw as before: left out of it, each would keep its own picture.
    expect(less.merge.size ** 2 * less.merge.finer).toBeGreaterThanOrEqual(phone.merge.size ** 2 * phone.merge.finer);
  });

  it('goes one step down for a page that went down in use, and none for one that was put away or left', () => {
    const [w, l, p] = ['whole', 'less', 'light'] as const;
    expect([null, '', 'rubbish'].map(pictureAfter)).toEqual([w, w, w]);
    expect([w, l, p].map(pictureAfter)).toEqual([l, p, p]);
    expect([`${w}.away`, `${l}.away`, `${p}.away`].map(pictureAfter)).toEqual([w, l, p]);
  });

  describe('sharpness', () => {
    const run = (s: Sharpness, fps: number, seconds: number): number[] => {
      const steps: number[] = [];
      for (let i = 0; i < fps * seconds; i++) if (s.frame(1 / fps)) steps.push(s.step);
      return steps;
    };
    it('goes down while a phone is slow, and comes back once it is quick', () => {
      const s = new Sharpness();
      expect(run(s, 30, 30)).toEqual([1, 2]);
      expect(run(s, 45, 120)).toEqual([]);
      expect(run(s, 60, 300)).toEqual([1, 0]);
    });
    it('tries less and less often if it never lasts', () => {
      const s = new Sharpness();
      let downs = 0;
      // Quick enough for the second step only.
      for (let t = 0; t < 1800; ) {
        const fps = s.step === 0 ? 34 : 60;
        t += 1 / fps;
        if (s.frame(1 / fps) && s.step === 1) downs++;
      }
      expect(downs).toBeGreaterThan(1);
      expect(downs).toBeLessThanOrEqual(7);
    });
    it('never goes over what the phone was given', () => {
      const s = new Sharpness(1);
      expect(s.step).toBe(1);
      expect(run(s, 60, 400)).toEqual([]);
      expect(run(s, 20, 60)).toEqual([PHONE_PICTURE.ratios.length - 1]);
    });
  });

  it('keeps corners that repeat once, and draws the same triangles', () => {
    const kit = new Kit();
    for (let i = 0; i < 9; i++) kit.box('brickStock', i * 2, 1, 0, 1, 2, 1);
    const whole = kit.pack(false).map(slim)[0]!;
    const less = joined(whole);
    const count = whole.position.length / 3;
    expect(less.index!.length).toBe(count);
    expect(less.position.length).toBeLessThan(whole.position.length * 0.7);
    for (let v = 0; v < count; v++) for (const [a, n] of [['position', 3], ['uv', 2], ['normal', 4], ['color', 4]] as const) for (let c = 0; c < n; c++) expect(less[a][less.index![v]! * n + c]).toBe(whole[a][v * n + c]);
    expect(less.sphere).toEqual(whole.sphere);
  });

  it('halves a painted surface once', () => {
    const plane = (v: number): Uint8ClampedArray<ArrayBuffer> => new Uint8ClampedArray(8 * 4 * 4).fill(v);
    const raw = { w: 8, h: 4, metresW: 2, metresH: 1, map: plane(9), normal: plane(128), rough: plane(200) };
    expect(lessened(raw, 1)).toBe(raw);
    const less = lessened(raw, 0.5);
    expect([less.w, less.h, less.map.length, less.normal[0], less.metresW]).toEqual([4, 2, 32, 128, 2]);
    expect(lessened(less, 0.5)).toBe(less);
  });
});
