import * as THREE from 'three';
import { GFX } from '../config';
import { Rng } from '../core/rng';
import { FINGERS, flowerSpots, hedgeClumps } from './fineList';
import type { Kit } from './kit';
import { type TreeLeaf, leafBlades } from './tree';

/**
 * GFX-MAP, step 14: the planters of the closed streets and the finger posts, to the standard of the other fine props
 * (`props.ts` draws them near the camera; `Dressing.ts` keeps the old ones for far off). Each stands at the origin, its
 * front to -z, as the old models do.
 */
export const PLANTER = GFX.furniture.planter;

/**
 * GFX-MAP, step 76: the hedge was round masses and nothing else, which read as plastic balls. Small leaves stand out of the
 * skin of every clump, as on the trees (`treeLeaves`), all round it and over its top, none below the box's rim. Pure.
 */
export function hedgeLeaves(planting: number): TreeLeaf[] {
  const S = PLANTER.sprigs;
  const r = new Rng(S.seed + planting);
  const out: TreeLeaf[] = [];
  for (const c of hedgeClumps(planting)) {
    // From straight up down to the rim: evenly over the skin there is above it.
    const low = Math.max(-1, (PLANTER.height + 0.02 - c.y) / (c.r * 0.85));
    for (let i = 0; i < S.per; i++) {
      const y = low + r.next() * (1 - low);
      const a = r.next() * Math.PI * 2;
      const w = Math.sqrt(Math.max(0, 1 - y * y));
      const d: [number, number, number] = [Math.cos(a) * w, y, Math.sin(a) * w];
      const f = c.r * (S.out[0] + r.next() * (S.out[1] - S.out[0]));
      const along = new THREE.Vector3(d[0] * 0.6 + (r.next() - 0.5) * 1.5, d[1] * 0.6 + (r.next() - 0.35) * 1.1, d[2] * 0.6 + (r.next() - 0.5) * 1.5).normalize();
      out.push({
        at: [c.x + d[0] * f, Math.max(PLANTER.height, c.y + d[1] * f * 0.85), c.z + d[2] * f],
        out: d,
        along: [along.x, along.y, along.z],
        size: S.size[0] + r.next() * (S.size[1] - S.size[0]),
        tone: c.tone * (1 - S.mix / 2 + r.next() * S.mix),
      });
    }
  }
  return out;
}

