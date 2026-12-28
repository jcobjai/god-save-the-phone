import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CUTS } from '../src/config';
import { CUT_LIST } from '../src/map/cuts';
import { cutPaint, cutPost } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';
import { FINE_PROPS } from '../src/slice/fineList';
import { Kit } from '../src/slice/kit';
import { MODELS, cutSignProps, fineKey } from '../src/slice/props';
import type { NavProp } from '../src/map/types';

// GFX-MAP, step 155: the signs that show the way through a block were the last street furniture still painted 2 cm to a dot.
const faces = new Proxy({}, { get: (_, n) => String(n) }) as Record<string, string>;
const boxOf = (p: ArrayLike<number>): THREE.Box3 => new THREE.Box3().setFromArray(Array.from(p));

describe('the post at a cut-through has a fine model', () => {
  it('for every post there is, by what it says and which way it hangs', () => {
    expect(FINE_PROPS.has('cut_sign')).toBe(true);
    const all = cutSignProps(CUT_LIST);
    expect(all).toHaveLength(CUT_LIST.reduce((n, c) => n + c.signs.length, 0));
    for (const p of all) expect(MODELS[fineKey(p)], fineKey(p)).toBeTypeOf('function');
    const mews = CUT_LIST.findIndex((c) => c.kind === 'mews');
    const before = CUT_LIST.slice(0, mews).reduce((n, c) => n + c.signs.length, 0);
    expect(fineKey(all[before] as NavProp)).toContain('mews');
  });
  it('that takes up the room of the far one, so that they change over in place', () => {
    for (const kind of ['through', 'mews'] as const)
      for (const out of [false, true]) {
        const far = new TileSoup();
        cutPost(far, kind, out);
        const f = boxOf(far.geometry().getAttribute('position').array);
        const k = new Kit();
        MODELS[`cut_sign_${kind}${out ? '_out' : ''}`]!(k, faces);
        const near = k.pack(false).map((p) => boxOf(p.position)).reduce((a, b) => a.union(b));
        for (const a of ['y', 'z'] as const) {
          expect(Math.abs(near.min[a] - f.min[a]), `${a} from`).toBeLessThan(0.08);
          expect(Math.abs(near.max[a] - f.max[a]), `${a} to`).toBeLessThan(0.08);
        }
        expect(near.max.x - near.min.x).toBeLessThan(0.5);
      }
  });
});

describe('the arrows painted at its mouth', () => {
  const s = new TileSoup();
  cutPaint(s);
  const g = s.geometry();
  const [p, c, t] = ['position', 'color', 'aTile'].map((n) => g.getAttribute(n)!) as [THREE.BufferAttribute, THREE.BufferAttribute, THREE.BufferAttribute];
  it('are shapes, not dots, on the same patch as before, each spot painted once', () => {
    const b = boxOf(p.array);
    expect(b.max.x - b.min.x).toBeCloseTo(CUTS.paint.width, 3);
    expect(b.min.z).toBeCloseTo(-CUTS.paint.length, 3);
    expect(b.max.z).toBeCloseTo(0, 3);
    let area = 0;
    for (let i = 0; i < p.count; i += 3) area += Math.abs((p.getX(i + 1) - p.getX(i)) * (p.getZ(i + 2) - p.getZ(i)) - (p.getX(i + 2) - p.getX(i)) * (p.getZ(i + 1) - p.getZ(i))) / 2;
    expect(area).toBeCloseTo(CUTS.paint.width * CUTS.paint.length, 2);
    expect(new Set(Array.from({ length: c.count }, (_, i) => c.getX(i).toFixed(2))).size).toBe(2);
  });
  it('point the way in, face up, and wear as the road paint does', () => {
    // The light ones' furthest corner is in the middle.
    const light = Array.from({ length: p.count }, (_, i) => i).filter((i) => c.getX(i) > 0.5);
    const far = light.reduce((a, b) => (p.getZ(b) < p.getZ(a) ? b : a));
    expect(Math.abs(p.getX(far))).toBeLessThan(0.001);
    for (let i = 0; i < p.count; i++) {
      expect(g.getAttribute('normal').getY(i)).toBeCloseTo(1, 3);
      expect(t.getZ(i)).toBe(1);
    }
  });
});
