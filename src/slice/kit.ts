import { type Cut, cutOut } from './cutOut';
import * as THREE from 'three';
import { GFX } from '../config';
import { numbers } from './slim';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import type { MergePlan } from './merge';
import { turnUv } from './turn';

export type V3 = readonly [number, number, number];

/** Parts in a local frame, merged per material. UVs are metres, so a surface is the same size wherever it is used. */
/** Step 467: when a shop's customers are about (`GFX.keepers.trade`). */
export type Trade = 'drink' | 'cafe' | 'shop';
/** Where somebody stands (or sits) in a shop, and in what: `at` is a matrix's sixteen numbers; an apron of 0 is a customer. */
export interface Standing {
  at: number[];
  shirt: number;
  apron: number;
  sit: boolean;
  /** At a table on the pavement. */
  out?: boolean;
  /** What they are drinking (step 113). */
  has?: 'cup' | 'pint' | 'blade' | 'broom' | 'accordion';
  /** Sitting with their hands in their lap: on a bench (step 207). */
  lap?: boolean;
  /** In (or at the tables of) a shop that shuts for the night: gone when its shutter is down (step 424). */
  day?: boolean;
  /** Step 463: at a table of a restaurant only while its share of tables (`tableShare`) is above this; step 467: or a shop's customers, by the hours of its `trade`. */
  party?: number;
  trade?: Trade;
  /** Step 595: a pub, a bar, a tattooist's, a back room: not everybody's dress goes with it (`reserved`). */
  wary?: boolean;
}

/** The mark on a shop window among the panes upstairs: no pane's own u comes near it. */
const SHOP_PANE = 9;

/** Lets the upstairs panes' material draw shop windows too, as clear as `opacity`, where they are marked. */
export function shopPanes(m: THREE.Material, opacity: number): void {
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vShopPane;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvShopPane = step(${(SHOP_PANE / 2).toFixed(1)}, uv.x);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShopPane;').replace('#include <color_fragment>', `#include <color_fragment>\nif (vShopPane > 0.5) diffuseColor.a = ${opacity.toFixed(3)};`);
  };
  m.customProgramCacheKey = () => `${key}-shopPane`;
}

/** Step 439: where a fan blows out (x, y, z) and which way along the ground (x, z). */
export type Vent = readonly [x: number, y: number, z: number, dx: number, dz: number];

export class Kit {
  private readonly parts = new Map<string, THREE.BufferGeometry[]>();
  private readonly stack: THREE.Matrix4[] = [];
  private m = new THREE.Matrix4();
  private readonly c = new THREE.Color();
  private turns: { hub: THREE.Vector3; ux: number; uz: number; fast: boolean } | null = null;
  private swings: { way: number; y: number; by?: number; own?: boolean; striped?: boolean } | null = null;
  /**
   * Built to be seen across the street rather than from the kerb: small bevels square, round things with fewer sides. The
   * studied stretch is full; the rest of the town is lean, or it is ten times the triangles for nothing you can see.
   */
  lean = false;
  /**
   * GFX-FRONTS: when set, a second, lighter set of the same parts is kept as they are made (`buildLite`): the form a front
   * takes from further off. A part is left out of it when its longest side is under `size` m or its second longest under
   * `span` m (in the frame it was made in), or when it is under `denseUnder` m long with more than `dense` triangles a
   * metre (a ball, a ring); bevels go square and tubes lose sides. One pass makes both, so every random choice (which
   * window is open, what is in the shop) is the same in the two.
   */
  lite: { size: number; span: number; sides: number; dense: number; denseUnder: number } | null = null;
  private readonly liteParts = new Map<string, THREE.BufferGeometry[]>();
  /** Which set the next part goes to: both, the full one only, the lite one only. */
  private into: 'both' | 'full' | 'lite' = 'both';
  private readonly ext = new THREE.Vector3();
  /** Where somebody stands (or sits), and in what. */
  readonly people: { at: THREE.Matrix4; shirt: number; apron: number; sit: boolean; day?: boolean; party?: number; trade?: Trade; wary?: boolean }[] = [];