/** The trough: slatted timber on iron feet, a capping rail, earth, and a low hedge of box with flowers along the front. */
export function planter(k: Kit, planting = 0): void {
  const { length: L, depth: D, height: H } = PLANTER;
  const wood = 0x7a5232;
  for (const x of [-L / 2 + 0.16, L / 2 - 0.16]) k.box('iron', x, 0, 0, 0.14, 0.06, D - 0.06, 0x17181a, 0.01);
  // The lining shows dark between the slats.
  k.box('trim', 0, 0.07, 0, L - 0.05, H - 0.1, D - 0.05, 0x191512);
  const rows = 4;
  const gap = 0.012;
  const slat = (H - 0.06 - 0.04) / rows;
  for (let i = 0; i < rows; i++) {
    const y = 0.06 + i * slat;
    // Each board a little its own colour: they did not all weather alike.
    const c = new THREE.Color(wood).multiplyScalar(0.88 + 0.24 * Math.abs(Math.sin(i * 2.7 + 1))).getHex();
    for (const z of [-D / 2 + 0.012, D / 2 - 0.012]) k.box('timber', 0, y, z, L - 0.02, slat - gap, 0.024, c, 0.004);
    for (const x of [-L / 2 + 0.012, L / 2 - 0.012]) k.box('timber', x, y, 0, 0.024, slat - gap, D - 0.05, c, 0.004);
  }
  for (const x of [-L / 2 + 0.03, L / 2 - 0.03]) for (const z of [-D / 2 + 0.03, D / 2 - 0.03]) k.box('timber', x, 0.03, z, 0.06, H - 0.05, 0.06, 0x5f3f26, 0.006);
  // The capping rail, mitred in effect: two long and two short.
  for (const z of [-D / 2 + 0.04, D / 2 - 0.04]) k.box('timber', 0, H - 0.03, z, L, 0.03, 0.09, 0x6a4529, 0.008);
  for (const x of [-L / 2 + 0.045, L / 2 - 0.045]) k.box('timber', x, H - 0.03, 0, 0.09, 0.03, D - 0.16, 0x6a4529, 0.008);
  k.box('trim', 0, H - 0.07, 0, L - 0.16, 0.03, D - 0.16, 0x2b2118);

  // Box, clipped into a low rounded hedge: lit as round masses, mottled leaf by leaf (as the trees are).
  const v = new THREE.Vector3();
  hedgeClumps(planting).forEach(({ x, z, r, tone }, i) => {
    const g = new THREE.IcosahedronGeometry(r, 2);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    const n = g.getAttribute('normal') as THREE.BufferAttribute;
    for (let q = 0; q < p.count; q++) {
      v.fromBufferAttribute(p, q);
      const w = 1 + 0.09 * Math.sin(v.x * 17 + i * 3) * Math.sin(v.y * 13 + i) + 0.05 * Math.sin(v.z * 31 + v.x * 23);
      n.setXYZ(q, v.x / r, v.y / r, v.z / r);
      p.setXYZ(q, v.x * w, v.y * w * 0.85, v.z * w);
    }
    const y = H + r * 0.55;
    g.translate(x, y, z);
    k.add('crown', g, GFX.tree.leaf, (q, nn) => PLANTER.sprigs.behind * tone * (0.55 + 0.35 * Math.max(0, nn.y) + 0.2 * Math.min(1, Math.max(0, (q.y - H) / (r * 1.4)))) * (0.86 + 0.28 * Math.abs(Math.sin(q.x * 61 + q.y * 53) * Math.sin(q.z * 47 - q.y * 43))));
  });
  const high = GFX.furniture.planter.clumps[0]![2]! * 1.4;
  leafBlades(k, hedgeLeaves(planting), (q, n) => PLANTER.sprigs.light * (0.55 + 0.35 * Math.max(0, n.y) + 0.2 * Math.min(1, Math.max(0, (q.y - H) / high))), GFX.tree.leaf, 'crown');
  // Flowers along the front edge and a few at the back.
  flowerSpots(planting).forEach((spot, i) => {
    const f = { ...spot, y: spot.y + PLANTER.sprigs.lift, r: spot.r * PLANTER.sprigs.bloom };
    // Two rounds of petals, the inner one more upright, and a yellow eye.
    const petals: TreeLeaf[] = [];
    for (const [count, lift, long] of [[6, 0.35, 1.25], [4, 1.2, 0.85]] as const)
      for (let q = 0; q < count; q++) {
        const a = i * 1.7 + ((q + (lift > 1 ? 0.5 : 0)) / count) * Math.PI * 2;
        const l = Math.hypot(1, lift);
        petals.push({ at: [f.x, f.y + f.r * 0.6, f.z], out: [Math.cos(a) * 0.35, 0.937, Math.sin(a) * 0.35], along: [Math.cos(a) / l, lift / l, Math.sin(a) / l], size: f.r * long, tone: lift > 1 ? 1.1 : 0.9 });
      }
    leafBlades(k, petals, () => 1, f.color, 'plastic', true);
    k.ball('plastic', f.x, f.y + f.r * 0.75, f.z, f.r * 0.22, 0xe8b83a, 0.8, 5);
  });
}

/**
 * GFX-MAP, step 77: a tied rubbish sack standing at (x, y, z), `r` its widest and `r * sy * 1.72` to its tie. Full at the foot
 * and flat where it sits, bulging where something in it does, creased towards the neck, the loose end open above the tie.
 */
