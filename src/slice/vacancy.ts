import * as THREE from 'three';
import type { Kit } from './kit';
import { agentsBoards, halfPink, lastDays, leftOf, oldPaper } from './leavings';
import { type Room, spots } from './taproom';
import { tools } from './trades';

/**
 * GFX-MAP, step 417: a shop nobody has. White blocks stood for dust sheets and shone in the dark. Now the sheets hang over what was
 * left; the wall keeps the marks of its shelves; and in some the glass has been whitened, in rounds, with a cloth.
 */
const SHEET = 0x8e887b;

/** Where a sheet over something `hw` by `hd` (half) and `top` high at x comes to, `u`, `v` in a round of 1 from its middle. */
export function sheetAt(u: number, v: number, hw: number, hd: number, top: (x: number) => number): [number, number, number] {
  const r = Math.min(1, Math.hypot(u, v));
  const a = Math.atan2(v, u);
  // Square-ish on top, then down and a little out, in folds.
  const s = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)), 0.78);
  const on = Math.min(1, r / 0.62);
  const down = Math.max(0, (r - 0.62) / 0.38);
  const fold = Math.sin(a * 11) * 0.05 + Math.sin(a * 17 + 1) * 0.025;
  const out = on * s;
  const far = 0.02 + down * (0.09 + fold);
  const x = Math.cos(a) * (out * hw + far);
  const y = top(Math.max(-hw, Math.min(hw, Math.cos(a) * out * hw)));
  return [x, y * (1 - down ** 1.25) + 0.012 * down + (1 - down) * 0.012 * Math.sin(u * 9 + v * 7), Math.sin(a) * (out * hd + far)];
}

export function emptyShop(k: Kit, q: Room): void {
  // Step 725: by its name.
  const left = leftOf(q.look);
  if (left === 'going') return lastDays(k, q);
  if (left === 'gone') { oldPaper(k, q); agentsBoards(k, q); }
  if (left === 'coming') halfPink(k, q);
  const { m, w, back, r, box } = tools(k, q);
  const sheet = (x: number, z: number, hw: number, hd: number, top: (x: number) => number): void => {
    const [rings, round] = k.lean ? [6, 34] : [9, 60];
    const pos: number[] = [];
    const at = (i: number, j: number): number[] => {
      const a = (j / round) * Math.PI * 2;
      return sheetAt(Math.cos(a) * (i / rings), Math.sin(a) * (i / rings), hw, hd, top);
    };
    for (let i = 0; i < rings; i++) for (let j = 0; j < round; j++) for (const [p, s] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]] as const) pos.push(...at(i + p, j + s));
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    g = g.translate(x, 0.02, z);
    // Its folds are in the light from the street; nothing else lights it.
    k.add('shop', g, SHEET, (p, n) => (0.5 + 0.32 * Math.max(0, n.y) + 0.34 * Math.max(0, n.z) + 0.12 * n.x) * (0.72 + 0.28 * Math.min(1, p.y / 0.5)));
  };
  // The marks where shelves and pictures were, paler than the rest, a screw left at the corners; a wire out of the wall.
  const marks = Math.max(1, Math.floor(w / 1.7));
  for (let i = 0; i < marks; i++) {
    const x = q.x0 + ((i + 0.5) * w) / marks;
    const mw = Math.min(1.25, w / marks - 0.3);
    for (const y of i % 3 === 1 ? [1.25] : [0.7, 1.2, 1.7, 2.2]) {
      const h = i % 3 === 1 ? 0.8 : 0.05;
      box(x, y, back + 0.012, mw, h, 0.004, i % 3 === 1 ? 0x77736a : 0x7d786e);
      k.fine(() => { for (const e of [-1, 1]) box(x + e * (mw / 2 - 0.06), y + h - 0.03, back + 0.016, 0.014, 0.014, 0.012, 0x26241f); });
    }
  }
  k.fine(() => {
    k.rod('shop', [m + 0.7, 2.3, back + 0.02], [m + 0.74, 1.9, back + 0.1], 0.006, 0x1c1c1e, 4);
    k.rod('shop', [m + 0.74, 1.9, back + 0.1], [m + 0.68, 1.74, back + 0.14], 0.006, 0x1c1c1e, 4);
  });
  // The post on the floor inside the door, for whoever was here before.
  const door = (q.d0 + q.d1) / 2;
  if (q.depth > 1.8) for (let i = 0; i < 7; i++) k.move(door + (r.next() - 0.5) * 0.6, 0.022 + i * 0.002, -1.05 - r.next() * 0.3, () => box(0, 0, 0, 0.22, 0.004, 0.11, [0xb8b4a8, 0xa89c80, 0xa87c7c][i % 3]!), r.next() * 3);
  const places = spots(q, 1.75, 0.88);
  if (left ? left === 'coming' : q.look % 3 === 1) whiten(k, q, r);
  if (q.depth < 2.4 || left === 'coming') return;
  // A counter with the till still on it, a chair and its back, a lamp nobody wanted: by what the sheet makes of them.
  const under: readonly [number, number, (x: number) => number][] = [
    [0.72, 0.34, (x) => (x > 0.3 ? 1.16 : 0.9)],
    [0.36, 0.36, (x) => (x < -0.14 ? 0.95 : 0.5)],
    [0.85, 0.36, (x) => (Math.abs(x) > 0.62 ? 0.66 : 0.46)],
  ];
  places.forEach((x, i) => {
    const [hw, hd, top] = under[(i + q.look) % 3]!;
    sheet(x, i % 2 ? -1.35 : back + 0.85, hw * 0.8, hd * 0.8, top);
  });
  if (w < 4.4) return;
  // Steps, a tray and a roller, tins.
  const side = q.look % 2 ? 1 : -1;
  const lx = side > 0 ? q.x1 - 0.6 : q.x0 + 0.6;
  const lz = back + 1.95;
  if (lz + 0.5 < -0.95 || lx + 0.3 < q.d0 || lx - 0.3 > q.d1) {
    for (const e of [-0.22, 0.22]) for (const f of [-0.42, 0.42]) k.rod('shop', [lx + e, 0.02, lz + f], [lx + e * 0.7, 1.7, lz], 0.02, 0x8a7648);
    for (let i = 1; i < 5; i++) box(lx, i * 0.33, lz + 0.42 - i * 0.082, 0.42 - i * 0.025, 0.025, 0.12, 0x8a7648);
  }
  for (let i = 0; i < 4; i++) k.tube('shop', lx - side * (0.62 + (i % 2) * 0.24), i > 1 ? 0.225 : 0.02, back + 0.5, 0.1, 0.1, 0.2, [0x9a968a, 0x5a5f64, 0x2f5668, 0x9a968a][i]!, 12);
}

