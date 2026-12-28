import type * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { Person, shapes } from '../src/people/People';
import { standingLevel } from '../src/people/shade';
import { pedOutfit } from '../src/render/wardrobe';

/** How many of somebody's meshes are drawn. */
const drawn = (p: Person): number => p.root.children.filter((o) => o.visible).length;

describe('the people inside the shops are not sculpted behind the loading screen (GFX-MAP, step 51)', () => {
  it('somebody standing still is made finer when the shapes have come, and is one mesh then, as at load before', () => {
    const p = new Person(pedOutfit(404), 0.34);
    expect(p.detailLevel).toBe(2);
    // Asked for, not made on the spot.
    p.detail(1, true);
    expect(p.detailLevel).toBe(2);
    expect(shapes.waiting).toBeGreaterThan(0);
    shapes.settle();
    Person.spent = 0;
    p.detail(1, true);
    expect(p.detailLevel).toBe(1);
    expect(drawn(p)).toBe(1);
  });

  it('somebody walking is still parts at that level (joined only from further off)', () => {
    const p = new Person(pedOutfit(405), 0.34);
    p.detail(1);
    shapes.settle();
    Person.spent = 0;
    p.detail(1);
    expect(p.detailLevel).toBe(1);
    expect(drawn(p)).toBeGreaterThan(1);
  });

  it('joins no more people in a frame than the game allows, and the rest at their next turn', () => {
    const p = new Person(pedOutfit(406), 0.34);
    p.detail(1, true);
    shapes.settle();
    Person.spent = GFX.people.perFrame;
    p.detail(1, true);
    expect(p.detailLevel).toBe(1);
    expect(drawn(p)).toBeGreaterThan(1);
    Person.spent = 0;
    p.detail(1, true);
    expect(drawn(p)).toBe(1);
  });

  // Step 150: the 32 on Old Compton Street kept their 60,000 triangles each however far off they were: 1.8 of its 9 million.
  it('those who stand about are finer only close to, whichever street they are on, and do not change back and forth on the line', () => {
    const { near } = GFX.keepers;
    expect(standingLevel(near - 1, 2)).toBe(1);
    expect(standingLevel(near + 1, 2)).toBe(2);
    expect(standingLevel(near + 1, 1)).toBe(1);
    expect(standingLevel(near + 2, 1)).toBe(2);
  });

  it('somebody standing still who has been both is not joined again to change', () => {
    const p = new Person(pedOutfit(407), 0.34);
    const whole = (): THREE.BufferGeometry => (p.root.children.find((o) => o.visible) as THREE.Mesh).geometry as THREE.BufferGeometry;
    p.detail(1, true);
    shapes.settle();
    Person.spent = 0;
    p.detail(1, true);
    const fine = whole();
    Person.spent = 0;
    p.detail(2, true);
    const plain = whole();
    expect(plain.index!.count).toBeLessThan(fine.index!.count / 2);
    // Both are there now: no turn to wait for, nothing made.
    Person.spent = GFX.people.perFrame;
    p.detail(1, true);
    expect(whole() === fine).toBe(true);
    p.detail(2, true);
    expect(whole() === plain).toBe(true);
    expect(drawn(p)).toBe(1);
  });
});