export function sack(k: Kit, x: number, y: number, z: number, r: number, sy: number, color: number, seed: number): void {
  const rnd = new Rng(700 + seed);
  const tie = r * sy * 1.72;
  // Up the bag: how high (of the tie's height), how wide (of `r`), how deep the creases.
  const rows: readonly (readonly [number, number, number])[] = [[0, 0, 0], [0, 0.72, 0.03], [0.07, 0.9, 0.04], [0.18, 0.99, 0.05], [0.32, 1, 0.06], [0.47, 0.93, 0.08], [0.61, 0.79, 0.11], [0.74, 0.59, 0.16], [0.85, 0.38, 0.22], [0.94, 0.2, 0.24], [1, 0.1, 0.16]];
  const round = 30;
  const lump = [rnd.next() * 6.28, rnd.next() * 6.28, rnd.next() * 6.28] as const;
  const folds = [9 + rnd.int(3), 14 + rnd.int(4)] as const;
  const lean = [(rnd.next() - 0.5) * 0.16 * r, (rnd.next() - 0.5) * 0.16 * r] as const;
  const pos: number[] = [];
  const add = (h: number, w: number, crease: number, i: number): void => {
    const a = (i / round) * Math.PI * 2;
    const t = Math.min(1, h / tie);
    const fold = Math.sin(a * folds[0] + lump[0] + t * 2.2) * 0.6 + Math.sin(a * folds[1] + lump[1] - t * 3.1) * 0.4;
    const full = 1 + (0.06 * Math.sin(a * 2 + lump[2]) + 0.05 * Math.sin(a * 3 + lump[0] + h * 14)) * (1 - t * 0.6);
    const q = w * full * (1 + crease * fold);
    pos.push(x + Math.cos(a) * q + lean[0] * t * t, y + h, z + Math.sin(a) * q + lean[1] * t * t);
  };
  for (const [h, w, crease] of rows) for (let i = 0; i < round; i++) add(h * tie, w * r, crease, i);
  const cloth = (n: number): number[] => {
    const at: number[] = [];
    for (let j = 0; j + 1 < n; j++)
      for (let i = 0; i < round; i++) {
        const [a, b] = [j * round + i, j * round + ((i + 1) % round)];
        at.push(a, a + round, b, b, a + round, b + round);
      }
    return at;
  };
  const piece = (n: number): void => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    g.setIndex(cloth(n));
    g.computeVertexNormals();
    k.add('sack', g, color, (p) => 0.62 + 0.5 * Math.min(1, (p.y - y) / tie));
    pos.length = 0;
  };
  piece(rows.length);
  // The loose end, gathered above the tie and falling open.
  for (const [h, w] of [[0, 0.028], [0.025, 0.026], [0.06, 0.05], [0.1, 0.075]] as const) for (let i = 0; i < round; i++) add(tie + h, w, h > 0.03 ? 0.32 : 0.1, i);
  piece(4);
}

export { FINGERS };

/** A cast-iron post with a finial and four pointed boards, lettered both sides (`face`: the four names in rows, top first). */
export function fingerpost(k: Kit, face: string): void {
  const F = GFX.furniture.finger;
  const iron = 0x17191b;
  const profile: [number, number][] = [[0.14, 0], [0.15, 0.04], [0.15, 0.3], [0.11, 0.36], [0.085, 0.52], [0.1, 0.56], [0.1, 0.6], [0.06, 0.66], [0.055, F.top + 0.2], [0.085, F.top + 0.22], [0.085, F.top + 0.27], [0.05, F.top + 0.3], [0.03, F.top + 0.36], [0, F.top + 0.37]];
  k.add('iron', new THREE.LatheGeometry(profile.map(([a, b]) => new THREE.Vector2(a, b)), 16), iron);
  k.ball('iron', 0, F.top + 0.42, 0, 0.07, iron, 1, 12);
  k.tube('iron', 0, F.top + 0.47, 0, 0.02, 0.004, 0.1, iron, 8);
  const s = new THREE.Shape();
  const h = F.height / 2;
  s.moveTo(0.09, -h);
  s.lineTo(F.length - 0.13, -h);
  s.lineTo(F.length, 0);
  s.lineTo(F.length - 0.13, h);
  s.lineTo(0.09, h);
  s.closePath();
  FINGERS.forEach((f, i) => {
    k.move(0, f.y, 0, () => {
      k.add('paint', new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }).translate(0, 0, -0.015), 0x1d2a24);
      // The collar that clamps it to the post.
      k.tube('iron', 0, -h - 0.01, 0, 0.075, 0.075, F.height + 0.02, iron, 14);
      const v0 = 1 - (i + 1) / FINGERS.length;
      for (const side of [1, -1]) {
        const g = new THREE.PlaneGeometry(F.length - 0.3, F.height - 0.04);
        const uv = g.getAttribute('uv') as THREE.BufferAttribute;
        for (let q = 0; q < uv.count; q++) uv.setY(q, v0 + uv.getY(q) / FINGERS.length);
        if (side < 0) g.rotateY(Math.PI);
        g.translate(0.09 + (F.length - 0.3) / 2 + 0.03, 0, side * 0.017);
        k.add(face, g);
      }
    }, f.turn);
  });
}
