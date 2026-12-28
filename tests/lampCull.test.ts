import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { skipUnlit } from '../src/render/lampCull';
import '../src/render/look';

// GFX-MAP, step 81: every lit pixel by the hand-built street worked out all twelve of its lamps, near or not.
describe('a lamp costs only the pixels it reaches', () => {
  const chunk = THREE.ShaderChunk.lights_fragment_begin;
  const part = (from: string, to: string): string => chunk.slice(chunk.indexOf(from), chunk.indexOf(to));
  const guarded = /if \( directLight\.visible \) RE_Direct\( directLight,/g;
  it('point lamps and spot lamps are passed over where they give nothing; the sun is not asked', () => {
    expect(part('NUM_POINT_LIGHTS > 0 ) && defined', 'NUM_SPOT_LIGHTS > 0 ) && defined').match(guarded)).toHaveLength(1);
    expect(part('NUM_SPOT_LIGHTS > 0 ) && defined', '( NUM_SUN_LIGHTS > 0 ) && defined').match(guarded)).toHaveLength(1);
    expect(chunk.match(guarded)).toHaveLength(2);
  });
  it('three still says so of a lamp out of reach, and unrolls the loop as before', () => {
    expect(THREE.ShaderChunk.lights_pars_begin.match(/light\.visible = \( light\.color != vec3\( 0\.0 \) \);/g)!.length).toBeGreaterThanOrEqual(2);
    const loops = chunk.match(/#pragma unroll_loop_start\s+for \( int i = (\d+); i < ([^;]+); i \+\+ \) \{([\s\S]+?)}\s+#pragma unroll_loop_end/g)!;
    expect(loops.filter((l) => l.includes('if ( directLight.visible )'))).toHaveLength(2);
  });
  it('once only, however often it is asked for', () => {
    expect(skipUnlit(chunk)).toBe(chunk);
  });
});
