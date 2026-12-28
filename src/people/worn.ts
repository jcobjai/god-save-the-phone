import * as THREE from 'three';
import { GFX } from '../config';
import type { Outfit } from '../render/Figures';
import { threadsFor } from '../core/share';
import type { Baked } from './cast';
import { type ShapeWanted, shapes } from './People';
import type { Recipe } from './parts';
import { type Stuff, dyed } from './shade';
import { HEAD_Y, SHOULDER } from './skeleton';

/** A hat or a bag somebody has on. */
export interface Thing {
  kind: string;
  bone: string;
  /** From how it was sculpted to where it goes on them as they were modelled. */
  fit: THREE.Matrix4;
  tint: THREE.Color;
  under: THREE.Color;
  /** Their own hair stops at this height (m), as modelled: under a hat. */
  brim: number | null;
}

const KINDS: Record<string, { recipe: Recipe; stuff: Stuff }> = {
  beanie: { recipe: ['hair', 'beanie', true], stuff: 'knit' }, cap: { recipe: ['hair', 'cap', true], stuff: 'cap' }, flatcap: { recipe: ['hair', 'flatcap', true], stuff: 'tweed' },
  sunhat: { recipe: ['hair', 'sunhat', true], stuff: 'straw' }, cyclehelmet: { recipe: ['hair', 'cyclehelmet', true], stuff: 'shell' }, helmet: { recipe: ['hair', 'helmet', true], stuff: 'plain' },
  hardhat: { recipe: ['hair', 'hardhat', true], stuff: 'shell' }, pack: { recipe: ['pack', false], stuff: 'pack' }, bag: { recipe: ['pack', true], stuff: 'pack' },
};
const LEVELS = [0, 1, 2] as const;

export const wornShapes = (): ShapeWanted[] => Object.entries(KINDS).flatMap(([k, v]) => LEVELS.map((l): ShapeWanted => [`worn_${k}`, l, v.recipe]));
/** Sculpt them all, on other threads, while the game loads. */
export const makeWorn = (): Promise<void> => shapes.prepare(wornShapes(), threadsFor(GFX.shape.crowd));

/**
 * PEOPLE-REAL: hats, helmets and bags on the cast, who were photographed without: the sculpted ones the old people wore, one
 * instanced draw for each kind at each of three levels of detail.
 */
export class Worn {
  private readonly pools = new Map<string, { mesh: THREE.InstancedMesh; tint: THREE.InstancedBufferAttribute; under: THREE.InstancedBufferAttribute; n: number }[]>();
  private readonly at = new THREE.Matrix4();

  constructor(root: THREE.Group) {
    for (const [kind, v] of Object.entries(KINDS)) {
      const material = dyed({ stuff: v.stuff, tint: 0xffffff, tint2: 0, seed: 3, still: true });
      const base = material.onBeforeCompile;
      material.onBeforeCompile = (s, r) => {
        base.call(material, s, r);
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aTint;\nattribute vec3 aUnder;\nvarying vec3 uTint;\nvarying vec3 uTint2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nuTint = aTint;\nuTint2 = aUnder;');
        s.fragmentShader = s.fragmentShader.replace('uniform vec3 uTint;', 'varying vec3 uTint;').replace('uniform vec3 uTint2;', 'varying vec3 uTint2;');
      };
      material.customProgramCacheKey = () => 'people-worn';
      this.pools.set(kind, LEVELS.map((level) => {
        const g = shapes.get(`worn_${kind}`, level, v.recipe).clone();
        const colour = (): THREE.InstancedBufferAttribute => new THREE.InstancedBufferAttribute(new Float32Array(GFX.cast.most * 3), 3).setUsage(THREE.DynamicDrawUsage);
        const tint = colour();
        const under = colour();
        g.setAttribute('aTint', tint);
        g.setAttribute('aUnder', under);
        const mesh = new THREE.InstancedMesh(g, material, GFX.cast.most);
        mesh.name = `cast_${kind}_${level}`;
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        mesh.count = 0;
        mesh.visible = false;
        root.add(mesh);
        return { mesh, tint, under, n: 0 };
      }));
    }
  }

  /** What somebody dressed like this has on, fitted to who they are. */
  of(o: Outfit, p: Baked['people'][number]): Thing[] {
    const out: Thing[] = [];
    if (!p.own && KINDS[o.hair]) {
      const F = GFX.cast.hat;
      const [top, left, front, right, back] = p.head as [number, number, number, number, number];
      const wide = (right - left) / F.wide;
      const deep = (back - front) / F.deep;
      const k = Math.max(wide, deep) * (o.hair === 'helmet' ? F.helmet : 1);
      const fit = new THREE.Matrix4().makeTranslation((left + right) / 2, top + F.over, (front + back) / 2)
        .multiply(new THREE.Matrix4().makeScale(wide * 0.5 + k * 0.5, k, deep * 0.5 + k * 0.5))
        .multiply(new THREE.Matrix4().makeTranslation(0, -(HEAD_Y + F.top), -F.middle));
      const patrol = o.recipe === 'patrol-mounted';
      out.push({ kind: o.hair, bone: 'Head', fit, tint: new THREE.Color(patrol ? 0xe8ece9 : o.hairColor), under: o.hair === 'sunhat' ? new THREE.Color(0x1c1512) : new THREE.Color(patrol ? 0xe8ece9 : o.hairColor), brim: top - F.brim });
    }
    if (o.pack !== null) {
      const big = o.packTile === 'fig_bag';
      const B = GFX.cast.bag;
      const [shoulder, front, back] = p.chest as [number, number, number];
      const deep = (back - front) / B.deep;
      const fit = new THREE.Matrix4().makeTranslation(0, shoulder + B.up, (front + back) / 2)
        .multiply(new THREE.Matrix4().makeScale(p.sex === 'f' ? B.slim : 1, 1, deep))
        .multiply(new THREE.Matrix4().makeTranslation(0, -SHOULDER[1], -B.middle));
      out.push({ kind: big ? 'bag' : 'pack', bone: 'Spine2', fit, tint: new THREE.Color(o.pack), under: new THREE.Color(big ? 0xffffff : 0x000000), brim: null });
    }
    return out;
  }

  begin(): void {
    for (const p of this.pools.values()) for (const l of p) l.n = 0;
  }

  /** `bone`: from where they were modelled to where it is in the world. */
  put(t: Thing, bone: THREE.Matrix4, d: number): void {
    const l = this.pools.get(t.kind)![d < GFX.cast.hat.near ? 0 : d < GFX.cast.levels[1]! ? 1 : 2]!;
    if (l.n >= l.mesh.instanceMatrix.count) return;
    l.mesh.setMatrixAt(l.n, this.at.multiplyMatrices(bone, t.fit));
    t.tint.toArray(l.tint.array, l.n * 3);
    t.under.toArray(l.under.array, l.n * 3);
    l.n++;
  }

  /** `held`: draw one of each, so that the shaders are made. */
  end(held: boolean): void {
    for (const p of this.pools.values())
      for (const l of p) {
        l.mesh.count = held ? Math.max(1, l.n) : l.n;
        l.mesh.visible = l.mesh.count > 0;
        if (!l.n) continue;
        for (const [a, size] of [[l.mesh.instanceMatrix, 16], [l.tint, 3], [l.under, 3]] as const) {
          a.clearUpdateRanges();
          a.addUpdateRange(0, l.n * size);
          a.needsUpdate = true;
        }
      }
  }
}
