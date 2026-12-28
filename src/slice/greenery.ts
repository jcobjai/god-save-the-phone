import * as THREE from 'three';
import { GFX } from '../config';
import type { Rng } from '../core/rng';
import type { Opening } from './facade';
import type { Kit } from './kit';
import { topiary } from './topiary';
import { type TreeLeaf, leafBlades } from './tree';

/**
 * GFX-MAP, step 320: what the people of a house have growing at its front: a clipped bay in a tub each side of the door,
 * or a creeper up the wall and along over the windows.
 */
type V3 = [number, number, number];
const G = GFX.greenery;
const unit = (x: number, y: number, z: number): V3 => {
  const l = Math.hypot(x, y, z) || 1;
  return [x / l, y / l, z / l];
};

/** One each side of a door whose middle is at `mid`, where the front goes that far. */
export function bays(k: Kit, w: number, mid: number, r: Rng): void {
  const cone = r.next() < 0.45;
  const box = G.tubs[r.int(G.tubs.length)]!;
  for (const s of [-1, 1]) if (mid + s * G.beside > 0.2 && mid + s * G.beside < w - 0.2) topiary(k, mid + s * G.beside, 0.2, cone, box, r);
}

/** Step 395: the leaves of a creeper seen close to: three points, a bay between each two, creased down the middle; four triangles each. */
export function lobed(k: Kit, leaves: readonly TreeLeaf[], green: number): void {
  const pos: number[] = [];
  const nor: number[] = [];
  const [a, o, s, p, n] = [0, 1, 2, 3, 4].map(() => new THREE.Vector3()) as [THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3, THREE.Vector3];
  // Down the leaf and out from its middle, as shares of its size.
  const [lobe, bay, tip] = [[0.3, 0.44], [0.5, 0.2], [1, 0]] as const;
  for (const l of leaves) {
    a.set(...l.along).normalize();
    s.crossVectors(a, o.set(...l.out)).normalize();
    o.crossVectors(s, a).normalize();
    const put = (down: number, out: number, way: number): void => {
      p.set(...l.at).addScaledVector(a, down * l.size).addScaledVector(s, out * way * l.size).addScaledVector(o, -Math.abs(out) * 0.3 * l.size);
      pos.push(p.x, p.y, p.z);
      n.copy(o).addScaledVector(s, way * 0.42).normalize();
      nor.push(n.x, n.y, n.z);
    };
    for (const way of [-1, 1])
      for (const [q, r] of (way < 0 ? [[lobe, bay], [bay, tip]] : [[tip, bay], [bay, lobe]]) as (readonly (readonly [number, number])[])[]) {
        put(0, 0, way);
        put(...(q as [number, number]), way);
        put(...(r as [number, number]), way);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  let at = 0;
  k.add('leaf', g, green, () => leaves[Math.floor(at++ / 12)]!.tone);
}

/**
 * A creeper from the ground at `foot`, up between the openings and both ways along the wall over them, hanging a little
 * into their heads. `eaves`: how high there is wall for it; some never got past the ground floor, some are nearly there.
 */
export function creeper(k: Kit, w: number, foot: number, holes: readonly Opening[], eaves: number, r: Rng): void {
  const green = G.creepers[r.int(G.creepers.length)]!;
  const top = eaves < 6 || r.next() < G.low ? 3.84 : 3.84 + (eaves - 4.4) * (0.35 + 0.6 * r.next());
  const wide = 2 + r.next() * 3 + (top - 3.84) * 0.35;
  const [from, to] = [Math.max(0.1, foot - wide), Math.min(w - 0.1, foot + wide * (0.6 + r.next() * 0.6))];
  const open = (x: number, y: number, by: number): boolean => holes.some((o) => x > o.x - by && x < o.x + o.w + by && y > o.y - by && y < o.y + o.h - 0.1);
  // Its stems: two that wind about each other to the head of the ground floor, one along each way from there, and one on up where there is wall.
  const stem = (at: (i: number) => V3, n: number, thick: number): void => {
    let last = at(0);
    for (let i = 1; i <= n; i++) {
      const next = at(i);
      if (!open(next[0], next[1], 0) && !open(last[0], last[1], 0)) k.rod('bark', last, next, thick * (1 - (0.6 * i) / n), 0x4e4034, 5);
      last = next;
    }
  };
  for (const s of [-1, 1]) {
    stem((i) => [foot + s * 0.045 * Math.cos(i * 1.7), i * 0.48, 0.04 + 0.012 * Math.sin(i * 2.1)], 7, 0.026);
    const end = s < 0 ? from : to;
    stem((i) => [foot + ((end - foot) * i) / 5.6, 3.38 + 0.1 * Math.sin(i * 1.9 + s), 0.035], 5, 0.015);
  }
  const leaves: TreeLeaf[] = [];
  /** How high it is at `x`: a heap with an uneven edge. */
  const wave = r.next() * 6;
  const crest = (x: number): number => {
    const t = Math.abs(x - foot) / (x < foot ? foot - from + 0.01 : to - foot + 0.01);
    return 3.3 + (top - 3.3) * Math.max(0, 1 - t ** 1.8) * (0.8 + 0.13 * Math.sin(x * 1.9 + wave) + 0.07 * Math.sin(x * 5.3 + wave * 2));
  };
  /** How far down from the head of the ground floor it hangs there. */
  const hem = (x: number): number => {
    const t = Math.abs(x - foot) / (x < foot ? foot - from + 0.01 : to - foot + 0.01);
    return 3.1 - 0.28 * Math.sin(x * 2.3 + wave) - 0.16 * Math.sin(x * 6.1 + wave) + 0.35 * t - (Math.abs(x - foot) < 0.3 ? 2.6 : 0);
  };
  const n = Math.round((to - from) * (top - 0.3) * G.thick);
  for (let i = 0; i < n; i++) {
    const [x, y] = [from + r.next() * (to - from), 0.3 + r.next() * (top - 0.3)];
    const [up, down] = [crest(x), hem(x)];
    if (y > up || y < down || x < 0.08 || x > w - 0.08 || open(x, y, y > 4 ? 0.02 : -0.04)) continue;
    // Thin at its edge, where it is still on its way.
    if (r.next() > 0.25 + Math.min(1, (up - y) / 0.5) * 0.75) continue;
    const under = r.next() < 0.36 && up - y > 0.2 && y - down > 0.45 && !open(x, y - 0.3, 0.12) && !open(x, y, 0.12);
    const side = r.next() - 0.5;
    leaves.push({
      at: [x, y, under ? 0.03 : 0.07 + r.next() * 0.11], out: unit(side * 0.9, 0.35, 1), along: unit(side * 1.8, -0.75 - r.next() * 0.4, under ? 0.05 : 0.3),
      size: G.leaf * (under ? 2.4 + r.next() * 0.5 : 0.8 + r.next() * 0.5), tone: under ? 0.4 + r.next() * 0.12 : 0.62 + r.next() * 0.65,
    });
  }
  // From over the road a few big leaves do for the many.
  k.fine(() => {
    // The dark ones against the wall are only to hide it.
    leafBlades(k, leaves.filter((l) => l.at[2] === 0.03), () => 1, green);
    lobed(k, leaves.filter((l) => l.at[2] !== 0.03), green);
  });
  k.afar(() => leafBlades(k, leaves.filter((_, i) => i % 6 === 0).map((l) => ({ ...l, size: l.size * 2 })), () => 0.95, green));
}

/**
 * Step 400: a palm in a pot, for a foyer: canes, and fronds that rise and hang over, each a rib with blades down both sides.
 * (No dice: the hand-built street's shops share one stream.)
 */
export function palm(k: Kit, x: number, z: number, shade?: (p: THREE.Vector3, n: THREE.Vector3) => number): void {
  const P = GFX.greenery.palm;
  k.tube('shop', x, 0, z, 0.13, 0.17, 0.34, 0x8a5a38, 14);
  k.tube('shop', x, 0.33, z, 0.185, 0.185, 0.05, 0x9c6a44, 14);
  k.tube('shop', x, 0.36, z, 0.16, 0.16, 0.022, 0x2a2018, 10);
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < P.fronds; i++) {
    const a = i * 2.4;
    // The youngest in the middle stand up; the oldest hang furthest out.
    const age = (i + 0.5) / P.fronds;
    const [reach, crest] = [P.reach * (0.45 + 0.55 * age), P.crest - 0.42 * age];
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3().crossVectors(out, up);
    const on = (t: number): THREE.Vector3 => new THREE.Vector3(x, 0.36, z).addScaledVector(out, 0.03 + reach * t * t * 0.35 + reach * t * 0.62).addScaledVector(up, (crest - 0.36) * (1 - (1 - Math.min(1, t * 1.55)) ** 2) - (t > 0.645 ? (t - 0.645) ** 1.5 * 1.7 * age : 0));
    const green = [0x3f6a34, 0x4f7a3c, 0x34602e][i % 3]!;
    const at: number[] = [];
    // Its rib, a strip on edge to its end.
    for (let s = 0; s < 4; s++) {
      const [p, q, wide] = [on(s / 4), on((s + 1) / 4), 0.009 * (1 - s / 5)];
      const [a0, a1, b0, b1] = [p.clone().addScaledVector(side, -wide), p.clone().addScaledVector(side, wide), q.clone().addScaledVector(side, -wide), q.clone().addScaledVector(side, wide)];
      at.push(...[a0, a1, b1, a0, b1, b0].flatMap((v) => v.toArray()));
    }
    const n = P.blades;
    for (let b = 0; b < n; b++) {
      const t = 0.42 + (0.58 * b) / (n - 1);
      const [p, q] = [on(t), on(Math.min(1, t + 0.045))];
      const long = P.blade * Math.sin(Math.PI * (0.22 + (0.68 * b) / n));
      for (const s of [-1, 1]) {
        const tip = p.clone().addScaledVector(side, s * long * 0.8).addScaledVector(out, long * 0.5).addScaledVector(up, -long * (0.15 + 0.4 * age));
        at.push(...(s > 0 ? [p, q, tip] : [q, p, tip]).flatMap((v) => v.toArray()));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array<number>((at.length / 3) * 2).fill(0), 2));
    g.computeVertexNormals();
    // Darker down in the middle, where the others shade them; and the room's own light.
    k.add('shop', g, green, (p, m) => (0.62 + 0.5 * Math.min(1, Math.hypot(p.x - x, p.z - z) / P.reach)) * (0.86 + 0.24 * Math.abs(m.y)) * (shade ? shade(p, up) : 1));
  }
}
