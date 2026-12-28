import * as THREE from 'three';
import type { Kit } from './kit';
import { onWall } from './garment';

/**
 * GFX-MAP, step 661: the shirts shown face on along the walls of the shops for shoes and clothes were blanks, and a black
 * one was a hole in the wall. Dark cloth has some light in it now, and there is something on the chest: a crown, a
 * telephone, bands, a round badge, a pocket; or nothing, on one in six.
 */
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;
const [CREAM, NAVY, RED, GOLD] = [0xf2ead8, 0x26365e, 0xb8323a, 0xe0ac3c];
const bright = (c: THREE.Color): number => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;

/** The colour as it hangs in a lit shop: what is nearly black is lifted, all else is let be. */
export function litCloth(c: number): number {
  const k = new THREE.Color(c);
  return bright(k) < 0.045 ? k.lerp(new THREE.Color(0x5a6072), 0.42).getHex() : c;
}
/** What is printed on that cloth, to be seen on it. */
export function inkOn(c: number, which: number): number {
  const pale = bright(new THREE.Color(c)) > 0.28;
  return (pale ? [NAVY, RED, 0x2f6a58] : [CREAM, GOLD, CREAM])[((which % 3) + 3) % 3]!;
}

/** A shirt on the wall as `onWall` has it, with what `which` picks on its chest. */
export function printedShirt(k: Kit, shade: Shade, x: number, y: number, z: number, color: number, which: number): void {
  const cloth = litCloth(color);
  onWall(k, shade, x, y, z, cloth, which);
  const ink = inkOn(cloth, which);
  const [cy, cz] = [y - 0.235, z + 0.036];
  const poly = (l: readonly (readonly [number, number])[], c: number, out = 0): void => k.poly('shop', l.map(([u, v]) => [x + u, cy + v, cz + out]), c);
  const crown = (r: number, c: number, out = 0): void => {
    poly([[-r, -r * 0.6], [r, -r * 0.6], [r, -r * 0.3], [-r, -r * 0.3]], c, out);
    for (const s of [-1, 0, 1]) poly([[(s * 0.66 - 0.33) * r, -r * 0.3], [(s * 0.66 + 0.33) * r, -r * 0.3], [s * 0.8 * r, r * (s ? 0.45 : 0.75)]], c, out);
  };
  k.fine(() => {
    switch (((which % 6) + 6) % 6) {
      case 0: return crown(0.085, ink);
      case 1:
        for (const [v, c] of [[0.03, ink], [-0.035, ink === GOLD ? CREAM : GOLD]] as const) poly([[-0.155, v - 0.02], [0.155, v - 0.02], [0.155, v + 0.02], [-0.155, v + 0.02]], c);
        return;
      case 2:
        poly([[-0.045, -0.085], [0.045, -0.085], [0.045, 0.085], [-0.045, 0.085]], ink);
        return poly([[-0.034, -0.055], [0.034, -0.055], [0.034, 0.07], [-0.034, 0.07]], cloth, 0.002);
      case 3:
        poly(Array.from({ length: 10 }, (_, i) => [Math.cos((i / 5) * Math.PI) * 0.095, Math.sin((i / 5) * Math.PI) * 0.095] as const), ink);
        return crown(0.055, cloth, 0.002);
      case 4: return poly([[0.045, 0.0], [0.08, -0.02], [0.115, 0.0], [0.115, 0.06], [0.045, 0.06]], ink);
      default:
    }
  });
}
