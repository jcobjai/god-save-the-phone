import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { HALF, LINE, colonnade, doorOf, spot, withColonnade } from '../src/map/colonnade';
import { BAY, COL, PAV, marketRect } from '../src/map/marketPlan';
import type { NavData } from '../src/map/types';
import { STAND_MODELS } from '../src/slice/stands';
import { terrace } from '../src/slice/terrace';

// GFX-MAP, step 732: the market's colonnade was two hundred metres of bare paving.
const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
const list = colonnade(nav);
const r = marketRect(nav)!;
const own = (p: { x: number; z: number }): [number, number] => [(p.x - r.c[0]) * r.u[0] + (p.z - r.c[1]) * r.u[1], (p.z - r.c[1]) * r.u[0] - (p.x - r.c[0]) * r.u[1]];

it('puts something before most of its shops, all round it, of every kind', () => {
  expect(list.length).toBeGreaterThan(28);
  expect(new Set(list.map((p) => p.type)).size).toBe(6);
  for (const p of list) expect(p.type === 'table' || p.type in STAND_MODELS).toBe(true);
  for (const s of [-1, 1]) for (const e of [0, 1]) expect(list.filter((p) => own(p)[e]! * s > [r.L, r.W][e]! / 2 - COL).length).toBeGreaterThan(3);
});
it('stands on its floor in the line behind the columns, looking out, clear of doors, corners and one another', () => {
  for (const p of list) {
    const [a, b] = own(p);
    const [da, db] = [r.L / 2 - Math.abs(a), r.W / 2 - Math.abs(b)];
    expect(Math.min(da, db)).toBeCloseTo(LINE, 3);
    expect(Math.max(da, db)).toBeGreaterThan(PAV);
    expect(p.y).toBeCloseTo(0.168, 3);
    // Its front is -z of its own, turned by h: a step that way is a step out of the hall.
    const out = new THREE.Vector3(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), -p.h!);
    const [a2, b2] = own({ x: p.x + out.x, z: p.z + out.z });
    expect(Math.min(r.L / 2 - Math.abs(a2), r.W / 2 - Math.abs(b2))).toBeCloseTo(LINE - 1, 3);
    for (const q of list) if (q !== p) expect(Math.hypot(q.x - p.x, q.z - p.z)).toBeGreaterThan(2);
  }
  for (const bay of [0, 1]) for (const half of Object.values(HALF)) {
    expect(Math.abs(spot(BAY, bay) - doorOf(bay) * BAY) - half).toBeGreaterThan(0.4);
    expect(Math.min(spot(BAY, bay), BAY - spot(BAY, bay)) - half).toBeGreaterThan(0.3);
  }
});
it('is taken in when the shops shut, with whoever sits there', () => {
  const props = withColonnade({ ...nav, props: [] }).props;
  expect(props.length).toBe(list.length);
  expect(props.every((p) => p.day)).toBe(true);
  const sat = terrace(props, nav.kerbHeight);
  expect(sat.length).toBeGreaterThan(3);
  expect(sat.every((q) => q.day && q.at[13] === 0.168)).toBe(true);
});
