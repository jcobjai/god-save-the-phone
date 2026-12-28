import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { PED_MODEL } from '../src/config';
import { tileLayer } from '../src/map/tiles';
import { BikeView, solveJoint } from '../src/render/BikeView';
import { BODY, HAIRS, TORSOS, foreArmGeometry, headGeometry, shinGeometry, thighGeometry, upperArmGeometry } from '../src/render/bodyKit';
import { RECIPES, patrolOutfit, pedOutfit } from '../src/render/wardrobe';

const tris = (g: THREE.BufferGeometry): number => g.attributes.position!.count / 3;

describe('rider', () => {
  const bike = new BikeView();
  it('stays in the era-appropriate triangle band', () => {
    expect(bike.riderTriangles).toBeGreaterThanOrEqual(500);
    expect(bike.riderTriangles).toBeLessThanOrEqual(3000);
    expect(bike.riderTriangles).toBeGreaterThanOrEqual(1000);
    expect(bike.mopedTriangles).toBeLessThan(2000);
    expect(bike.mopedTriangles).toBeGreaterThanOrEqual(800);
  });
  it('keeps lean, steering and wheel roll', () => {
    bike.update({ x: 1, y: 0.14, z: 2, heading: 0.5, lean: 0.3, steer: 1, odometer: 1 }, 1 / 60, true);
    const tilt = bike.root.children[0]!;
    expect(bike.root.rotation.y).toBeCloseTo(-0.5);
    expect(tilt.rotation.z).toBeCloseTo(-0.3);
    const parts: THREE.Object3D[] = [];
    tilt.traverse((c) => parts.push(c));
    const turned = parts.filter((c) => Math.abs(c.rotation.y) > 0.1 || Math.abs(c.rotation.x) > 1);
    expect(turned.length).toBeGreaterThanOrEqual(2); // fork and rear wheel
  });
});

describe('solveJoint', () => {
  const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
  it('keeps both bone lengths when the target is in reach', () => {
    const a = v(0, 1.3, 0);
    const t = v(0.1, 1, -0.4);
    const e = solveJoint(a, t, 0.27, 0.29, v(1, -1, 0), v(0, 0, 0));
    expect(e.distanceTo(a)).toBeCloseTo(0.27, 4);
    expect(e.distanceTo(t)).toBeCloseTo(0.29, 4);
  });
  it('straightens rather than breaking when it is not', () => {
    const e = solveJoint(v(0, 0, 0), v(0, 0, -5), 0.3, 0.3, v(0, -1, 0), v(0, 0, 0));
    expect(e.length()).toBeCloseTo(0.3, 2);
  });
});

