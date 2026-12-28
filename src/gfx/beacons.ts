import * as THREE from 'three';
import { BEACONS, POLICE_MODEL } from '../config';

/** How bright the blue is and how bright the red, `time` s on: one swells and goes, then the other. */
export function flash(time: number, out: [number, number] = [0, 0]): [number, number] {
  const s = Math.sin(((time * POLICE_MODEL.flashRate) % 2) * Math.PI);
  const k = Math.min(1, Math.abs(s) * 1.25) ** 1.5;
  out[0] = s > 0 ? k : 0;
  out[1] = s < 0 ? k : 0;
  return out;
}

/**
 * GFX-MAP, step 180: what the Patrol's lights light. Real lights would cost every material on the map a new program and a share of every
 * frame; these few are added in the last pass instead, from the depth of what is there, and only while there are any.
 */
export class Beacons {
  /** Where (m), and how far each reaches. */
  readonly at = Array.from({ length: BEACONS.most }, () => new THREE.Vector4());
  readonly color = Array.from({ length: BEACONS.most }, () => new THREE.Vector3());
  count = 0;
  private x = 0;
  private z = 0;
  private readonly far = new Float32Array(BEACONS.most);

  /** A new frame, seen from (x, z). */
  begin(x: number, z: number): void {
    this.count = 0;
    this.x = x;
    this.z = z;
  }

  add(x: number, y: number, z: number, r: number, g: number, b: number, level: number): void {
    const d = Math.hypot(x - this.x, z - this.z);
    if (level < 0.004 || d > BEACONS.from) return;
    let i = this.count;
    if (i === BEACONS.most) {
      // In place of the farthest, if that is farther.
      i = 0;
      for (let k = 1; k < BEACONS.most; k++) if (this.far[k]! > this.far[i]!) i = k;
      if (this.far[i]! <= d) return;
    } else this.count++;
    this.far[i] = d;
    // Going out with distance, not cut off.
    const k = level * Math.min(1, (BEACONS.from - d) / (BEACONS.from * 0.25));
    this.at[i]!.set(x, y, z, BEACONS.reach);
    this.color[i]!.set(r * k, g * k, b * k);
  }
}

export const beacons = new Beacons();

/** GFX-MAP, step 181: the helicopter's, in the same pass: a cone from its lamp to where it points. */
export class Searchlight {
  /** The lamp (m), and how strong; 0 is out. */
  readonly at = new THREE.Vector4(0, 0, 0, 0);
  readonly axis = new THREE.Vector3(0, -1, 0);
  /** How much wider it gets with each metre. */
  readonly widen = { value: 0 };

  aim(x: number, y: number, z: number, tx: number, ty: number, tz: number, radius: number, level: number): void {
    this.at.set(x, y, z, level);
    this.axis.set(tx - x, ty - y, tz - z);
    this.widen.value = radius / this.axis.length();
    this.axis.normalize();
  }
  off(): void {
    this.at.w = 0;
  }
}

export const searchlight = new Searchlight();
