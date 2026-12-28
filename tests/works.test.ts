import { describe, expect, it } from 'vitest';
import { edgeWorkProps } from '../src/slice/props';
import { Kit } from '../src/slice/kit';
import { FINE_PROPS } from '../src/slice/fineList';
import { worksHeap, worksTent } from '../src/slice/works';

const made = (build: (k: Kit) => void) => {
  const k = new Kit();
  build(k);
  return k.pack(false).map((p) => ({ name: p.name, at: Array.from({ length: p.position.length / 3 }, (_, i) => [p.position[i * 3]!, p.position[i * 3 + 1]!, p.position[i * 3 + 2]!] as const) }));
};

// Step 259: the works beyond the closed roads were eight flat stripes, three plain boxes and a cone.
describe('the works beyond the barriers', () => {
  it('are props with a fine model, where the plan puts them', () => {
    const [a, b] = edgeWorkProps([{ x: 3, z: 4, h: 1, y: 0, kind: 'tent' }, { x: 5, z: 6, h: 2, y: 0.14, kind: 'heap' }]);
    expect(a).toEqual({ type: 'works_tent', x: 3, z: 4, h: 1, y: 0 });
    expect(b).toEqual({ type: 'works_heap', x: 5, z: 6, h: 2, y: 0.14 });
    for (const p of [a, b]) expect(FINE_PROPS.has(p!.type)).toBe(true);
  });
  it('keep to about where the far ones are, stand on the road, and are not dear', () => {
    for (const [name, build, r, low, high] of [['tent', worksTent, 2.3, 2.05, 2.4], ['heap', worksHeap, 2.6, 0.7, 1.6]] as const) {
      const at = made(build).flatMap((p) => p.at);
      const y = at.map((p) => p[1]);
      expect(Math.min(...y), name).toBeGreaterThan(-0.06);
      expect(Math.min(...y), name).toBeLessThan(0.01);
      expect(Math.max(...y), name).toBeGreaterThan(low);
      expect(Math.max(...y), name).toBeLessThan(high);
      expect(Math.max(...at.map((p) => Math.hypot(p[0], p[2]))), name).toBeLessThan(r);
      expect(at.length / 3, name).toBeLessThan(5000);
      expect(at.length / 3, name).toBeGreaterThan(600);
    }
  });
  it('the tent is open at the front and somebody has only just left it', () => {
    const cloth = made(worksTent).find((p) => p.name === 'canvas')!.at;
    // Nothing of the cloth across the middle of the doorway.
    expect(cloth.filter(([x, y, z]) => Math.abs(x) < 0.3 && y > 0.3 && y < 1.3 && z < -0.5 && z > -1.05)).toHaveLength(0);
    expect(cloth.filter(([, y, z]) => y < 0.2 && z > 0.8).length).toBeGreaterThan(5);
  });
});