  /** What blows out of its walls (`vent`). */
  readonly vents: Vent[] = [];

  /** `within`: the frame and the span of its z that parts must stay in. */
  private keep: { inv: THREE.Matrix4; z0: number; z1: number; x0: number; x1: number } | null = null;
  private readonly kp = new THREE.Vector3();

  /** Build in this frame, leaving out every part (and person) that reaches outside z0..z1 of it: a room shallower than its furniture. */
  within(z0: number, z1: number, build: () => void, x0 = -Infinity, x1 = Infinity): void {
    const was = this.keep;
    this.keep = { inv: this.m.clone().invert(), z0, z1, x0, x1 };
    build();
    this.keep = was;
  }

  /** Stretches (x0, x1) of a front that stand behind another building: what lies wholly in one, under `top` m, is left out (`sparing`). */
  private spare: { inv: THREE.Matrix4; spans: readonly (readonly [number, number])[]; top: number } | null = null;

  /** Build in this frame, leaving out every part (and person) that lies in one of `spans` along it and under `top` m. */
  sparing(spans: readonly (readonly [number, number])[], top: number, build: () => void): void {
    const was = this.spare;
    this.spare = { inv: this.m.clone().invert(), spans, top };
    build();
    this.spare = was;
  }

  /** Rectangles of the face (x along, y up) that another front stands before (`cutting`). */
  private cuts: { inv: THREE.Matrix4; of: readonly Cut[] } | null = null;

  /** Step 374: build in this frame with these cut clean out of whatever is at its face; what is further back than a wall is thick stays. */
  cutting(of: readonly Cut[], build: () => void): void {
    const was = this.cuts;
    this.cuts = { inv: this.m.clone().invert(), of };
    build();
    this.cuts = was;
  }

  /** What narrows a room to its back (`narrowing`). */
  private taper: { inv: THREE.Matrix4; to: THREE.Matrix4; x0: number; x1: number; depth: number; p0: number; p1: number } | null = null;

  /** Build in this frame, all that is behind its face (z < 0) drawn in towards the back: by `p0` and `p1` m at x0 and x1, `depth` m back. */
  narrowing(x0: number, x1: number, depth: number, p0: number, p1: number, build: () => void): void {
    const was = this.taper;
    this.taper = { inv: this.m.clone().invert(), to: this.m.clone(), x0, x1, depth, p0, p1 };
    build();
    this.taper = was;
  }

  /** Where the narrowing puts a point of the model. */
  private narrowed(p: THREE.Vector3): THREE.Vector3 {
    const n = this.taper!;
    p.applyMatrix4(n.inv);
    const t = Math.min(1, Math.max(0, -p.z / n.depth));
    p.x += (t * (n.p0 * (n.x1 - p.x) - n.p1 * (p.x - n.x0))) / (n.x1 - n.x0);
    return p.applyMatrix4(n.to);
  }

  somebody(x: number, y: number, z: number, yaw: number, shirt: number, apron = 0, sit = false, has?: Standing['has']): void {
    if (this.keep) {
      const at = this.kp.set(x, y, z).applyMatrix4(this.m).applyMatrix4(this.keep.inv);
      if (at.z - 0.3 < this.keep.z0 || at.z + 0.3 > this.keep.z1 || at.x - 0.22 < this.keep.x0 || at.x + 0.22 > this.keep.x1) return;
    }
    const at = this.m.clone().multiply(new THREE.Matrix4().makeRotationY(yaw + Math.PI).setPosition(x, y, z));
    if (this.spare) {
      const { x } = this.kp.setFromMatrixPosition(at).applyMatrix4(this.spare.inv);
      if (this.spare.spans.some(([a, b]) => x > a - 0.2 && x < b + 0.2)) return;
    }
    if (this.taper) at.setPosition(this.narrowed(new THREE.Vector3().setFromMatrixPosition(at)));
    this.people.push({ at, shirt, apron, sit, ...(has ? { has } : {}) });
  }