describe('wardrobe', () => {
  const people = Array.from({ length: 4000 }, (_, i) => pedOutfit((i * 7919) % 65536));
  it('is stable for a given look', () => {
    expect(pedOutfit(1234)).toEqual(pedOutfit(1234));
  });
  it('uses every recipe, torso shape and hair shape', () => {
    expect(new Set(people.map((o) => o.recipe)).size).toBe(RECIPES.length);
    expect(new Set(people.map((o) => o.torso)).size).toBe(Object.keys(TORSOS).length);
    // Helmets are for the patrol.
    expect(new Set(people.map((o) => o.hair)).size).toBe(Object.keys(HAIRS).length - 1);
    expect(new Set(people.map((o) => o.skin)).size).toBe(new Set(PED_MODEL.complexions.flatMap((c) => c.skins)).size);
  });
  it('is a mixed crowd: a real spread of tones, and nothing rare or everywhere', () => {
    const share = (f: (o: (typeof people)[number]) => boolean): number => people.filter(f).length / people.length;
    expect(new Set(people.map((o) => o.skin)).size).toBeGreaterThan(18);
    expect(new Set(people.map((o) => o.hairColor)).size).toBeGreaterThan(30);
    for (const c of PED_MODEL.complexions) expect(share((o) => (c.skins as readonly number[]).includes(o.skin))).toBeGreaterThan(0.06);
    for (const [name, f] of [
      ['hijab', (o) => o.hair === 'hijab'], ['suit', (o) => o.recipe === 'suit'], ['hi-vis', (o) => o.recipe === 'builder'], ['flat cap', (o) => o.hair === 'flatcap'], ['thobe', (o) => o.recipe === 'thobe'], ['delivery', (o) => o.packTile === 'fig_bag'], ['cyclist', (o) => o.recipe === 'cyclist'], ['camera', (o) => o.extra === 'camera'],
    ] as [string, (o: (typeof people)[number]) => boolean][]) {
      expect(share(f), name).toBeGreaterThan(0.01);
      expect(share(f), name).toBeLessThan(0.25);
    }
  });
  it('lets religious and everyday dress mix with every complexion and wardrobe', () => {
    const scarves = people.filter((o) => o.hair === 'hijab');
    expect(new Set(scarves.map((o) => o.recipe)).size).toBeGreaterThan(6);
    for (const c of PED_MODEL.complexions) {
      expect(scarves.some((o) => (c.skins as readonly number[]).includes(o.skin))).toBe(true);
      for (const r of ['suit', 'builder', 'thobe', 'kurta', 'mayfair', 'elder', 'rider']) expect(people.some((o) => o.recipe === r && (c.skins as readonly number[]).includes(o.skin)), r).toBe(true);
    }
  });
  it('only names tiles that exist, and keeps patrol kit off the public', () => {
    for (const o of [...people, patrolOutfit(0, false), patrolOutfit(1, true)]) for (const t of [o.torsoTile, o.armTile, o.legTile, o.faceTile, o.hairTile]) expect(() => tileLayer(t)).not.toThrow();
    expect(people.some((o) => o.torsoTile === 'fig_patrol')).toBe(false);
  });
  it('keeps a pedestrian inside the 800 to 2,000 triangle band', () => {
    const body = tris(headGeometry(8, 'fig_face')) + 2 * (tris(thighGeometry(8, 'fig_jeans')) + tris(shinGeometry(8, 'fig_jeans')) + tris(upperArmGeometry(8, 'fig_sleeve')) + tris(foreArmGeometry(8, 'fig_sleeve')));
    for (const t of Object.values(TORSOS)) for (const h of Object.values(HAIRS)) expect(body + tris(t(8, 'fig_hoodie')) + tris(h(8, 'fig_hair'))).toBeLessThan(2000);
    expect(body + tris(TORSOS.jacket(8, 'fig_hoodie')) + tris(HAIRS.short(8, 'fig_hair'))).toBeGreaterThan(700);
  });
});

describe('the snatch arm (FB-1211-1)', () => {
  type Arm = { side: -1 | 1; fore: THREE.Mesh };
  const at = { x: 0, y: 0, z: 0, heading: 0, lean: 0, steer: 0, odometer: 0 };
  const hand = (v: BikeView, side: number): THREE.Vector3 => {
    const arm = (v as unknown as { arms: Arm[] }).arms.find((a) => a.side === side)!;
    // The forearm bone sits at the elbow with +y pointing back from the hand.
    return new THREE.Vector3(0, -BODY.foreArm, 0).applyMatrix4(arm.fore.matrix);
  };
  const loot = (v: BikeView): THREE.Mesh => (v as unknown as { loot: THREE.Mesh }).loot;

  it('reaches out to the side of the phone, holds it, and goes back to the bar', () => {
    const v = new BikeView();
    v.update(at, 1 / 60, true);
    const bar = hand(v, 1);
    const other = hand(v, -1);
    // Someone on the rider's right (+x), a metre and a half out.
    v.grab(1.5, -0.3, 0xffc93a);
    let far = 0;
    let held = false;
    for (let t = 0; t < 0.2; t += 1 / 60) {
      v.update(at, 1 / 60, false);
      far = Math.max(far, hand(v, 1).distanceTo(bar));
      held ||= loot(v).visible;
    }
    expect(far).toBeGreaterThan(0.25);
    expect(held).toBe(true);
    // The other hand stays on the bar.
    expect(hand(v, -1).distanceTo(other)).toBeLessThan(0.05);
    for (let t = 0; t < 1; t += 1 / 60) v.update(at, 1 / 60, false);
    expect(hand(v, 1).distanceTo(bar)).toBeLessThan(0.02);
    expect(loot(v).visible).toBe(false);
  });

  it('uses the left arm for someone on the left', () => {
    const v = new BikeView();
    v.update(at, 1 / 60, true);
    const bar = hand(v, -1);
    v.grab(-1.5, -0.3, 0x8fdcff);
    let far = 0;
    for (let t = 0; t < 0.2; t += 1 / 60) {
      v.update(at, 1 / 60, false);
      far = Math.max(far, hand(v, -1).distanceTo(bar));
    }
    expect(far).toBeGreaterThan(0.25);
  });
});
