import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { DRESSING, GFX } from '../src/config';
import { LEAFLET, LEAF_DULL, LEAF_LEAN, LEAF_LONG, LEAF_THROUGH, leafLight } from '../src/render/leafLight';
import { Kit } from '../src/slice/kit';
import { tree, treeLeaves, treeShape } from '../src/slice/tree';
import { lampUniforms } from '../src/render/lampMap';
import { applyLook } from '../src/render/look';
import { sum } from './sums';

// GFX-MAP, step 230: a tree between the rider and the sun was a black lump. A leaf is thin: the sun comes through it.
const through = sum(['into', 'facing', 'across'], LEAF_THROUGH);

describe('the sun comes through a leaf', () => {
  it('most when looked at with the sun behind it, and hardly with the sun at one\'s back', () => {
    expect(through(1, 0, 1)).toBeGreaterThan(through(0.5, 0, 1) * 1.5);
    expect(through(-1, 0, 1)).toBeLessThan(through(1, 0, 1) * 0.25);
  });
  it('through the side away from the sun, not on top of the light on the side to it', () => {
    expect(through(1, -1, 1)).toBeGreaterThan(through(1, 0.9, 1) * 3);
    for (let i = -1; i <= 1; i += 0.1) for (let f = -1; f <= 1; f += 0.1) expect(through(i, f, 1)).toBeGreaterThanOrEqual(0);
  });
  it('most round the edge of a mass of leaf, and a little in the thick of it', () => {
    expect(through(1, -1, 1)).toBeGreaterThan(through(1, -1, 0) * 2.5);
    expect(through(1, -1, 0)).toBeGreaterThan(0.05);
  });
  it('never more than the leaf had from the sun in its face', () => {
    expect(through(1, -1, 1)).toBeLessThanOrEqual(1);
  });
  it('yellower than the leaf is', () => {
    const [r, g, b] = GFX.tree.through.tint;
    expect(g).toBeGreaterThan(b * 2);
    expect(r).toBeGreaterThan(b * 2);
  });
  it('and not through the masses the leaves grow on: only they have a picture laid on them', () => {
    const k = new Kit();
    tree(k);
    const crown = k.pack(false).filter((p) => p.name === 'crown');
    let [blades, solid] = [0, 0];
    for (const p of crown) for (let i = 0; i < p.uv.length; i += 2) p.uv[i]! > -0.5 ? solid++ : blades++;
    const leaves = GFX.tree.clumps * GFX.tree.sprays.per * 6;
    expect(blades).toBeGreaterThanOrEqual(leaves);
    expect(blades).toBeLessThan(leaves * 1.02);
    expect(solid).toBeGreaterThan(1000);
  });
  it('is worked out once, asking the shadow from outside the tree, with the patch the material had', () => {
    const m = new THREE.MeshStandardMaterial();
    let before = 0;
    m.onBeforeCompile = () => void before++;
    leafLight(m);
    leafLight(m);
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(s, {} as THREE.WebGLRenderer);
    expect(before).toBe(1);
    expect(s.fragmentShader.match(/vec4 outside = /g)).toHaveLength(1);
    expect(s.vertexShader).toContain('vBlade =');
    expect(m.customProgramCacheKey()).toContain('leaf');
  });
  // Step 529: under a white lamp by night the trees were as green as a toy: one sees a leaf's gloss then, as much as its green.
  it('near and far, it is greyer by lamplight, as bright, and by day as it was', () => {
    const dull = sum(['on'], LEAF_DULL);
    expect(dull(0)).toBe(0);
    expect(dull(DRESSING.lampLit.power)).toBeCloseTo(GFX.tree.night, 3);
    const near = new THREE.MeshStandardMaterial();
    leafLight(near);
    for (const m of [near, applyLook(new THREE.MeshLambertMaterial(), { tiled: true, leafy: true })]) {
      const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
      m.onBeforeCompile(s, {} as THREE.WebGLRenderer);
      expect(s.uniforms.uLeafNight).toBe(lampUniforms.uLampOn);
      expect(s.fragmentShader.match(/dulled\(diffuseColor/g)).toHaveLength(1);
    }
  });
  // Step 253: a leaf was a paper diamond a foot long.
  it('each blade is a sprig, cut to small leaves, and long enough for what is cut away', () => {
    const k = new Kit();
    tree(k);
    const p = k.pack(false).find((q) => q.name === 'crown' && q.uv.some((v) => v < -0.5))!;
    const at = p.uv.findIndex((v, i) => i % 2 === 0 && v < -0.5) / 2;
    const uv = [...p.uv.slice(at * 2, at * 2 + 12)];
    // A whole oblong, stalk to tip and side to side.
    expect(new Set(uv.filter((_, i) => i % 2 === 0))).toEqual(new Set([-1, -2]));
    expect(new Set(uv.filter((_, i) => i % 2 === 1))).toEqual(new Set([-1, 1]));
    const m = new THREE.MeshStandardMaterial();
    leafLight(m);
    const s = { vertexShader: THREE.ShaderLib.physical.vertexShader, fragmentShader: THREE.ShaderLib.physical.fragmentShader, uniforms: {} } as unknown as THREE.WebGLProgramParametersWithUniforms;
    m.onBeforeCompile(s, {} as THREE.WebGLRenderer);
    expect(s.fragmentShader).toMatch(/if \(sprig\.x < 0\.0\) discard;/);
  });
  it('a small leaf is widest near its foot and comes to a point', () => {
    const half = sum(['t'], LEAFLET);
    expect(half(0)).toBeCloseTo(0, 3);
    expect(half(1)).toBeCloseTo(0, 2);
    expect(half(0.35)).toBeGreaterThan(half(0.7) * 1.15);
  });
  // Step 368: every sprig was the same fern, stuck straight out of a ball: a hedgehog.
  it('no two sprigs are alike: leaves turn, shrink and are missing each their own way', () => {
    const lean = sum(['h'], LEAF_LEAN);
    const long = sum(['h'], LEAF_LONG);
    expect(lean(1) - lean(0)).toBeGreaterThan(0.6);
    expect(lean(0)).toBeGreaterThan(0.2);
    expect(long(1) / long(0)).toBeGreaterThan(1.5);
  });
  it('a mass of leaf has shoots and hollows, and its leaves catch the light each its own way', () => {
    for (const kind of [0, 1, 2]) {
      const shape = treeShape(kind);
      const c = shape.clumps[0]!;
      const own = treeLeaves(shape).slice(0, GFX.tree.sprays.per);
      const far = own.map((l) => Math.hypot(l.at[0] - c.x, (l.at[1] - c.y) / 0.82, l.at[2] - c.z) / c.r).sort((a, b) => a - b);
      expect(far[Math.floor(far.length * 0.95)]! - far[Math.floor(far.length * 0.05)]!).toBeGreaterThan(0.35);
      // Not all square out of the ball.
      const askew = own.filter((l) => {
        const d = [l.at[0] - c.x, (l.at[1] - c.y) / 0.82, l.at[2] - c.z];
        return (d[0]! * l.out[0] + d[1]! * l.out[1] + d[2]! * l.out[2]) / Math.hypot(...d) < 0.94;
      });
      expect(askew.length / own.length).toBeGreaterThan(0.25);
    }
  });
});