  /** Step 439: something here blows steam out from (x, y, z), away from the wall; not where another house stands before it. */
  vent(x: number, y: number, z: number): void {
    const p = this.kp.set(x, y, z).applyMatrix4(this.m);
    const at = p.toArray();
    if (this.spare) {
      p.applyMatrix4(this.spare.inv);
      if (p.y < this.spare.top && this.spare.spans.some(([a, b]) => p.x > a && p.x < b)) return;
    }
    if (this.cuts) {
      p.fromArray(at).applyMatrix4(this.cuts.inv);
      if (this.cuts.of.some((c) => p.x > c.x0 && p.x < c.x1 && p.y > c.y0 && p.y < c.y1)) return;
    }
    const e = this.m.elements;
    const l = Math.hypot(e[8]!, e[10]!) || 1;
    this.vents.push([at[0]!, at[1]!, at[2]!, e[8]! / l, e[10]! / l]);
  }

  /** Who is in, as plain numbers. */
  standing(): Standing[] {
    return this.people.map((q) => ({ ...q, at: q.at.toArray() }));
  }

  /** Work in a frame: origin, and yaw (or a whole matrix). */
  at(frame: THREE.Matrix4, build: () => void): void {
    this.stack.push(this.m);
    this.m = this.m.clone().multiply(frame);
    build();
    this.m = this.stack.pop()!;
  }
  move(x: number, y: number, z: number, build: () => void, yaw = 0, pitch = 0, roll = 0): void {
    this.at(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(x, y, z), build);
  }

  /** What `build` makes swings from (0, y, 0) and along x, or `out` and back along z (`swing.ts`): only for a material whose UVs are not read. */
  swinging(y: number, build: () => void, out = false): void {
    const e = this.m.elements;
    this.swings = { way: out ? Math.atan2(e[10]!, e[8]!) : Math.atan2(e[2]!, e[0]!), y: e[5]! * y + e[13]! };
    build();
    this.swings = null;
  }

  /** As `swinging`, out of the wall, for striped cloth: its own UVs (`stripes.ts`) are kept with it. */
  swingingStriped(y: number, build: () => void): void {
    const e = this.m.elements;
    this.swings = { way: Math.atan2(e[10]!, e[8]!), y: e[5]! * y + e[13]!, striped: true };
    build();
    this.swings = null;
  }

  /** What `build` makes goes round (x, y) in the wall's plane (`swing.ts`): for the materials `turn` (unlit) and `fan` only. */
  turning(x: number, y: number, build: () => void, fast = false): void {
    const e = this.m.elements;
    const hub = new THREE.Vector3(x, y, 0).applyMatrix4(this.m);
    const L = Math.hypot(e[0]!, e[2]!);
    this.turns = { hub, ux: e[0]! / L, uz: e[2]! / L, fast };
    build();
    this.turns = null;
  }

  /** What `build` makes is cloth that flies along x (`out`: along z), each point as far under what holds it as its own second UV says (step 379). */
  flying(build: () => void, out = false): void {
    const e = this.m.elements;
    this.swings = { way: out ? Math.atan2(e[10]!, e[8]!) : Math.atan2(e[2]!, e[0]!), y: 0, own: true };
    build();
    this.swings = null;
  }

  /** What `build` makes grows from height `y` and leans downwind as the trees do, `by` times the square of how far (m) from there it is (step 269). */
  blowing(y: number, by: number, build: () => void): void {
    const e = this.m.elements;
    this.swings = { way: Math.PI / 2 - GFX.tree.wind.way, y: e[5]! * y + e[13]!, by };
    build();
    this.swings = null;
  }

