import * as THREE from 'three';
import { giveBack, giveBackRoom } from '../core/giveBack';
import { UV_UNITS, tileLayer } from '../map/tiles';

export type P3 = readonly [number, number, number];
export type P2 = readonly [number, number];

const paints = new Map<number, THREE.Color>();
/** A colour as the shader has it, worked out once. */
function paintOf(color: number): THREE.Color {
  let c = paints.get(color);
  if (!c) paints.set(color, (c = new THREE.Color(color)));
  return c;
}

/**
 * Numbers as they will be stored, a stretch at a time: plain arrays, and moving house whenever one was full, took over a
 * gigabyte while the map was dressed (MOBILE).
 */
export class Growing<A extends Float32Array | Uint8Array | Int8Array | Uint32Array> {
  length = 0;
  private readonly full: A[] = [];
  private used = 0;
  constructor(private room: A) {}

  push(...v: number[]): void {
    if (this.used + v.length > this.room.length) {
      this.full.push(this.room.subarray(0, this.used) as A);
      this.room = this.make(Math.max(v.length, Math.min(STRETCH.most, this.room.length * 2)));
      this.used = 0;
    }
    for (let i = 0; i < v.length; i++) this.room[this.used + i] = v[i]!;
    this.used += v.length;
    this.length += v.length;
  }

  private make(n: number): A {
    return new (this.room.constructor as new (n: number) => A)(n);
  }

  taken(): A {
    const out = this.make(this.length);
    let at = 0;
    for (const part of [...this.full, this.room.subarray(0, this.used)]) {
      out.set(part, at);
      at += part.length;
    }
    return out;
  }

  /** What was `taken` is enough: the stretches themselves are given back now (MOBILE, D-057). Nothing can be put in or taken after. */
  done(): void {
    for (const part of [...this.full, this.room]) giveBackRoom(part.buffer);
  }
}

/** Numbers in the first stretch, and in the longest. */
const STRETCH = { first: 216, most: 32768 };

/** MOBILE: how many corners back a repeat is looked for (as `pack.ts`), and how many numbers there are to one. */
const BACK = 10;
const EACH = 13;
const byte = (v: number, least: number, most: number): number => Math.round(Math.max(least, Math.min(1, v)) * most);

/**
 * Growing triangle buffers for code-built models that use the city tile array.
 * Points are local to the current frame: +x right, +y up, -z forward (the way a compass heading points).
 */
export class TileSoup {
  /** Tight (MOBILE): a corner that repeats close by is kept once, and which way it faces and its colour take a byte each, from the start. */
  private readonly near: Float64Array | null;
  private order = new Growing(new Uint32Array(0));
  private corners = 0;
  private lately = 0;
  private small = { nor: new Growing(new Int8Array(0)), col: new Growing(new Uint8Array(0)) };
  constructor(tight = false) {
    this.near = tight ? new Float64Array(BACK * EACH) : null;
  }

  private pos = new Growing(new Float32Array(STRETCH.first));
  private nor = new Growing(new Float32Array(STRETCH.first));
  private col = new Growing(new Float32Array(STRETCH.first));
  private uv = new Growing(new Float32Array(STRETCH.first));
  private tile = new Growing(new Uint8Array(STRETCH.first));
  /** Goes into aTile.y: 1 = paint (takes the instance colour, gleams), 2 = glass (gleams). Only `vehicle` materials read it. */
  flag = 0;
  /** Goes into aTile.z: lies on the ground, and is wet, worn and lit as the ground is. */
  flat = false;
  /**
   * While set (a point in the current frame), each corner's normal points away from it and not out of its own face:
   * a faceted lump is then lit as the round thing it stands for (the far tree's clumps, GFX-MAP step 48).
   */
  round: P3 | null = null;
  private ox = 0;
  private oy = 0;
  private oz = 0;
  private cos = 1;
  private sin = 0;

  get empty(): boolean {
    return this.pos.length === 0;
  }

  /** Vertices so far. */
  get count(): number {
    return this.pos.length / 3;
  }

