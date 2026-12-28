import * as THREE from 'three';
import { LOOK_WORDS } from '../config';
import type { LookSpot } from '../map/lookSpots';
import { UV_UNITS, tileLayer } from '../map/tiles';
import { lampLit } from './lampMap';
import { applyLook } from './look';

type Line = readonly (readonly [number, number])[];
const oval = (from: number, to: number, x = 0.5, y = 0.5, rx = 0.5, ry = 0.5, n = 10): [number, number][] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (from + ((to - from) * i) / n) * Math.PI * 2;
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry];
  });
/** The letters it takes, stroke by stroke, each in a box one wide and one high. Our own. */
const LETTERS: Record<string, readonly Line[]> = {
  L: [[[0, 1], [0, 0], [1, 0]]],
  O: [oval(0, 1)],
  K: [[[0, 0], [0, 1]], [[1, 1], [0, 0.42]], [[0.35, 0.62], [1, 0]]],
  R: [[[0, 0], [0, 1], [0.5, 1], ...oval(0.25, -0.25, 0.5, 0.74, 0.5, 0.26, 6), [0, 0.48]], [[0.5, 0.48], [1, 0]]],
  I: [[[0.5, 0], [0.5, 1]]],
  G: [[...oval(0.1, 0.92), [1, 0.45], [0.55, 0.45]]],
  H: [[[0, 0], [0, 1]], [[1, 0], [1, 1]], [[0, 0.5], [1, 0.5]]],
  T: [[[0, 1], [1, 1]], [[0.5, 1], [0.5, 0]]],
  E: [[[1, 1], [0, 1], [0, 0], [1, 0]], [[0, 0.5], [0.85, 0.5]]],
  F: [[[1, 1], [0, 1], [0, 0]], [[0, 0.5], [0.85, 0.5]]],
};

/** Both signs, as strokes in metres: to the reader's right, and away from the kerb. */
function sign(right: boolean): Line[] {
  const W = LOOK_WORDS;
  const out: Line[] = [];
  const row = (word: string, y: number): void => {
    const wide = [...word].reduce((s, c) => s + (c === 'I' ? 0 : W.letter) + W.gap, -W.gap);
    let x = -wide / 2;
    for (const c of word) {
      const w = c === 'I' ? 0 : W.letter;
      for (const l of LETTERS[c]!) out.push(l.map(([u, v]) => [x + u * w, y + v * W.high] as const));
      x += w + W.gap;
    }
  };
  const next = W.high + W.gap;
  row('LOOK', W.off + W.arrow.high + W.gap + next);
  row(right ? 'RIGHT' : 'LEFT', W.off + W.arrow.high + W.gap);
  const s = right ? 1 : -1;
  const [l, h, y] = [(s * W.arrow.long) / 2, W.arrow.high / 2, W.off + W.arrow.high / 2];
  out.push([[-l, y], [l, y]], [[l - s * h, y + h], [l, y], [l - s * h, y - h]]);
  return out;
}

/** All of them as one: strokes of the road's own white, that wear as it does. */
export function lookGeometry(spots: readonly LookSpot[]): THREE.BufferGeometry {
  const W = LOOK_WORDS;
  const signs = [sign(false), sign(true)];
  const pos: number[] = [];
  const index: number[] = [];
  for (const s of spots)
    for (const line of signs[s.right ? 1 : 0]!)
      for (let i = 1; i < line.length; i++) {
        const [[ax, ay], [bx, by]] = [line[i - 1]!, line[i]!];
        const l = Math.hypot(bx - ax, by - ay) || 1;
        // A little past its ends, so that a bend has no notch.
        const [ux, uy] = [((bx - ax) / l) * W.stroke * 0.5, ((by - ay) / l) * W.stroke * 0.5];
        const [e, k] = [0.45, pos.length / 3];
        for (const [x, y] of [[ax - ux * e - uy, ay - uy * e + ux], [ax - ux * e + uy, ay - uy * e - ux], [bx + ux * e + uy, by + uy * e - ux], [bx + ux * e - uy, by + uy * e + ux]] as const)
          pos.push(s.x - s.fz * x + s.fx * y, W.y, s.z + s.fx * x + s.fz * y);
        index.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
  const n = pos.length / 3;
  const fill = (v: readonly number[]): Float32Array => Float32Array.from({ length: n * v.length }, (_, i) => v[i % v.length]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(fill([0, 1, 0]), 3));
  g.setAttribute('color', new THREE.BufferAttribute(fill(W.white), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(fill([UV_UNITS * 0.05, 0]), 2));
  g.setAttribute('aTile', new THREE.BufferAttribute(fill([tileLayer('prop_white'), 0, 1, 0]), 4));
  g.setIndex(index);
  return g;
}

export function lookWords(spots: readonly LookSpot[]): THREE.Mesh {
  // The map's own markings' material (`CityMap`).
  const material = lampLit(applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { tiled: true, paint: true }), 'wall');
  const mesh = new THREE.Mesh(lookGeometry(spots), material);
  mesh.name = 'lookWords';
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}
