import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { Cast } from '../src/people/cast';
import { Keepers, type Standing } from '../src/slice/keepers';

// PEOPLE-REAL merged with GFX-MAP, step 89: the shops' people drawn by the cast.
describe('those in the shops, as the cast', () => {
  const place: Standing = { at: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -4, 1], shirt: 0x336699, apron: 0, sit: false };
  const camera = new THREE.PerspectiveCamera();
  camera.updateMatrixWorld();
  const run = (room: boolean): { calls: [string, unknown][]; frame: (t: number) => void } => {
    const calls: [string, unknown][] = [];
    const k = new Keepers();
    k.cast = {
      on: true, rightHand: new THREE.Matrix4(), wants: () => room, retop: (_: unknown, c: number) => void calls.push(['retop', c]),
      there: (_: unknown, v: number) => void calls.push(['there', v]), add: (_b: unknown, _o: unknown, act: { fill: number }) => void calls.push(['add', act.fill]),
    } as unknown as Cast;
    return { calls, frame: (t) => { k.update(camera, () => [place], t); k.draw(1 / 60); } };
  };
  it('are given their shirt, and how much of them is there, before they are drawn, and fade in', () => {
    const { calls, frame } = run(true);
    for (let i = 0; i < 60; i++) frame(i / 30);
    expect(calls.length).toBeGreaterThan(30);
    calls.forEach(([what], i) => expect(what).toBe(['retop', 'there', 'add'][i % 3]));
    const there = calls.filter(([w]) => w === 'there').map(([, v]) => v as number);
    expect(there[0]).toBeLessThan(1);
    expect(there.at(-1)).toBe(1);
    expect(calls[2]![1]).toBeGreaterThan(0);
  });
  it('are not drawn when the cast has no place for them', () => {
    const { calls, frame } = run(false);
    for (let i = 0; i < 30; i++) frame(i / 30);
    expect(calls).toEqual([]);
  });
});
