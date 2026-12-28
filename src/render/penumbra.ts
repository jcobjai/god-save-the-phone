import * as THREE from 'three';
import { GFX } from '../config';

const N = GFX.shadow.looks;
const GOLDEN = 2.399963229728653;

/** A disc's worth of `looks` at what is dark, turned by `lot` (0 to 1): the shader's sum, for tests. */
export function shadeOf(looks: number, lot: number, dark: (x: number, y: number) => number): number {
  let sum = 0;
  for (let i = 0; i < looks; i++) {
    const [r, a] = [Math.sqrt((i + 0.5) / looks), i * GOLDEN + lot * Math.PI * 2];
    sum += dark(Math.cos(a) * r, Math.sin(a) * r);
  }
  return sum / looks;
}

/**
 * GFX-MAP, step 517: Three looks at a shadow map five times a pixel, turned by lot, which shows as a weave along every soft edge.
 * Where the five do not agree (that edge, and nowhere else) it is asked `GFX.shadow.looks` times instead.
 */
export function finer(chunk: string): string {
  if (chunk.includes('// Step 517')) return chunk;
  const from = /(vogelDiskSample\( 4, 5, phi \) \* radius, shadowCoord\.z \) \)\s*\) \* 0\.2;)/;
  if (!from.test(chunk)) throw new Error('penumbra: three has changed its shadow chunk');
  return chunk.replace(from, `$1
				// Step 517: the edge itself, in earnest.
				if ( shadow > 0.01 && shadow < 0.99 ) {
					shadow = 0.0;
					for ( int look = 0; look < ${N}; look ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( look, ${N}, phi ) * radius, shadowCoord.z ) );
					shadow *= ${(1 / N).toFixed(6)};
				}`);
}

(THREE.ShaderChunk as Record<string, string>).shadowmap_pars_fragment = finer(THREE.ShaderChunk.shadowmap_pars_fragment);
