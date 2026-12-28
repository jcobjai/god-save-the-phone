import { SAID } from '../config';

/**
 * Whether the chase camera, sitting behind a bike at (`px`, `pz`) and looking along its `heading`, has a place in
 * shot and near enough to tell who is speaking. A rule of the simulation, not a reading of the real camera: lines must
 * come out the same in a test as on the street.
 */
export function onScreen(px: number, pz: number, heading: number, x: number, z: number): boolean {
  const V = SAID.view;
  const fx = Math.sin(heading);
  const fz = -Math.cos(heading);
  const dx = x - (px - fx * V.back);
  const dz = z - (pz - fz * V.back);
  const along = dx * fx + dz * fz;
  if (along < V.near || along > V.range + V.back) return false;
  return Math.abs(dx * -fz + dz * fx) <= along * V.spread;
}
