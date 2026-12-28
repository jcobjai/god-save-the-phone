import * as THREE from 'three';
import { palm } from './greenery';
import type { Kit } from './kit';
import { type Room, spots } from './taproom';
import { tools } from './trades';

/**
 * GFX-MAP, step 420: a bank. It was blue boxes and coloured cards behind the glass. Now the money is held in state: a pig on a
 * cushion, a coin under a dome, a telephone weighed against gold; tellers behind glass and brass; and, open to be admired, the
 * round door of the strongroom.
 */
const GOLD = 0xc79a3e;
const STEEL = 0x8f979c;
const WOOD = 0x4a2f1e;
const lit = (_: THREE.Vector3, n: THREE.Vector3): number => 0.68 + 0.2 * n.y + 0.24 * Math.max(0, n.z) + 0.08 * n.x;

export function bankHall(k: Kit, q: Room): void {
  const { m, w, back, box, pick } = tools(k, q);
  const add = (g: THREE.BufferGeometry, c: number): void => k.add('shop', g, c, lit);
  const ball = (x: number, y: number, z: number, a: number, b: number, c: number, color: number, n = 14): void => {
    const s = k.lean ? Math.max(6, Math.round(n * 0.65)) : n;
    add(new THREE.SphereGeometry(1, s, Math.max(4, Math.round(s * 0.6))).scale(a, b, c).translate(x, y, z), color);
  };
  const tube = (x: number, y: number, z: number, r0: number, r1: number, h: number, c: number, n = 16): void => add(new THREE.CylinderGeometry(r1, r0, h, k.lean ? Math.max(6, Math.round(n * 0.7)) : n).translate(x, y + h / 2, z), c);

  const stand = (x: number, z: number, h: number): void => {
    box(x, 0, z, 0.56, 0.08, 0.56, 0x2a2420);
    box(x, 0.08, z, 0.46, h - 0.14, 0.46, 0xd8d2c4);
    box(x, h - 0.06, z, 0.54, 0.06, 0.54, 0xe9e4d8);
  };
  const cushion = (x: number, y: number, z: number, c: number): void => {
    ball(x, y + 0.05, z, 0.21, 0.055, 0.19, c, 16);
    k.fine(() => { for (const a of [-1, 1]) for (const b of [-1, 1]) ball(x + a * 0.18, y + 0.04, z + b * 0.15, 0.022, 0.022, 0.022, GOLD, 6); });
  };
  const inState: readonly ((x: number, z: number) => void)[] = [
    (x, z) => {
      // The pig.
      stand(x, z, 0.92);
      cushion(x, 0.92, z, 0x7a1626);
      const y = 1.14;
      ball(x, y, z, 0.17, 0.125, 0.12, 0xe3a0a0, 20);
      ball(x + 0.14, y + 0.035, z + 0.02, 0.085, 0.08, 0.08, 0xe3a0a0, 16);
      ball(x + 0.225, y + 0.02, z + 0.03, 0.022, 0.035, 0.038, 0xd08486, 10);
      for (const e of [-1, 1]) {
        ball(x + 0.13, y + 0.115, z + 0.02 + e * 0.045, 0.02, 0.036, 0.024, 0xd08486, 8);
        for (const u of [-0.09, 0.08]) tube(x + u, y - 0.15, z + e * 0.055, 0.024, 0.032, 0.07, 0xd08486, 8);
      }
      k.fine(() => {
        ball(x + 0.19, y + 0.065, z + 0.075, 0.01, 0.011, 0.008, 0x1a1412, 6);
        box(x - 0.02, y + 0.12, z, 0.07, 0.006, 0.012, 0x4a2a2a);
        k.add('shop', new THREE.TorusGeometry(0.022, 0.006, 5, 10).translate(x - 0.175, y + 0.03, z), 0xd08486);
      });
      // Its crown.
      tube(x + 0.12, y + 0.112, z + 0.02, 0.038, 0.044, 0.02, GOLD, 10);
      for (let i = 0; i < 5; i++) tube(x + 0.12 + Math.sin(i * 1.257) * 0.04, y + 0.13, z + 0.02 + Math.cos(i * 1.257) * 0.04, 0.012, 0.001, 0.028, GOLD, 5);
    },
    (x, z) => {
      // A telephone weighed against gold, and found heavier.
      stand(x, z, 0.86);
      const y = 0.86;
      tube(x, y, z, 0.12, 0.09, 0.035, GOLD);
      tube(x, y + 0.03, z, 0.014, 0.012, 0.52, GOLD, 8);
      ball(x, y + 0.57, z, 0.024, 0.03, 0.024, GOLD, 8);
      const [L, H] = [y + 0.47, y + 0.55];
      k.rod('shop', [x - 0.23, L, z], [x + 0.23, H, z], 0.01, GOLD, 6);
      for (const [e, t] of [[-0.23, L], [0.23, H]] as const) {
        const p = t - 0.3;
        for (const a of [0, 2.09, 4.19]) k.rod('shop', [x + e, t, z], [x + e + Math.sin(a) * 0.1, p + 0.02, z + Math.cos(a) * 0.1], 0.003, GOLD, 4);
        tube(x + e, p, z, 0.06, 0.115, 0.025, GOLD);
      }
      k.move(x - 0.23, L - 0.275, z + 0.01, () => {
        k.box('shop', 0, 0, 0, 0.075, 0.15, 0.012, 0x17181c);
        k.box('bulb', 0, 0.008, 0.007, 0.066, 0.134, 0.002, 0x9ac4e8);
      }, 0, -0.25);
      for (let i = 0; i < 5; i++) tube(x + 0.23 + ((i * 7) % 3 - 1) * 0.035, H - 0.275 + i * 0.008, z + ((i * 5) % 3 - 1) * 0.03, 0.026, 0.026, 0.008, 0xe0b848, 10);
    },
    (x, z) => {
      // One coin, on edge, under a dome.
      stand(x, z, 0.98);
      cushion(x, 0.98, z, 0x1c2f5a);
      k.move(x, 1.2, z, () => {
        const flat = (r: number, d: number, at: number, c: number): void => add(new THREE.CylinderGeometry(r, r, d, k.lean ? 18 : 28).rotateX(Math.PI / 2).translate(0, 0, at), c);
        flat(0.105, 0.016, 0, GOLD);
        flat(0.088, 0.006, 0.008, 0xe0b848);
        k.box('shop', 0, -0.05, 0.012, 0.045, 0.09, 0.006, GOLD);
      }, 0.35);
      k.add('glassware', new THREE.SphereGeometry(0.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1).translate(x, 1.2, z), 0xffffff);
      k.add('glassware', new THREE.CylinderGeometry(0.2, 0.2, 0.2, 14, 1, true).translate(x, 1.1, z), 0xffffff);
    },
  ];
  if (q.depth > 0.95) spots(q, 1.35, 0.47).forEach((x, i) => {
    const f = inState[(i + q.look) % inState.length]!;
    f(x, -0.5);
    if (q.depth < 2.2) return;
    // A cord before it, for the crowd that is expected.
    for (const e of [-0.36, 0.36]) { tube(x + e, 0, -0.98, 0.09, 0.08, 0.02, GOLD, 12); tube(x + e, 0.02, -0.98, 0.014, 0.014, 0.6, GOLD, 8); ball(x + e, 0.64, -0.98, 0.026, 0.026, 0.026, GOLD, 8); }
    for (let j = 0; j < 6; j++) {
      const at = (t: number): readonly [number, number, number] => [x - 0.36 + 0.72 * t, 0.58 - 0.16 * 4 * t * (1 - t), -0.98];
      k.rod('shop', at(j / 6), at((j + 1) / 6), 0.014, 0x7a1626, 6);
    }
  });
  if (q.depth < 2.2) {
    // No hall: panelled wall, and a frame of the founder's idea of a telephone.
    for (let x = q.x0 + 0.5; x < q.x1 - 0.3; x += 0.9) { box(x, 0.12, back + 0.02, 0.76, 0.9, 0.02, WOOD); box(x, 1.2, back + 0.02, 0.76, 1.3, 0.02, 0x5a3a26); }
    return;
  }
  // The strongroom at the end away from the door, if there is wall for it.
  const right = m > (q.d0 + q.d1) / 2 || (q.d0 + q.d1) / 2 - m < 0.01;
  const strong = w > 5.4;
  if (strong) {
    const x = right ? q.x1 - 1.35 : q.x0 + 1.35;
    const y = 1.32;
    const ring = (r0: number, r1: number, z: number, d: number, c: number, n = 36): void => {
      const s = new THREE.Shape().absarc(0, 0, r1, 0, Math.PI * 2, false);
      if (r0 > 0) s.holes.push(new THREE.Path().absarc(0, 0, r0, 0, Math.PI * 2, true));
      add(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: k.lean ? 14 : n / 2 }).translate(x, y, z), c);
    };
    box(x, 0, back + 0.03, 2.5, 2.85, 0.05, 0x3a4248);
    ring(0.98, 1.16, back + 0.055, 0.07, 0x6f787e);
    ring(0, 0.98, back + 0.055, 0.03, 0x545c62);
    ring(0, 0.88, back + 0.085, 0.07, STEEL);
    ring(0.6, 0.66, back + 0.155, 0.014, GOLD);
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8; ball(x + Math.cos(a) * 1.07, y + Math.sin(a) * 1.07, back + 0.13, 0.03, 0.03, 0.02, 0xaab2b6, 8); }
    for (let i = 0; i < 8; i++) {
      const [c, s] = [Math.cos((i * Math.PI) / 4 + 0.39), Math.sin((i * Math.PI) / 4 + 0.39)];
      k.rod('shop', [x + c * 0.68, y + s * 0.68, back + 0.175], [x + c * 0.93, y + s * 0.93, back + 0.175], 0.035, 0xc4cacd, 8);
    }
    // The wheel.
    add(new THREE.CylinderGeometry(0.1, 0.12, 0.14, 16).rotateX(Math.PI / 2).translate(x, y, back + 0.22), GOLD);
    add(new THREE.TorusGeometry(0.31, 0.022, 6, k.lean ? 20 : 32).translate(x, y, back + 0.28), GOLD);
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5 + 0.3; k.rod('shop', [x, y, back + 0.28], [x + Math.cos(a) * 0.38, y + Math.sin(a) * 0.38, back + 0.28], 0.015, GOLD, 6); ball(x + Math.cos(a) * 0.38, y + Math.sin(a) * 0.38, back + 0.28, 0.026, 0.026, 0.026, GOLD, 8); }
    // Hinges on the outer side, a lamp either side of it, and one of the staff to stand by.
    const h = right ? 1 : -1;
    for (const e of [-0.45, 0.45]) box(x + h * 1.08, y + e - 0.13, back + 0.13, 0.22, 0.26, 0.15, 0x6f787e);
    for (const e of [-1.12, 1.12]) k.box('bulb', x + e, 2.35, back + 0.09, 0.07, 0.24, 0.06, 0xffe2b0);
    k.somebody(x - h * 0.95, 0, back + 0.62, 0, 0x1c2f4a, 0x1c2f4a);
  }
  // Tellers: a wooden counter, glass between brass, a lamp with a green shade at each.
  const [a, b] = strong ? (right ? [q.x0 + 0.35, q.x1 - 2.8] : [q.x0 + 2.8, q.x1 - 0.35]) : [q.x0 + 0.4, q.x1 - 0.4];
  const [cm, cw, cz] = [(a + b) / 2, b - a, back + 1.02];
  box(cm, 0, cz, cw, 1.04, 0.42, WOOD);
  box(cm, 0, cz + 0.215, cw, 0.1, 0.02, 0x2a1a10);
  box(cm, 1.04, cz, cw + 0.05, 0.05, 0.54, 0xd8d4c8);
  const n = Math.max(1, Math.floor(cw / 1.05));
  for (let i = 0; i <= n; i++) {
    const x = a + 0.03 + ((cw - 0.06) * i) / n;
    tube(x, 1.09, cz, 0.022, 0.022, 0.92, GOLD, 8);
    ball(x, 2.06, cz, 0.035, 0.04, 0.035, GOLD, 8);
  }
  box(cm, 1.98, cz, cw, 0.05, 0.05, GOLD);
  for (let i = 0; i < n; i++) {
    const x = a + (cw * (i + 0.5)) / n;
    const u = cw / n;
    k.add('glassware', new THREE.PlaneGeometry(u - 0.08, 0.72).translate(x, 1.62, cz), 0xffffff);
    box(x, 0.2, cz + 0.212, u - 0.16, 0.68, 0.012, 0x5f4030);
    box(x, 0.28, cz + 0.22, u - 0.32, 0.52, 0.01, WOOD);
    k.fine(() => {
      tube(x + u * 0.28, 1.09, cz - 0.12, 0.05, 0.04, 0.015, GOLD, 10);
      k.rod('shop', [x + u * 0.28, 1.1, cz - 0.12], [x + u * 0.28, 1.36, cz - 0.12], 0.008, GOLD, 5);
      k.tube('bulb', x + u * 0.28, 1.35, cz - 0.12, 0.085, 0.045, 0.07, 0x4fa870, 10);
      for (let j = 0; j < 3; j++) box(x - 0.12 + j * 0.05, 1.09, cz + 0.17, 0.045, 0.012 + j * 0.008, 0.045, 0xe0b848);
    });
    if (i % 2 === 0) k.somebody(x, 0, back + 0.5, 0, 0xe9ecef, 0x1c2f4a);
    // Whoever is being kept waiting.
    if (i % 2 === 0 && q.depth > 3.4) k.somebody(x + 0.1, 0, cz + 0.72, Math.PI, pick([0x2f4f6a, 0xb8a888, 0x8a3a2f, 0x3a3f46]));
  }
  if (w > 4) palm(k, right ? q.x0 + 0.62 : q.x1 - 0.62, -Math.max(1.55, q.depth * 0.45), q.shade);
}
