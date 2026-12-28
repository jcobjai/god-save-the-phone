import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRESSING } from '../src/config';
import { buildDressing } from '../src/render/Dressing';
import { FineProps } from '../src/slice/props';
import { NAV } from './harness';
import { siteLamps } from '../src/map/siteLamps';

// GFX-MAP, step 123: lamp light was drawn white and amber apart, by the 128 m square, 18 goes in view (and again in the mirror)
// though all of the map's comes to 1,600 triangles; and nearly half of the fine props' meshes were gone through with nobody home.
describe('what is drawn in one go', () => {
  const dressing = buildDressing(NAV);
  const named = (re: RegExp): (THREE.Mesh | THREE.Points)[] => dressing.root.children.filter((o) => re.test(o.name)) as (THREE.Mesh | THREE.Points)[];
  it('has all the light of the street lamps in one mesh, and all their glow in two at most', () => {
    const pools = named(/^pool/);
    expect(pools).toHaveLength(1);
    const lamps = NAV.props.filter((p) => p.type === 'lamp' || p.type === 'phone_box').length + siteLamps(NAV).length;
    expect(pools[0]!.geometry.getAttribute('position').count).toBe(lamps * 4);
    expect(named(/^corona/).length).toBeLessThanOrEqual(2);
  });
  it('is as strong and of the colour it was, white and amber', () => {
    const c = named(/^pool/)[0]!.geometry.getAttribute('color');
    const top = Math.max(DRESSING.lampPool.white.gain, DRESSING.lampPool.amber.gain);
    const want = [DRESSING.lampPool.white, DRESSING.lampPool.amber].map((q) => new THREE.Color(q.color).multiplyScalar(q.gain / top));
    const like = (w: THREE.Color): boolean => Array.from({ length: c.count }, (_, i) => i).some((i) => Math.abs(c.getX(i) - w.r) + Math.abs(c.getY(i) - w.g) + Math.abs(c.getZ(i) - w.b) < 1e-4);
    expect(want.every(like)).toBe(true);
  });
  it('is not drawn by day', () => {
    dressing.setLamps(1);
    expect(named(/^pool/)[0]!.userData.off).toBe(false);
    dressing.setLamps(0);
    expect(named(/^pool/)[0]!.userData.off).toBe(true);
  });
  it('leaves out the props there are none of near by', () => {
    const mats = new Map<string, THREE.Material>();
    const any = new Proxy(mats, { get: (t, k) => (k === 'get' ? (n: string) => t.get(n) ?? (t.set(n, new THREE.MeshStandardMaterial()), t.get(n)) : k === 'has' ? () => true : typeof t[k as keyof typeof t] === 'function' ? (t[k as keyof typeof t] as unknown as (...a: unknown[]) => unknown).bind(t) : t[k as keyof typeof t]) });
    const bin = { type: 'bin', x: 0, z: 0 };
    const bench = { type: 'bench', x: 500, z: 0 };
    const p = new FineProps([bin, bench] as never, 0.12, any, () => undefined);
    p.update(new THREE.Vector3(1, 2, 1));
    const of = (t: string): THREE.Object3D[] => p.root.children.filter((o) => o.name.startsWith(`prop_${t}_`));
    expect(of('bin').length).toBeGreaterThan(0);
    expect(of('bin').every((o) => o.visible)).toBe(true);
    expect(of('bench').length).toBeGreaterThan(0);
    expect(of('bench').some((o) => o.visible)).toBe(false);
  });
});
