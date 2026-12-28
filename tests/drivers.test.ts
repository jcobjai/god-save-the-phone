import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { type Baked, Cast, sitting } from '../src/people/cast';
import { Drivers, atWheel } from '../src/people/driver';
import { Figures } from '../src/render/Figures';
import { BUILDS } from '../src/render/vehicles';
import { readSculpted } from '../src/slice/sculpted';

const dir = `${__dirname}/../public/assets/`;
const raw = gunzipSync(readFileSync(`${dir}vehicles/fleet.bin`));
const fleet = readSculpted(JSON.parse(readFileSync(`${dir}vehicles/fleet.json`, 'utf8')), raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
const people = JSON.parse(readFileSync(`${dir}people/people.json`, 'utf8')).people as { id: string; sex: 'm' | 'f'; hair: string; head: number[]; rest: number[][] }[];
const S = GFX.cast.seat;

/** The lowest thing over the driver's head, in the detailed body. */
function overhead(b: (typeof BUILDS)[number]): number {
  const s = fleet.get(b)!;
  const ray = new THREE.Raycaster();
  let low = Infinity;
  const at = s.seat.hip + 0.6;
  for (const g of s.fine.values()) {
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    for (const dx of [-0.08, 0, 0.08])
      for (const dz of [-0.1, 0, 0.1]) {
        ray.set(new THREE.Vector3(s.seat.x + dx, at, s.seat.z - S.drive + dz), new THREE.Vector3(0, 1, 0));
        for (const h of ray.intersectObject(m)) low = Math.min(low, h.point.y);
      }
  }
  return low;
}

describe('drivers and the roof over them', () => {
  it.each([...BUILDS])('%s: nobody who may drive one is taller than the inside of it', (b) => {
    const roof = overhead(b);
    expect(roof, 'there is a roof').toBeLessThan(5);
    const { hip, room } = atWheel(b, fleet.get(b)!.seat.hip);
    for (const p of people) {
      if (S.unhatted.includes(p.hair)) continue;
      // As tall as anybody is drawn, then fitted under the roof as the Cast does it.
      const full = GFX.cast.scale[p.sex] * (1 + 0.06 * GFX.cast.vary);
      const scale = room > 0 ? Math.min(full, room / sitting(p)) : full;
      expect(hip + sitting(p) * scale, p.id).toBeLessThan(roof - 0.01);
      // Shorter, never a child.
      expect(scale / GFX.cast.scale[p.sex], p.id).toBeGreaterThan(0.86);
    }
  });

  // The same people, put in their seats by the game's own code.
  const buffer = (f: string): ArrayBuffer => {
    const b = gunzipSync(readFileSync(`${dir}people/${f}`));
    return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
  };
  const figures = new Figures(400);
  const cast = new Cast(new THREE.PerspectiveCamera(), JSON.parse(readFileSync(`${dir}people/people.json`, 'utf8')) as Baked, buffer('clips.bin'), buffer('bodies.bin'), new THREE.Texture(), new THREE.Texture());

  it('as they are drawn: heads and hats under the roof, feet inside the floor', () => {
    figures.cast = cast;
    const drivers = new Drivers(figures);
    let hats = 0;
    for (const b of BUILDS) {
      const roof = overhead(b);
      const { seat } = fleet.get(b)!;
      for (let i = 0; i < 24; i++) {
        cast.begin();
        drivers.seat(`${b === 'patrol' ? 'p' : 't'}${i}`, b, new THREE.Matrix4(), seat.hip);
        const s = [...cast['souls'].values()].at(-1)!;
        const bone = (name: string): THREE.Matrix4 => cast['boneRow'](s.row, cast['at'][name]!).clone();
        let top = new THREE.Vector3(0, s.member.info.head[0]!, 0).applyMatrix4(bone('Head')).y;
        for (const t of s.things.filter((q) => q.brim !== null)) {
          const g = cast['worn']['pools'].get(t.kind)![0]!.mesh.geometry;
          g.computeBoundingBox();
          top = Math.max(top, new THREE.Vector3(0, g.boundingBox!.max.y, 0).applyMatrix4(t.fit).applyMatrix4(bone('Head')).y);
          hats++;
        }
        expect(top * s.scale, `${b} ${i} ${s.member.info.id}`).toBeLessThan(roof);
        for (const f of ['L Foot', 'R Foot']) {
          const r = s.member.info;
          const at = new THREE.Vector3(...ankle(r, f)).applyMatrix4(bone(f)).multiplyScalar(s.scale);
          expect(at.y, `${b} ${i} ${f}`).toBeGreaterThan(0.02);
        }
        cast.end();
        cast['drop']([...cast['souls'].keys()].at(-1)!, s);
      }
    }
    expect(hats).toBeGreaterThan(5);
  });

  it('and so are those the Cast has no place for', () => {
    figures.cast = null;
    const drivers = new Drivers(figures);
    const add = figures.add.bind(figures);
    let checked = 0;
    figures.add = (base, o, pose, act) => {
      const k = new THREE.Vector3().setFromMatrixScale(base).y;
      expect((pose.hip + S.standIn) * o.height * k).toBeLessThan(roofNow - 0.01);
      checked++;
      add(base, o, pose, act);
    };
    let roofNow = 0;
    for (const b of BUILDS) {
      roofNow = overhead(b);
      figures.begin();
      for (let i = 0; i < 20; i++) drivers.seat(`t${i}`, b, new THREE.Matrix4(), fleet.get(b)!.seat.hip);
      figures.end();
    }
    expect(checked).toBe(20 * BUILDS.length);
  });
});

/** Where a bone is in somebody as they were modelled. */
function ankle(p: Baked['people'][number], name: string): [number, number, number] {
  const bones = JSON.parse(readFileSync(`${dir}people/people.json`, 'utf8')).bones as string[];
  const chain: number[] = [];
  for (let b = bones.indexOf(name); b >= 0; b = p.parents[b]!) chain.unshift(b);
  const m = new THREE.Matrix4();
  for (const b of chain) {
    const r = p.rest[b]!;
    m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(r[0], r[1], r[2]), new THREE.Quaternion(r[3], r[4], r[5], r[6]), new THREE.Vector3(1, 1, 1)));
  }
  return new THREE.Vector3().setFromMatrixPosition(m).toArray();
}