  /** Any geometry. Vertex colour is `color`, darkened by `shade(x, y, z, normal)` if given. */
  add(mat: string, g: THREE.BufferGeometry, color: number = 0xffffff, shade?: (p: THREE.Vector3, n: THREE.Vector3) => number): void {
    // Step 519: numbers of its own for each corner, to ride where its colour would.
    const marks = g.userData.marks as number[] | undefined;
    const order = marks && g.index ? [...g.index.array] : null;
    let geo = g.index ? g.toNonIndexed() : g;
    if (geo === g) geo = g.clone();
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    geo.clearGroups();
    geo.morphAttributes = {};
    if (!geo.getAttribute('normal')) geo.computeVertexNormals();
    let n = geo.getAttribute('position').count;
    if (!geo.getAttribute('uv')) geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
    this.c.set(color);
    const col = new Float32Array(n * 3);
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      let k = 1;
      if (shade) k = shade(p.fromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute, i), q.fromBufferAttribute(geo.getAttribute('normal') as THREE.BufferAttribute, i));
      col[i * 3] = this.c.r * k;
      col[i * 3 + 1] = this.c.g * k;
      col[i * 3 + 2] = this.c.b * k;
    }
    if (marks) for (let i = 0; i < n * 3; i++) col[i] = marks[(order ? order[Math.floor(i / 3)]! : Math.floor(i / 3)) * 3 + (i % 3)]!;
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    let lite = false;
    if (this.lite && this.into !== 'full') {
      geo.computeBoundingBox();
      const e = geo.boundingBox!.getSize(this.ext);
      const long = Math.max(e.x, e.y, e.z);
      const mid = e.x + e.y + e.z - long - Math.min(e.x, e.y, e.z);
      lite = this.kept || long >= this.lite.size && mid >= this.lite.span && !(long < this.lite.denseUnder && n / 3 > this.lite.dense * long);
      geo.boundingBox = null;
    }
    geo.applyMatrix4(this.m);
    if (this.turns) {
      const pos = geo.getAttribute('position');
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      const { hub, ux, uz, fast } = this.turns;
      const way = Math.atan2(uz, ux);
      for (let i = 0; i < n; i++) uv.setXY(i, ...turnUv(way, (pos.getX(i) - hub.x) * ux + (pos.getZ(i) - hub.z) * uz, pos.getY(i) - hub.y, fast));
    }
    if (this.swings) {
      const pos = geo.getAttribute('position');
      const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
      const { way, y, by, own, striped } = this.swings;
      if (striped) for (let i = 0; i < n; i++) uv.setXY(i, uv.getX(i) + way, uv.getY(i) + y - pos.getY(i));
      else for (let i = 0; i < n; i++) uv.setXY(i, way, own ? uv.getY(i) : by === undefined ? y - pos.getY(i) : by * (y - pos.getY(i)) ** 2);
    }
    if (this.keep) {
      const { inv, z0, z1, x0, x1 } = this.keep;
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      const outside = (from: number, to: number): boolean => {
        for (let i = from; i < to; i++) {
          const q = this.kp.fromBufferAttribute(pos, i).applyMatrix4(inv);
          if (q.z < z0 - 1e-4 || q.z > z1 + 1e-4 || q.x < x0 - 0.02 || q.x > x1 + 0.02) return true;
        }
        return false;
      };
      // Step 569: many things in one part (`userData.loose`: the corner each begins at) are asked one by one.
      const loose = g.index ? undefined : (g.userData.loose as readonly number[] | undefined);
      if (loose) {
        const held = loose.map((from, i) => [from, loose[i + 1] ?? n] as const).filter(([from, to]) => !outside(from, to));
        if (!held.length) return;
        if (held.length < loose.length) {
          for (const name of ['position', 'normal', 'uv', 'color']) {
            const at = geo.getAttribute(name) as THREE.BufferAttribute;
            geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(held.flatMap(([from, to]) => [...at.array.slice(from * at.itemSize, to * at.itemSize)])), at.itemSize));
          }
          n = geo.getAttribute('position').count;
        }
      } else if (outside(0, n)) return;
    }
    if (this.spare) {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      let [x0, x1, y1] = [Infinity, -Infinity, -Infinity];
      for (let i = 0; i < n; i++) {
        const q = this.kp.fromBufferAttribute(pos, i).applyMatrix4(this.spare.inv);
        x0 = Math.min(x0, q.x);
        x1 = Math.max(x1, q.x);
        y1 = Math.max(y1, q.y);
      }
      // (A post stands a little out from the end of its front.)
      if (y1 < this.spare.top && this.spare.spans.some(([a, b]) => x0 > a - 0.25 && x1 < b + 0.25)) return;
    }
    if (this.cuts) {
      const left = cutOut(geo, this.cuts.inv, this.cuts.of);
      if (!left) return;
      geo = left;
    }
    if (this.taper) {
      const pos = geo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < n; i++) {
        this.narrowed(this.kp.fromBufferAttribute(pos, i));
        pos.setXYZ(i, this.kp.x, this.kp.y, this.kp.z);
      }
    }
    if (this.into !== 'lite') {
      const list = this.parts.get(mat);
      if (list) list.push(geo);
      else this.parts.set(mat, [geo]);
    }
    if (lite) {
      const list = this.liteParts.get(mat);
      if (list) list.push(geo);
      else this.liteParts.set(mat, [geo]);
    }
  }

  /** Make a part twice: as it is for the full form, and a plainer one for the lite form (when there is one). */
  twice(plain: boolean, make: (lite: boolean) => void): void {
    if (!this.lite || !plain || this.into !== 'both') return make(false);
    this.into = 'full';
    make(false);
    this.into = 'lite';
    make(true);
    this.into = 'both';
  }

  /** Parts too fine to see from across the street (a cable, a lamp's arm): the full form only. */
  fine(build: () => void): void {
    const was = this.into;
    this.into = 'full';
    build();
    this.into = was;
  }

  /** What stands for fine parts from across the street: the lite form only, however small (step 276). */
  private kept = false;
  afar(build: () => void): void {
    if (!this.lite || this.into === 'full') return;
    const was = this.into;
    this.into = 'lite';
    this.kept = true;
    build();
    this.kept = false;
    this.into = was;
  }

  /** Box by its centre in x and z and its foot in y; UVs in metres. `round` bevels it. */
  box(mat: string, x: number, y: number, z: number, w: number, h: number, d: number, color = 0xffffff, round = 0, shade?: (p: THREE.Vector3, n: THREE.Vector3) => number): void {
    if (this.lean && round < 0.05) round = 0;
    this.twice(round > 0, (lite) => {
      const g: THREE.BufferGeometry = round > 0 && !lite ? new RoundedBoxGeometry(w, h, d, this.lean ? 1 : 2, Math.min(round, w / 2.01, h / 2.01, d / 2.01)) : new THREE.BoxGeometry(w, h, d);
      g.translate(x, y + h / 2, z);
      metreUvs(g);
      this.add(mat, g, color, shade);
    });
  }
  /** Upright (or turned) tapered tube. */
  tube(mat: string, x: number, y: number, z: number, r0: number, r1: number, h: number, color = 0xffffff, n = 20, open = false): void {
    // (Step 564: a thin disc on its edge shows its whole outline.)
    const face = h < Math.max(r0, r1) * 0.4 && Math.max(r0, r1) > 0.06 && Math.abs(this.m.elements[5]!) < 0.3;
    // (Step 576: and one lying flat shows it from above: a table, a stool. Below the eye its under side is never seen.)
    const flat = this.lean && !face && !open && h < Math.max(r0, r1) * 0.4 && Math.max(r0, r1) >= 0.16 && this.m.elements[5]! > 0.95;
    const low = flat && y + this.m.elements[13]! < 1;
    const sides = this.lean ? (face ? Math.max(16, Math.min(24, n)) : flat ? Math.max(10, Math.min(16, Math.round(n / 1.55))) : Math.max(5, Math.round(n / 2.5))) : n;
    this.twice(sides > (this.lite?.sides ?? sides), (lite) => {
      const g = new THREE.CylinderGeometry(r1, r0, h, lite ? this.lite!.sides : sides, 1, open);
      if (low && r0 > 0) g.setIndex(Array.from(g.index!.array).slice(0, g.groups.at(-1)!.start));
      g.translate(x, y + h / 2, z);
      this.add(mat, g, color);
    });
  }
  /** Straight rod between two points. (`open`: without its ends, for what is as thin as a finger or stands between two floors.) */
  rod(mat: string, a: V3, b: V3, r: number, color = 0xffffff, n = 10, open = false): void {
    const A = new THREE.Vector3(...a);
    const d = new THREE.Vector3(...b).sub(A);
    const len = d.length();
    const sides = this.lean ? Math.max(4, Math.round(n / 2)) : n;
    this.twice(sides > 4, (lite) => {
      const g = new THREE.CylinderGeometry(r, r, len, lite ? 4 : sides, 1, open);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().divideScalar(len)));
      g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2);
      this.add(mat, g, color);
    });
  }
  ball(mat: string, x: number, y: number, z: number, r: number, color = 0xffffff, sy = 1, n = 14): void {
    if (this.lean) n = Math.max(6, Math.round(n / 2));
    const g = new THREE.SphereGeometry(r, n, Math.max(this.lean ? 4 : 6, n - 4));
    g.scale(1, sy, 1);
    g.translate(x, y, z);
    this.add(mat, g, color);
  }
  /** A moulding: profile of (out, up) points run along x. */
  moulding(mat: string, x0: number, x1: number, y: number, z: number, profile: readonly (readonly [number, number])[], color = 0xffffff, ends = true): void {
    const pos: number[] = [];
    const uv: number[] = [];
    let run = 0;
    for (let i = 0; i + 1 < profile.length; i++) {
      const [z0, y0] = profile[i]!;
      const [z1, y1] = profile[i + 1]!;
      const step = Math.hypot(z1 - z0, y1 - y0);
      pos.push(x0, y + y0, z + z0, x1, y + y0, z + z0, x1, y + y1, z + z1, x0, y + y0, z + z0, x1, y + y1, z + z1, x0, y + y1, z + z1);
      uv.push(x0, run, x1, run, x1, run + step, x0, run, x1, run + step, x0, run + step);
      run += step;
    }
    if (ends) {
      const flat = profile.map(([a, b]) => new THREE.Vector2(a, b));
      const closed = [...flat, new THREE.Vector2(0, flat[flat.length - 1]!.y), new THREE.Vector2(0, flat[0]!.y)];
      for (const [x, flip] of [[x0, false], [x1, true]] as const)
        for (const t of THREE.ShapeUtils.triangulateShape(closed, [])) {
          const order = flip ? [t[0]!, t[2]!, t[1]!] : [t[0]!, t[1]!, t[2]!];
          for (const k of order) {
            pos.push(x, y + closed[k]!.y, z + closed[k]!.x);
            uv.push(closed[k]!.x, closed[k]!.y);
          }
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.add(mat, g, color);
  }
  /** A flat panel facing +z with its whole texture on it. */
  sheet(mat: string, x: number, y: number, z: number, w: number, h: number, color = 0xffffff): void {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(x, y + h / 2, z);
    this.add(mat, g, color);
  }
  poly(mat: string, points: readonly V3[], color = 0xffffff, uvs?: readonly (readonly [number, number])[]): void {
    const pos: number[] = [];
    const uv: number[] = [];
    for (let i = 1; i + 1 < points.length; i++)
      for (const k of [0, i, i + 1]) {
        pos.push(...points[k]!);
        const t = uvs?.[k] ?? [points[k]![0], points[k]![1]];
        uv.push(t[0], t[1]);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    this.add(mat, g, color);
  }

  /** `plan` (GFX-MAP): materials that can share a draw are built as one mesh (`src/slice/merge.ts`). */
  build(materials: ReadonlyMap<string, THREE.Material>, plan?: MergePlan): THREE.Group {
    return Kit.meshes(this.pack(false, plan), materials, true);
  }

  /** GFX-FRONTS: the lighter form (see `lite`). It throws no shadow: the full form or the baked blocks do that. */
  buildLite(materials: ReadonlyMap<string, THREE.Material>, plan?: MergePlan): THREE.Group {
    return Kit.meshes(this.pack(true, plan), materials, false);
  }

  /**
   * Everything made so far, merged: one run of numbers for each material it is drawn with (its own, or the one the plan
   * gives it). Needs no page and no renderer, so a worker can do it (`frontWorker.ts`).
   */
  pack(lite: boolean, plan?: MergePlan): Packed[] {
    const made = lite ? this.liteParts : this.parts;
    const parts = new Map<string, { list: THREE.BufferGeometry[]; from: string[] }>();
    for (const [name, list] of made) {
      // Step 216: from afar the shop windows go with the panes upstairs, marked so that they stay as clear as they are (`shopPanes`).
      const to = lite && plan && name === 'glass' ? 'paneGlass' : (plan?.get(name)?.to ?? name);
      let p = parts.get(to);
      if (!p) parts.set(to, (p = { list: [], from: [] }));
      for (const g of list) {
        p.list.push(g);
        p.from.push(name);
      }
    }
    const out: Packed[] = [];
    for (const [name, { list, from }] of parts) {
      const geometry = mergeGeometries(list);
      if (!geometry) throw new Error(`slice: cannot merge "${name}"`);
      let surf: Float32Array | null = null;
      if (plan?.has(from[0]!)) {
        // The parts are shared with the other form, so the numbers go on the merged copy: each part's run of vertices.
        const n = geometry.getAttribute('position').count;
        surf = new Float32Array(n * 4);
        const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
        let at = 0;
        list.forEach((g, k) => {
          const { data, repeat } = plan.get(from[k]!)!;
          const end = at + g.getAttribute('position').count;
          for (let i = at; i < end; i++) {
            surf!.set(data, i * 4);
            if (repeat) uv.setXY(i, uv.getX(i) * repeat[0], uv.getY(i) * repeat[1]);
          }
          at = end;
        });
      }
      if (name === 'paneGlass' && from.includes('glass')) {
        const uv = geometry.getAttribute('uv') as THREE.BufferAttribute;
        let at = 0;
        list.forEach((g, k) => {
          const end = at + g.getAttribute('position').count;
          if (from[k] === 'glass') for (let i = at; i < end; i++) uv.setX(i, SHOP_PANE);
          at = end;
        });
      }
      geometry.computeBoundingSphere();
      const s = geometry.boundingSphere!;
      const of = (k: string): Float32Array => geometry.getAttribute(k).array as Float32Array;
      out.push({ name, position: of('position'), normal: of('normal'), uv: of('uv'), color: of('color'), surf, sphere: [s.center.x, s.center.y, s.center.z, s.radius] });
    }
    return out;
  }

  /** Meshes of what `pack` gave, one a material. */
  static meshes(packed: readonly Packed[], materials: ReadonlyMap<string, THREE.Material>, casts: boolean): THREE.Group {
    const root = new THREE.Group();
    for (const p of packed) {
      const material = materials.get(p.name);
      if (!material) throw new Error(`slice: no material "${p.name}"`);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
      geometry.setAttribute('normal', numbers(p.normal, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
      geometry.setAttribute('color', numbers(p.color, 3));
      if (p.surf) geometry.setAttribute('aSurf', numbers(p.surf, 4));
      if (p.index) geometry.setIndex(new THREE.BufferAttribute(p.index, 1));
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.sphere[0], p.sphere[1], p.sphere[2]), p.sphere[3]);
      const mesh = new THREE.Mesh(geometry, material);
      mesh.name = `slice_${p.name}`;
      mesh.castShadow = casts && material.userData.flat !== true && !material.transparent && !(material instanceof THREE.MeshBasicMaterial);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    return root;
  }
}

/** One material's share of a kit, merged (`Kit.pack`): plain numbers, so it can cross from a worker. */
export interface Packed {
  name: string;
  position: Float32Array;
  /** Three a point as floats; four as bytes or half floats, once made `slim`. */
  normal: Float32Array | Int8Array;
  uv: Float32Array;
  color: Float32Array | Uint16Array;
  /** `aSurf`, where the material is one the plan merges. */
  surf: Float32Array | Uint16Array | null;
  /** MOBILE: the order the points are drawn in, where those that repeat are kept once (`joined`). */
  index?: Uint16Array | Uint32Array;
  /** Bounding sphere: centre and radius. */
  sphere: readonly [number, number, number, number];
}

/**
 * What was packed before the merge plan was known, merged to it: the same as packing with the plan in the first place
 * (`tests/stretch.test.ts`).
 */
export function planned(packed: readonly Packed[], plan?: MergePlan): Packed[] {
  if (!plan) return [...packed];
  const groups = new Map<string, Packed[]>();
  for (const p of packed) {
    const to = plan.get(p.name)?.to ?? p.name;
    const g = groups.get(to);
    if (g) g.push(p);
    else groups.set(to, [p]);
  }
  return [...groups].map(([name, list]) => {
    if (!plan.has(list[0]!.name)) return list[0]!;
    const join = <A extends Float32Array | Int8Array | Uint16Array>(of: (p: Packed) => A): A => {
      const out = new (of(list[0]!).constructor as new (n: number) => A)(list.reduce((n, p) => n + of(p).length, 0));
      let at = 0;
      for (const p of list) {
        out.set(of(p), at);
        at += of(p).length;
      }
      return out;
    };
    const position = join((p) => p.position);
    const uv = join((p) => p.uv);
    const thin = !(list[0]!.normal instanceof Float32Array);
    const surf = new (thin ? Uint16Array : Float32Array)((position.length / 3) * 4);
    let at = 0;
    for (const p of list) {
      const { data: floats, repeat } = plan.get(p.name)!;
      const data = thin ? floats.map((v) => THREE.DataUtils.toHalfFloat(v)) : floats;
      const end = at + p.position.length / 3;
      for (let i = at; i < end; i++) {
        surf.set(data, i * 4);
        if (repeat) {
          uv[i * 2]! *= repeat[0];
          uv[i * 2 + 1]! *= repeat[1];
        }
      }
      at = end;
    }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.computeBoundingSphere();
    const s = g.boundingSphere!;
    return { name, position, normal: join((p) => p.normal), uv, color: join((p) => p.color), surf, sphere: [s.center.x, s.center.y, s.center.z, s.radius] as const };
  });
}

/** UVs from whichever way each face looks, in metres. */
export function metreUvs(g: THREE.BufferGeometry): void {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    const along = ax > ay && ax > az;
    uv[i * 2] = along ? p.getZ(i) : p.getX(i);
    uv[i * 2 + 1] = ay > ax && ay > az ? p.getZ(i) : p.getY(i);
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Frame with its origin at `a`, x towards `b`, y up and z out to the street. */
export function wallFrame(a: readonly [number, number], b: readonly [number, number], y: number): { frame: THREE.Matrix4; length: number } {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const X = new THREE.Vector3((b[0] - a[0]) / length, 0, (b[1] - a[1]) / length);
  const Z = new THREE.Vector3(-X.z, 0, X.x);
  return { frame: new THREE.Matrix4().makeBasis(X, new THREE.Vector3(0, 1, 0), Z).setPosition(a[0], y, a[1]), length };
}