  frame(x: number, y: number, z: number, heading = 0): void {
    this.lately = 0;
    this.ox = x;
    this.oy = y;
    this.oz = z;
    this.cos = Math.cos(heading);
    this.sin = Math.sin(heading);
  }

  tri(a: P3, b: P3, c: P3, ta: P2, tb: P2, tc: P2, name: string, color: number): void {
    // (Written out, with nothing made on the way: the far props of the whole map are some 300,000 of these while the game loads.)
    const { ox, oy, oz, cos, sin } = this;
    const ax = ox + a[0] * cos - a[2] * sin, ay = oy + a[1], az = oz + a[0] * sin + a[2] * cos;
    const bx = ox + b[0] * cos - b[2] * sin, by = oy + b[1], bz = oz + b[0] * sin + b[2] * cos;
    const cx = ox + c[0] * cos - c[2] * sin, cy = oy + c[1], cz = oz + c[0] * sin + c[2] * cos;
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-9) return;
    const layer = tileLayer(name);
    const { r, g, b: blue } = paintOf(color);
    const R = this.round;
    const flat = this.flat ? 1 : 0;
    if (this.near) {
      const [x, y, z] = [nx / len, ny / len, nz / len];
      const [hx, hy, hz] = R ? [ox + R[0] * cos - R[2] * sin, oy + R[1], oz + R[0] * sin + R[2] * cos] : [0, 0, 0];
      const put = (px: number, py: number, pz: number, t: P2): void => {
        const l = R ? Math.hypot(px - hx, py - hy, pz - hz) || 1 : 1;
        this.corner(px, py, pz, R ? (px - hx) / l : x, R ? (py - hy) / l : y, R ? (pz - hz) / l : z, r, g, blue, t[0] * UV_UNITS, t[1] * UV_UNITS, layer, flat);
      };
      put(ax, ay, az, ta);
      put(bx, by, bz, tb);
      put(cx, cy, cz, tc);
      return;
    }
    if (R) {
      const rx = ox + R[0] * cos - R[2] * sin, ry = oy + R[1], rz = oz + R[0] * sin + R[2] * cos;
      const la = Math.hypot(ax - rx, ay - ry, az - rz) || 1;
      const lb = Math.hypot(bx - rx, by - ry, bz - rz) || 1;
      const lc = Math.hypot(cx - rx, cy - ry, cz - rz) || 1;
      this.nor.push((ax - rx) / la, (ay - ry) / la, (az - rz) / la, (bx - rx) / lb, (by - ry) / lb, (bz - rz) / lb, (cx - rx) / lc, (cy - ry) / lc, (cz - rz) / lc);
    } else {
      const [x, y, z] = [nx / len, ny / len, nz / len];
      this.nor.push(x, y, z, x, y, z, x, y, z);
    }
    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    this.col.push(r, g, blue, r, g, blue, r, g, blue);
    this.uv.push(ta[0] * UV_UNITS, ta[1] * UV_UNITS, tb[0] * UV_UNITS, tb[1] * UV_UNITS, tc[0] * UV_UNITS, tc[1] * UV_UNITS);
    this.tile.push(layer, this.flag, flat, 0, layer, this.flag, flat, 0, layer, this.flag, flat, 0);
  }

  private corner(...v: [number, number, number, number, number, number, number, number, number, number, number, number, number]): void {
    const near = this.near!;
    for (let back = 1; back <= this.lately; back++) {
      const at = ((this.corners - back) % BACK) * EACH;
      let same = true;
      for (let i = 0; i < EACH && same; i++) same = near[at + i] === v[i];
      if (same) return this.order.push(this.corners - back);
    }
    near.set(v, (this.corners % BACK) * EACH);
    this.order.push(this.keep(...v));
    this.lately = Math.min(BACK, this.lately + 1);
  }

  /** One corner more; which it is. */
  private keep(...v: [number, number, number, number, number, number, number, number, number, number, number, number, number]): number {
    this.pos.push(v[0], v[1], v[2]);
    this.small.nor.push(byte(v[3], -1, 127), byte(v[4], -1, 127), byte(v[5], -1, 127), 127);
    this.small.col.push(byte(v[6], 0, 255), byte(v[7], 0, 255), byte(v[8], 0, 255), 255);
    this.uv.push(v[9], v[10]);
    this.tile.push(v[11], this.flag, v[12], 0);
    return this.corners++;
  }

  /** Counter-clockwise quad seen from its front; UVs run bottom-left, bottom-right, top-right, top-left. */
  quad(a: P3, b: P3, c: P3, d: P3, name = 'prop_white', color = 0xffffff, uv: readonly [number, number, number, number] = [0, 0, 1, 1]): void {
    const [u0, v0, u1, v1] = uv;
    this.tri(a, b, c, [u0, v0], [u1, v0], [u1, v1], name, color);
    this.tri(a, c, d, [u0, v0], [u1, v1], [u0, v1], name, color);
  }

  /** Box centred on (x, z) with its base at y; no bottom face. `sides` is the tile for the four walls. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, sides = 'prop_white', top = 'prop_white', topColor = color): void {
    const x0 = x - w / 2;
    const x1 = x + w / 2;
    const y1 = y + h;
    const z0 = z - d / 2;
    const z1 = z + d / 2;
    this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], sides, color); // forward
    this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], sides, color);
    this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], sides, color);
    this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], sides, color);
    this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top, topColor);
  }

  /** Tapered n-sided tube; `around` is how many times the tile wraps. */
  tube(x: number, z: number, n: number, y0: number, r0: number, y1: number, r1: number, color: number, name = 'prop_white', around = 1, cap = false, v: P2 = [0, 1]): void {
    const at = (i: number, r: number, y: number): P3 => {
      // Facet 0 faces forward.
      const a = ((i - 0.5) / n) * Math.PI * 2;
      return [x + Math.sin(a) * r, y, z - Math.cos(a) * r];
    };
    for (let i = 0; i < n; i++) {
      const u0 = (i / n) * around;
      const u1 = ((i + 1) / n) * around;
      // Seen from outside the next corner clockwise (from above) is on the left.
      this.quad(at(i + 1, r0, y0), at(i, r0, y0), at(i, r1, y1), at(i + 1, r1, y1), name, color, [u0, v[0], u1, v[1]]);
      if (cap) this.tri(at(i + 1, r1, y1), at(i, r1, y1), [x, y1, z], [0, 0], [0.1, 0], [0.1, 0.1], name, color);
    }
  }

  /**
   * A mass of leaves: a tube from `y0` to `y1` in `under` and one from there to `y2`, capped, in `top`, both round about `round`.
   * Tight, their corners are shared all the way round (24 and the cap's middle, for some 65): of a far tree's thirty masses, on
   * 323 trees, that was 70 MB, and as much again on the graphics card.
   */
  mass(x: number, z: number, n: number, [y0, r0]: P2, [y1, r1]: P2, [y2, r2]: P2, under: number, top: number, name: string): void {
    const R = this.round;
    if (!this.near || !R) {
      this.tube(x, z, n, y0, r0, y1, r1, under, name);
      this.tube(x, z, n, y1, r1, y2, r2, top, name, 1, true);
      return;
    }
    const { ox, oy, oz, cos, sin } = this;
    const layer = tileLayer(name);
    const flat = this.flat ? 1 : 0;
    const put = (px: number, py: number, pz: number, color: number, u: number, v: number): number => {
      const [dx, dy, dz] = [px - R[0], py - R[1], pz - R[2]];
      const l = Math.hypot(dx, dy, dz) || 1;
      const { r, g, b } = paintOf(color);
      return this.keep(ox + px * cos - pz * sin, oy + py, oz + px * sin + pz * cos, (dx * cos - dz * sin) / l, dy / l, (dx * sin + dz * cos) / l, r, g, b, u * UV_UNITS, v * UV_UNITS, layer, flat);
    };
    const ring = (y: number, r: number, color: number, v: number): number => {
      const first = this.corners;
      for (let i = 0; i <= n; i++) {
        const a = ((i - 0.5) / n) * Math.PI * 2;
        put(x + Math.sin(a) * r, y, z - Math.cos(a) * r, color, i / n, v);
      }
      return first;
    };
    const rings = [ring(y0, r0, under, 0), ring(y1, r1, under, 1), ring(y1, r1, top, 0), ring(y2, r2, top, 1)] as const;
    const middle = put(x, y2, z, top, 0.5, 1);
    for (const [a, b] of [[rings[0], rings[1]], [rings[2], rings[3]]] as const) for (let i = 0; i < n; i++) this.order.push(a + i + 1, a + i, b + i, a + i + 1, b + i, b + i + 1);
    for (let i = 0; i < n; i++) this.order.push(rings[3] + i + 1, rings[3] + i, middle);
    this.lately = 0;
  }

  /** Strip of quads between equal-length point rings. Rings run so that outside is on the right of ring0 -> ring1. */
  skin(rings: readonly (readonly P3[])[], name: string, color: number, uv: (ring: number, i: number) => P2, closed = true): void {
    for (let r = 0; r + 1 < rings.length; r++) {
      const a = rings[r]!;
      const b = rings[r + 1]!;
      const n = closed ? a.length : a.length - 1;
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % a.length;
        this.tri(a[i]!, a[j]!, b[j]!, uv(r, i), uv(r, i + 1), uv(r + 1, i + 1), name, color);
        this.tri(a[i]!, b[j]!, b[i]!, uv(r, i), uv(r + 1, i + 1), uv(r + 1, i), name, color);
      }
    }
  }

  /** Let go of it all, once it is a geometry. */
  clear(): void {
    for (const l of [this.pos, this.nor, this.col, this.uv, this.tile, this.order, this.small.nor, this.small.col]) l.done();
    [this.pos, this.nor, this.col, this.uv] = [new Growing(new Float32Array(0)), new Growing(new Float32Array(0)), new Growing(new Float32Array(0)), new Growing(new Float32Array(0))];
    this.tile = new Growing(new Uint8Array(0));
    this.order = new Growing(new Uint32Array(0));
    this.small = { nor: new Growing(new Int8Array(0)), col: new Growing(new Uint8Array(0)) };
    this.corners = this.lately = 0;
  }

  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos.taken(), 3));
    if (this.near) {
      g.setAttribute('normal', new THREE.BufferAttribute(this.small.nor.taken(), 4, true));
      g.setAttribute('color', new THREE.BufferAttribute(this.small.col.taken(), 4, true));
      const order = this.order.taken();
      const few = this.corners < 65536;
      g.setIndex(new THREE.BufferAttribute(few ? Uint16Array.from(order) : order, 1));
      if (few) giveBack(order);
    } else {
      g.setAttribute('normal', new THREE.BufferAttribute(this.nor.taken(), 3));
      g.setAttribute('color', new THREE.BufferAttribute(this.col.taken(), 3));
    }
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv.taken(), 2));
    g.setAttribute('aTile', new THREE.BufferAttribute(this.tile.taken(), 4));
    g.computeBoundingSphere();
    return g;
  }
}

/** Round off creases: corners that share a point and face within `degrees` of each other share a normal. */
export function smoothNormals(g: THREE.BufferGeometry, degrees: number): THREE.BufferGeometry {
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const limit = Math.cos((degrees * Math.PI) / 180);
  const at = new Map<string, number[]>();
  for (let i = 0; i < pos.count; i++) {
    const k = `${Math.round(pos.getX(i) * 2000)},${Math.round(pos.getY(i) * 2000)},${Math.round(pos.getZ(i) * 2000)}`;
    const list = at.get(k);
    if (list) list.push(i);
    else at.set(k, [i]);
  }
  const out = new Float32Array(pos.count * 3);
  for (const list of at.values())
    for (const i of list) {
      let x = 0;
      let y = 0;
      let z = 0;
      for (const j of list) {
        if (nor.getX(i) * nor.getX(j) + nor.getY(i) * nor.getY(j) + nor.getZ(i) * nor.getZ(j) < limit) continue;
        x += nor.getX(j);
        y += nor.getY(j);
        z += nor.getZ(j);
      }
      const l = Math.hypot(x, y, z) || 1;
      out.set([x / l, y / l, z / l], i * 3);
    }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
