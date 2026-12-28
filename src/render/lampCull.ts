import * as THREE from 'three';
import { DAYNIGHT } from '../config';

/**
 * GFX-MAP, step 81: a lamp costs only the pixels it reaches. Three works out the whole of a stone's shine for every point
 * and spot light at every pixel, those out of its reach included, where the light is nought and so is the answer. The
 * hand-built street has twelve lamps with a reach of 8 to 13 m, which was a quarter of a frame there by night. The picture
 * is the same: only sums that come to nothing are left out. The sun is left alone: it reaches everywhere.
 */
export function skipUnlit(chunk: string): string {
  return chunk.replace(/#if \( NUM_(?:POINT|SPOT)_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end/g, (lamps) => lamps.replace(/(\n\s*)RE_Direct\( directLight,/g, '$1if ( directLight.visible ) RE_Direct( directLight,'));
}

const D = DAYNIGHT.headlight;
/** The road, and what lies as low: 1. */
const ROAD = `smoothstep(0.4, 0.95, up) * (1.0 - smoothstep(${D.low[0].toFixed(2)}, ${D.low[1].toFixed(2)}, y))`;
/**
 * Step 190: how much of the rider's lamp, the one spot light there is, reaches something `y` m up that faces `up` of the way up. It is
 * dipped; and it is as strong as it is to show on the road, which it only grazes, so what stands up and meets it full takes less.
 * Step 494: what lies face up over `low` (a sill, a table) is not the road either.
 * Step 256: and, `away` m from it, no more the nearer it is: a board or a door 3 m off was burnt white.
 */
export const DIPPED = `(1.0 - ${(1 - D.dip[2]).toFixed(2)} * smoothstep(${D.dip[0].toFixed(2)}, ${D.dip[1].toFixed(2)}, y)) * (1.0 - ${(1 - D.upright).toFixed(2)} * (1.0 - ${ROAD})) * mix(min(1.0, away / ${D.close.toFixed(2)}), 1.0, ${ROAD})`;
/** Said in the lights' own chunk, so that everything that is lit has it. */
export function dip(chunk: string): string {
  return chunk.includes('float y = cameraPosition') ? chunk : chunk.replace(
    /(getSpotLightInfo\([^)]*directLight \);)/g,
    `$1\n\t\t{ float y = cameraPosition.y - dot( viewMatrix[ 1 ].xyz, vViewPosition ); float up = abs( dot( viewMatrix[ 1 ].xyz, geometryNormal ) ); float away = length( spotLight.position - geometryPosition ); directLight.color *= ${DIPPED}; }`,
  );
}

(THREE.ShaderChunk as Record<string, string>).lights_fragment_begin = dip(skipUnlit(THREE.ShaderChunk.lights_fragment_begin));
