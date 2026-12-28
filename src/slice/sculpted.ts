import { download, unpacked } from '../core/download';
import * as THREE from 'three';
import { tileLayer, UV_UNITS } from '../map/tiles';
import type { Rider } from '../render/Fleet';
import type { Build } from '../render/vehicles';

/**
 * VEHICLES-REAL: the cab, the van and the double-decker, sculpted by us, and the cars, the Patrol's car and the box
 * truck, made over from free models (scripts/vehicles, baked into public/assets/vehicles; credits in ATTRIBUTION.md). Each comes at three levels cut from the same body: `fine`, a mesh per material, for the detailed
 * fleet (fleet.ts), and `near` and `far` for the plain one (src/render/Fleet.ts).
 */

interface MeshAt {
  at: number;
  verts: number;
  tris: number;
  min: [number, number, number];
  max: [number, number, number];
  /** Corners counted past 65535. */
  big: boolean;
}

/** Something flat put on it by the game: a number plate or an advert. Name, place, width, height, lean. */
export type Plate = [name: 'front' | 'back' | 'adL' | 'adR', at: [number, number, number], width: number, height: number, tilt: number];

interface Baked {
  fine: Record<string, MeshAt>;
  near: MeshAt;
  far: MeshAt;
  track: number;
  /** Driver: across, along (nose -z), the hip's height. */
  seat: [number, number, number];
  plates: Plate[];
  /** Where its axles are along it, front first, and how big its wheels are (m), where the kind's own do not fit. */
  axles?: [number, number];
  radius?: number;
  /** Seats for whoever else is aboard, as the driver's. */
  riders?: [number, number, number][];
}

export interface Sculpted {
  fine: Map<string, THREE.BufferGeometry>;
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  /** Middle of a wheel, out from the middle of the vehicle (m). */
  track: number;
  seat: { x: number; z: number; hip: number };
  plates: Plate[];
  axles?: readonly [number, number];
  radius?: number;
  riders: Rider[];
}

export type SculptedFleet = ReadonlyMap<Build, Sculpted>;

/** What the baked `kind` of a corner means: 0 to 2 are aTile's flags, 3 a lamp. */
const LAMP = 3;

function unpack(blob: ArrayBuffer, m: MeshAt, plain: boolean): THREE.BufferGeometry {
  let at = m.at;
  const take = <T>(make: (at: number) => T, bytes: number): T => {
    const a = make(at);
    at += (bytes + 3) & ~3;
    return a;
  };
  const n = m.verts;
  const q = take((o) => new Uint16Array(blob, o, n * 3), n * 6);
  const d = take((o) => new Int8Array(blob, o, n * 3), n * 3);
  const c = take((o) => new Uint8Array(blob, o, n * 3), n * 3);
  const kinds = plain ? take((o) => new Uint8Array(blob, o, n), n) : null;
  const index = m.big ? new Uint32Array(blob, at, m.tris * 3) : new Uint16Array(blob, at, m.tris * 3);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
  for (let i = 0; i < n; i++) {
    const len = Math.hypot(d[i * 3]!, d[i * 3 + 1]!, d[i * 3 + 2]!) || 1;
    for (let k = 0; k < 3; k++) {
      pos[i * 3 + k] = m.min[k]! + (q[i * 3 + k]! / 65535) * (m.max[k]! - m.min[k]!);
      nor[i * 3 + k] = d[i * 3 + k]! / len;
      col[i * 3 + k] = linear[c[i * 3 + k]!]!;
    }
    uv[i * 2] = plain ? UV_UNITS * 0.5 : pos[i * 3]! + pos[i * 3 + 2]!;
    uv[i * 2 + 1] = plain ? UV_UNITS * 0.5 : pos[i * 3 + 1]!;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (kinds) {
    const tile = new Uint8Array(n * 4);
    const white = tileLayer('prop_white');
    const glow = tileLayer('glow_white');
    for (let i = 0; i < n; i++) {
      tile[i * 4] = kinds[i] === LAMP ? glow : white;
      tile[i * 4 + 1] = kinds[i] === LAMP ? 0 : kinds[i]!;
    }
    g.setAttribute('aTile', new THREE.BufferAttribute(tile, 4));
  }
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.computeBoundingSphere();
  return g;
}

/** The Patrol's motorbike: its frame, and a wheel about its own middle (both ends have the same). */
export interface SculptedBike {
  fine: Map<string, THREE.BufferGeometry>;
  wheel: Map<string, THREE.BufferGeometry>;
  near: THREE.BufferGeometry;
  far: THREE.BufferGeometry;
  axles: readonly [number, number];
  radius: number;
}

/** In the same files, but no vehicles. */
const BIKE = 'moto';
const SPRAYER = 'sprayer';
type BakedBike = Pick<Baked, 'fine' | 'near' | 'far'> & { wheel: Record<string, MeshAt>; axles: [number, number]; radius: number };

export function readBike(head: Record<string, unknown>, blob: ArrayBuffer): SculptedBike {
  const b = head[BIKE] as BakedBike;
  const all = (ms: Record<string, MeshAt>): Map<string, THREE.BufferGeometry> => new Map(Object.entries(ms).map(([name, m]) => [name, unpack(blob, m, false)]));
  return { fine: all(b.fine), wheel: all(b.wheel), near: unpack(blob, b.near, true), far: unpack(blob, b.far, true), axles: b.axles, radius: b.radius };
}

/** Ned's hand sprayer: the palm at 0, the nozzle towards -z. */
export const readSprayer = (head: Record<string, unknown>, blob: ArrayBuffer): THREE.BufferGeometry => unpack(blob, (head[SPRAYER] as Pick<Baked, 'fine'>).fine.all!, false);

/** Out of the two baked files' contents. */
export function readSculpted(head: Record<string, unknown>, blob: ArrayBuffer): SculptedFleet {
  return new Map(
    (Object.entries(head) as [string, Baked][]).filter(([build]) => build !== BIKE && build !== SPRAYER).map(([build, b]) => [
      build as Build,
      {
        fine: new Map(Object.entries(b.fine).map(([name, m]) => [name, unpack(blob, m, false)])),
        near: unpack(blob, b.near, true),
        far: unpack(blob, b.far, true),
        track: b.track,
        seat: { x: b.seat[0], z: b.seat[1], hip: b.seat[2] },
        plates: b.plates,
        axles: b.axles,
        radius: b.radius,
        riders: (b.riders ?? []).map(([x, z, hip], i) => ({ i, x, z, hip })),
      },
    ]),
  );
}

export async function loadSculpted(): Promise<{ fleet: SculptedFleet; bike: SculptedBike; sprayer: THREE.BufferGeometry }> {
  const from = `${import.meta.env.BASE_URL}assets/vehicles/`;
  const [head, blob] = await Promise.all([
    download(from + 'fleet.json', (r) => r.json() as Promise<Record<string, unknown>>),
    download(from + 'fleet.bin', unpacked),
  ]);
  return { fleet: readSculpted(head, blob), bike: readBike(head, blob), sprayer: readSprayer(head, blob) };
}
