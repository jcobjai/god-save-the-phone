import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { hung } from '../src/slice/hung';
import { Kit } from '../src/slice/kit';
import { SURF_LENS, planFor } from '../src/slice/merge';
import type { ShopSpec } from '../src/slice/shops';
import { shopfront } from '../src/slice/shops';
import { Rng } from '../src/core/rng';
import { CLOTH, SWING, SWING_SUMS } from '../src/slice/swing';
import { sum } from './sums';
import { polePicture } from '../src/slice/slice';
import { readStripe } from '../src/slice/stripes';

const [swingAt, clothAt] = [sum(['w', 't'], SWING_SUMS.sign), sum(['w', 't'], SWING_SUMS.cloth)];

// GFX-MAP, step 114: signs hung as if nailed to the air, and a barber's pole that did not turn.
const PUB: ShopSpec = { id: 't_x', paint: 0x163a2c, accent: 0xe2c060, sign: 'sg:THE CROOKED CROWN', goods: 'pub', door: 0.5, lights: 4, riser: 0.35 };

describe('a sign on its hooks', () => {
  const yaw = 0.9;
  const k = new Kit();
  k.lean = true;
  k.at(new THREE.Matrix4().makeRotationY(yaw).setPosition(40, 0.12, -70), () => hung(k, 8, PUB));
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  it('says of every point which way it swings, along the wall, and how far under the hooks it is', () => {
    const board = parts.get('swing')!;
    expect(board.length).toBeGreaterThan(5);
    const top = Math.max(...board.map((g) => new THREE.Box3().setFromBufferAttribute(g.getAttribute('position') as THREE.BufferAttribute).max.y));
    for (const g of board) {
      const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
      for (let i = 0; i < p.count; i++) {
        // Along the wall is the wall's own x.
        expect(Math.cos(uv.getX(i))).toBeCloseTo(Math.cos(yaw), 4);
        expect(Math.sin(uv.getX(i))).toBeCloseTo(-Math.sin(yaw), 4);
        expect(uv.getY(i)).toBeGreaterThanOrEqual(-0.03);
        expect(uv.getY(i) + p.getY(i)).toBeCloseTo(board[0]!.getAttribute('uv').getY(0) + board[0]!.getAttribute('position').getY(0), 4);
      }
    }
    expect(top).toBeGreaterThan(5);
  });
  it('swings a little and never jerks, no two streets together', () => {
    let most = 0;
    for (let t = 0; t < 120; t += 1 / 60) {
      const a = swingAt(3, t);
      most = Math.max(most, Math.abs(a));
      expect(Math.abs(swingAt(3, t + 1 / 60) - a)).toBeLessThan(0.004);
    }
    expect(most).toBeGreaterThan(SWING.most * 0.5);
    expect(most).toBeLessThanOrEqual(SWING.most);
    expect(Math.abs(swingAt(3, 10) - swingAt(4.5, 10))).toBeGreaterThan(0.001);
  });
  it('is drawn with the rest, marked as one that swings, and does not melt at the lens for it', () => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4 });
    m.userData.swings = true;
    expect(planFor(new Map([['swing', m]])).plan.get('swing')).toEqual({ to: 'surf', data: [0, 0.4, 0, 2] });
    expect(SURF_LENS).toContain('vSurf.w < 1.5');
  });
});

describe('cloth and flowers in the same wind (step 128)', () => {
  const k = new Kit();
  k.lean = true;
  const yaw = 0.9;
  k.at(new THREE.Matrix4().makeRotationY(yaw).setPosition(40, 0.12, -70), () => {
    hung(k, 8, PUB);
    shopfront(k, 8, { ...PUB, goods: 'coffee', awning: { a: 0xffffff, b: 0x204060, drop: 0.5 } }, new Rng(4));
  });
  const parts = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts;
  it('the edge of an awning hangs from its bar and blows in and out of the street, not along it', () => {
    const edge = parts.get('stripedEdge')!;
    expect(edge.length).toBeGreaterThan(10);
    for (const g of edge) {
      const uv = g.getAttribute('uv');
      const drops = Array.from({ length: uv.count }, (_, i) => readStripe(uv.getX(i), uv.getY(i)).down);
      expect(Math.min(...drops)).toBeCloseTo(0, 3); // held at the bar
      expect(Math.max(...drops)).toBeGreaterThan(0.1);
      expect(Math.max(...drops)).toBeLessThan(0.3);
      // The wall's own z.
      expect(Math.cos(readStripe(uv.getX(0), uv.getY(0)).way)).toBeCloseTo(Math.sin(yaw), 4);
      expect(Math.sin(readStripe(uv.getX(0), uv.getY(0)).way)).toBeCloseTo(Math.cos(yaw), 4);
    }
  });
  it('a basket of flowers hangs from its bracket', () => {
    const uv = parts.get('hungLeaf')!.map((g) => g.getAttribute('uv').getY(0));
    expect(Math.min(...uv)).toBeGreaterThan(-0.03); // its chains, from the hook
    expect(Math.max(...uv)).toBeLessThan(1.3);
  });
  it('cloth moves more than a board, never by a jerk, and in a wave along the shop', () => {
    let most = 0;
    for (let t = 0; t < 120; t += 1 / 60) {
      most = Math.max(most, Math.abs(clothAt(3, t)));
      expect(Math.abs(clothAt(3, t + 1 / 60) - clothAt(3, t))).toBeLessThan(0.05);
    }
    expect(most).toBeGreaterThan(SWING.most * 2);
    expect(most).toBeLessThanOrEqual(CLOTH.most);
    expect(Math.abs(clothAt(3, 5) - clothAt(3.5, 5))).toBeGreaterThan(0.01);
  });
  it('and still melts at the lens, as the awning it is the edge of', () => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9 });
    m.userData.swings = m.userData.lensClear = true;
    expect(planFor(new Map([['valance', m]])).plan.get('valance')!.data[3]).toBe(3);
    expect(SURF_LENS).toContain('vSurf.w > 2.5');
  });
});

describe("a barber's pole", () => {
  it('has stripes that meet round the back and end to end, so it can turn for ever', () => {
    const [w, h] = [128, 256];
    const at = polePicture(w, h);
    for (let y = 0; y < h; y++) expect(at(0, y)).toBe(at(w, y));
    for (let x = 0; x < w; x++) expect(at(x, 0)).toBe(at(x, h));
    expect(new Set(Array.from({ length: h }, (_, y) => at(5, y))).size).toBe(3);
  });
});
