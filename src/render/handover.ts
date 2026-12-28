import { TRAFFIC_MODEL } from '../config';

/**
 * GFX-MAP, step 19: the distance band (m from the lens) over which a far model comes in. With a detailed model of the same
 * thing near the camera it is the band that one goes out over, so the two cover each pixel once; with none, always in.
 */
export function farBand(fine: boolean): [number, number] {
  const [a, b] = fine ? TRAFFIC_MODEL.dissolve.fine : TRAFFIC_MODEL.dissolve.always;
  return [a, b];
}
