import * as THREE from 'three';
import { Faces, col } from './faces';
import type { Kit } from './kit';
type Shade = (p: THREE.Vector3, n: THREE.Vector3) => number;

/** Step 641: a stiff paper carrier bag standing at (x, y, z), what was bought in tissue inside: sides folded in, two cords over it, a crown on its front. */
export function carrier(k: Kit, shade: Shade, x: number, y: number, z: number, colour: number, n: number): void {
  k.afar(() => k.box('shop', x, y, z, 0.27, 0.31, 0.12, colour, 0, shade));
  k.fine(() => {
    const by = shade(new THREE.Vector3(x, y, z), new THREE.Vector3(0, 0.4, 1));
    const c = (hex: number, t = 1): THREE.Color => col(hex, t * by);
    const o = new Faces();
    const [w, d, h] = [0.135, 0.06, 0.32];
    const quad = (a: number[], b: number[], e: number[], f: number[], lo: THREE.Color, hi: THREE.Color): void => {
      o.tri(a, b, e, lo, lo, hi);
      o.tri(a, e, f, lo, hi, hi);
    };
    const at = (px: number, py: number, pz: number): number[] => [x + px, y + py, z + pz];
    for (const s of [1, -1]) {
      quad(at(-w, 0, s * d), at(w, 0, s * d), at(w, h, s * d * 0.85), at(-w, h, s * d * 0.85), c(colour, 0.85), c(colour, 1.05));
      // The ends, folded in along the middle.
      quad(at(s * w, 0, d), at(s * w, 0, 0), at(s * (w - 0.03), h, 0), at(s * w, h, d * 0.85), c(colour, 0.6), c(colour, 0.7));
      quad(at(s * w, 0, 0), at(s * w, 0, -d), at(s * w, h, -d * 0.85), at(s * (w - 0.03), h, 0), c(colour, 0.7), c(colour, 0.85));
      // A cord to either face.
      const cord = [[-0.055, h - 0.03], [-0.05, h + 0.075], [-0.02, h + 0.12], [0.02, h + 0.12], [0.05, h + 0.075], [0.055, h - 0.03]] as const;
      for (let i = 1; i < cord.length; i++) {
        const [[ax, ay], [bx, by2]] = [cord[i - 1]!, cord[i]!];
        const [nx, ny] = [-(by2 - ay), bx - ax].map((v) => (v / Math.hypot(bx - ax, by2 - ay)) * 0.004) as [number, number];
        const pz = s * (d * 0.85 + 0.004);
        quad(at(ax - nx, ay - ny, pz), at(bx - nx, by2 - ny, pz), at(bx + nx, by2 + ny, pz), at(ax + nx, ay + ny, pz), c(0xe9e2d0), c(0xe9e2d0));
      }
    }
    // Tissue.
    for (let i = 0; i < 5; i++) {
      const px = -0.1 + i * 0.05;
      o.tri(at(px - 0.03, h - 0.02, 0), at(px + 0.035, h - 0.02, 0.02), at(px + ((i * 7 + n) % 5) * 0.008 - 0.016, h + 0.035 + ((i + n) % 3) * 0.012, 0.01), c(0xf4f0ea, 0.85), c(0xf4f0ea), c(0xffffff));
    }
    const dark = new THREE.Color(colour).getHSL({ h: 0, s: 0, l: 0 }).l < 0.4;
    for (const e of [-1, 0, 1]) o.tri(at(e * 0.022 - 0.018, 0.15, d + 0.002), at(e * 0.022 + 0.018, 0.15, d + 0.002), at(e * 0.034, 0.205 - Math.abs(e) * 0.01, d - 0.001), c(dark ? 0xc9a24a : 0x1c1c1e));
    o.put(k);
  });
}
