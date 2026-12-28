import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { PED_MODEL, THROW } from '../src/config';
import { phoneBody, phoneScreen } from '../src/render/phone';
import { ThrowView } from '../src/render/ThrowView';

// GFX-MAP, step 177: the thing the whole game is about was a box of one flat colour.
describe('a phone', () => {
  const s = PED_MODEL.phoneSize;
  it('is the size it was, slim, with its screen on one face', () => {
    const b = phoneBody();
    b.computeBoundingBox();
    const size = b.boundingBox!.getSize(new THREE.Vector3());
    expect(size.x).toBeCloseTo(s.x, 2);
    expect(size.y).toBeCloseTo(s.y, 2);
    expect(size.z).toBeLessThan(s.z);
    const screen = phoneScreen(0);
    screen.computeBoundingBox();
    expect(screen.boundingBox!.min.z).toBeGreaterThan(b.boundingBox!.max.z - 1e-4);
    expect(screen.boundingBox!.max.x).toBeLessThan(b.boundingBox!.max.x);
    expect(screen.getAttribute('normal').getZ(0)).toBeCloseTo(1);
  });
  it('is cheap enough for a street full of them', () => {
    const tris = (g: THREE.BufferGeometry): number => (g.index?.count ?? g.getAttribute('position').count) / 3;
    expect(tris(phoneBody()) + tris(phoneScreen(0))).toBeLessThan(420);
  });
  it('shows a different part of the sheet for each thing it can be showing', () => {
    const u = [0, 1, 2, 3].map((app) => { const a = phoneScreen(app).getAttribute('uv'); let [lo, hi] = [1, 0]; for (let i = 0; i < a.count; i++) [lo, hi] = [Math.min(lo, a.getX(i)), Math.max(hi, a.getX(i))]; return [lo, hi]; });
    for (let i = 1; i < 4; i++) expect(u[i]![0]!).toBeGreaterThanOrEqual(u[i - 1]![1]! - 1e-6);
  });
});

describe('a phone thrown', () => {
  it('lands once, lies there broken above the ground, and is gone in the end without a jump in size', () => {
    const v = new ThrowView();
    v.launch(0, 0, 0, 8, 0, 0.14);
    let landed = 0;
    let last = Infinity;
    const phone = v.root.children[0]!;
    for (let i = 0; i < 600; i++) {
      if (v.update(1 / 60)) landed++;
      if (!v.root.visible) break;
      if (landed) {
        expect(phone.visible).toBe(true);
        expect(phone.position.y).toBeGreaterThan(0.14);
        expect(phone.position.y).toBeLessThan(0.35);
        if (last < Infinity) expect(Math.abs(phone.scale.x - last)).toBeLessThan(0.1);
        last = phone.scale.x;
      }
    }
    expect(landed).toBe(1);
    expect(last).toBeLessThan(0.1);
    expect(v.root.visible).toBe(false);
    expect(THROW.lies).toBeGreaterThan(1);
  });
});