/** Whitening rubbed on the inside of the glass in rounds, thin enough for the room to be guessed at. */
function whiten(k: Kit, q: Room, r: { next(): number }): void {
  for (const [a, b] of [[q.x0 + 0.1, q.d0 - 0.1], [q.d1 + 0.1, q.x1 - 0.1]] as const) {
    if (b - a < 0.7) continue;
    for (let x = a + 0.26; x < b - 0.2; x += 0.34)
      for (let y = 0.78; y < 2.2; y += 0.36) {
        const R = 0.17 + r.next() * 0.07;
        const at = [Math.max(a + R, Math.min(b - R, x + (r.next() - 0.5) * 0.12)), y + (r.next() - 0.5) * 0.12] as const;
        const from = r.next() * 6.3;
        // (Step 565: one stroke of the cloth from the middle out, pressed now more, now less; its pieces shorter as it turns tighter.)
        const [turns, lap] = [2.5 + r.next() * 0.6, r.next() * 6.3];
        const edge: [number, number][] = [];
        for (let n = 0; n <= 44; n++) {
          const t = Math.sqrt(n / 44);
          const [turn, wide] = [from + t * turns * Math.PI * 2, 0.028 * Math.min(1, n / 5, (44 - n) / 7) * (1 + 0.5 * Math.sin(n * 0.7 + lap)) + 0.001];
          for (const e of [-1, 1]) edge.push([at[0] + Math.cos(turn) * (R * (0.08 + 0.82 * t) + e * wide), at[1] + Math.sin(turn) * (R * (0.08 + 0.82 * t) + e * wide)]);
        }
        const z = -0.09 - r.next() * 0.02;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(edge.flatMap(([px, py]) => [Math.max(a, Math.min(b, px)), py, z]), 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(edge.length * 2), 2));
        g.setIndex(Array.from({ length: 44 }, (_, n) => [n * 2, n * 2 + 1, n * 2 + 2, n * 2 + 1, n * 2 + 3, n * 2 + 2]).flat());
        g.computeVertexNormals();
        k.add('glassware', g, 0xffffff);
      }
  }
}
