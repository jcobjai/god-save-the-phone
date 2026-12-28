import * as THREE from 'three';
import { expect, it } from 'vitest';
import { arch, lacquerStep, overMirror, powderStool, vanity } from '../src/slice/powderRoom';
import { made, room } from './lib/rooms';

// GFX-MAP, step 658: a beauty shop was lit mirrors on a bare wall, over a board on sticks, behind a row of black boxes.
const q = room(8, 4.2);
const lit = () => 1;
const bounds = (parts: ReturnType<typeof made>['parts']) => parts.reduce((a, p) => a.union(p.b), new THREE.Box3());
it('each mirror has its arch, shelf, lamp and drawers, on the wall and within its own width', () => {
  let put = 0;
  const { parts, tris } = made((k) => {
    arch(k, 3, -4.2, 1.2, 0xe8b8b4);
    overMirror(k, 3, -4.2, 1.2, () => put++);
    vanity(k, lit, 3, -4.2, 1.16, 1);
  }, q);
  const b = bounds(parts);
  expect(put).toBe(3);
  expect(b.min.x).toBeGreaterThan(2.3);
  expect(b.max.x).toBeLessThan(3.62);
  expect(b.min.z).toBeGreaterThanOrEqual(-4.2);
  expect(b.max.z).toBeLessThan(-3.7);
  expect(b.max.y).toBeLessThan(2.4);
  expect(parts.some((p) => p.m === 'bulb')).toBe(true);
  expect(tris).toBeLessThan(620);
});
it('a stool is to sit on, and a step is as high as what stands on it needs', () => {
  const s = bounds(made((k) => powderStool(k, 3, -3), q).parts);
  expect(s.max.y).toBeCloseTo(0.63, 2);
  expect(s.max.x - s.min.x).toBeLessThan(0.5);
  const { parts, tris } = made((k) => lacquerStep(k, lit, 3, -0.35, 0.6, 0.46, 0.3, 0x9cc4bc), q);
  expect(bounds(parts).max.y).toBeCloseTo(0.46, 3);
  expect(tris).toBeLessThan(50);
});
