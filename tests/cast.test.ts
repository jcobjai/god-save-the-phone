import { appendFileSync, readFileSync, statSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { type Baked, Cast, blankAct, castFor, readClips, sample } from '../src/people/cast';
import { GFX } from '../src/config';
import type { Outfit, Pose } from '../src/render/Figures';
import { arrange, mipsOf, squeeze } from '../src/people/pictures';
import { RECIPES, courierOutfit, nedOutfit, patrolOutfit, pedOutfit } from '../src/render/wardrobe';

const DIR = 'public/assets/people/';
const info = JSON.parse(readFileSync(`${DIR}people.json`, 'utf8')) as Baked;
const raw = gunzipSync(readFileSync(`${DIR}clips.bin`));
const bodies = gunzipSync(readFileSync(`${DIR}bodies.bin`));
const clips = readClips(info, raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
const at = (b: string): number => info.bones.indexOf(b);

/** Where a bone is, in somebody, part of the way through a clip. */
function where(person: Baked['people'][number], clip: string, t: number, bone: number): THREE.Vector3 {
  const q = new Float32Array(info.bones.length * 4);
  const root = new Float32Array(3);
  sample(clips.get(clip)!, t, q, root);
  const chain: number[] = [];
  for (let b = bone; b >= 0; b = person.parents[b]!) chain.unshift(b);
  const m = new THREE.Matrix4();
  for (const b of chain) {
    const r = person.rest[b]!;
    const p = person.parents[b]! < 0 ? new THREE.Vector3(...root) : new THREE.Vector3(r[0], r[1], r[2]);
    m.multiply(new THREE.Matrix4().compose(p, new THREE.Quaternion(q[b * 4], q[b * 4 + 1], q[b * 4 + 2], q[b * 4 + 3]), new THREE.Vector3(1, 1, 1)));
  }
  return new THREE.Vector3().setFromMatrixPosition(m);
}

describe('people from life (PEOPLE-REAL)', () => {
  it('has what each of the cast needs, parents before children, and thins with distance', () => {
    for (const p of info.people) {
      p.parents.forEach((q, i) => expect(q).toBeLessThan(i));
      const tris = p.levels.map((l) => l.tris);
      expect(tris[0]).toBeLessThan(10_000);
      expect(tris.at(-1)).toBeLessThanOrEqual(700);
      expect([...tris].sort((a, b) => b - a)).toEqual(tris);
      for (const c of ['walk-1', 'walk-2', 'walk-3', 'walk-4', 'run', 'idle-1', 'idle-2', 'idle-3', 'text', 'call']) expect(clips.has(`${p.sex}-${c}`), c).toBe(true);
    }
    const bytes = ['clips.bin', 'bodies.bin', ...info.people.flatMap((p) => [`${p.id}-color.webp`, `${p.id}-normal.webp`])].reduce((n, f) => n + statSync(DIR + f).size, 0);
    expect(bytes).toBeLessThan(30_000_000);
  });

  it('keeps the foot that is down where it is', () => {
    for (const p of info.people)
      for (const k of [1, 2, 3, 4]) {
        const name = `${p.sex}-walk-${k}`;
        const stride = clips.get(name)!.stride;
        const toes = [at('L Toe0'), at('R Toe0')];
        const N = 48;
        let slid = 0;
        for (let i = 0; i < N; i++) {
          // Whichever toe is lower carries the weight: over the ground it should not move (facing -z).
          const [a, b] = [i / N, (i + 1) / N];
          const down = where(p, name, a, toes[0]!).y < where(p, name, a, toes[1]!).y ? toes[0]! : toes[1]!;
          const moved = where(p, name, b, down).z - where(p, name, a, down).z - stride / N;
          slid += Math.abs(moved);
        }
        if (process.env.SHOW) appendFileSync(process.env.SHOW, `${(slid / stride).toFixed(3)} ${p.id} ${name}\n`);
        expect(slid / stride, `${p.id} ${name}`).toBeLessThan(0.15);
      }
  });

  it('keeps every body whole', () => {
    let end = 0;
    for (const p of info.people)
      for (const l of p.levels) {
        expect(l.at).toBe(end);
        const pad = (n: number): number => Math.ceil(n / 4) * 4;
        const index = l.at + pad(l.verts * 6) + l.verts * 16;
        end = index + pad(l.tris * 6);
        let most = 0;
        for (let i = 0; i < l.tris * 3; i++) most = Math.max(most, bodies.readUInt16LE(index + i * 2));
        expect(most).toBe(l.verts - 1);
      }
    expect(end).toBe(bodies.length);
  });

  it('casts by the clothes, the same way every time, and leaves nobody out', () => {
    const seen = new Set<number>();
    const id = (n: number): string => info.people[n]!.id;
    for (let look = 0; look < 6000; look++) {
      const o = pedOutfit(look);
      const from = castFor(o, info.people, (look * 0.618) % 1);
      expect(from.length, `${o.recipe} ${o.hair}`).toBeGreaterThan(0);
      expect(from).toEqual(castFor(pedOutfit(look), info.people, (look * 0.618) % 1));
      if (o.hair === 'hijab') for (const i of from) expect(info.people[i]!.hair).toBe('hijab');
      else for (const i of from) expect(info.people[i]!.hair).not.toBe('hijab');
      // Uniforms and the player's face are not worn in the street.
      for (const i of from) expect(id(i)).not.toMatch(/patrol|^m-hood$/);
      for (const i of from) seen.add(i);
    }
    expect(info.people.filter((_, i) => !seen.has(i)).map((p) => p.id).sort()).toEqual(['f-patrol', 'm-hood', 'm-patrol']);
    for (const r of RECIPES) expect(info.people.some((p) => p.wears.includes(r.name)), r.name).toBe(true);
    for (const o of [patrolOutfit(0, false), patrolOutfit(1, true), nedOutfit(), courierOutfit()]) expect(castFor(o, info.people, 0.5).length, o.recipe).toBeGreaterThan(0);
  });

  it('packs pictures close to what they were', () => {
    const W = 16;
    const px = new Uint8Array(W * W * 4);
    for (let i = 0; i < W * W; i++) px.set([40 + (i % W) * 8, 60 + (i % W) * 6, 50 + (i % W) * 4, Math.floor(i / W) * 16], i * 4);
    const out = squeeze(px, W, W, true);
    let worst = 0;
    for (let i = 0; i < W * W; i++) {
      const [x, y] = [i % W, Math.floor(i / W)];
      const o = ((y >> 2) * (W / 4) + (x >> 2)) * 16;
      const k = (y & 3) * 4 + (x & 3);
      const [a0, a1] = [out[o]!, out[o + 1]!];
      let bits = 0n;
      for (let j = 7; j >= 2; j--) bits = (bits << 8n) | BigInt(out[o + j]!);
      const q = Number((bits >> BigInt(k * 3)) & 7n);
      const a = q === 0 ? a0 : q === 1 ? a1 : ((8 - q) * a0 + (q - 1) * a1) / 7;
      const c = [0, 1].map((n) => {
        const v = out[o + 8 + n * 2]! | (out[o + 9 + n * 2]! << 8);
        return [((v >> 11) * 255) / 31, (((v >> 5) & 63) * 255) / 63, ((v & 31) * 255) / 31];
      });
      const s = (out[o + 12 + (y & 3)]! >> ((x & 3) * 2)) & 3;
      const w = [0, 1, 1 / 3, 2 / 3][s]!;
      for (let n = 0; n < 3; n++) worst = Math.max(worst, Math.abs(c[0]![n]! * (1 - w) + c[1]![n]! * w - px[i * 4 + n]!));
      worst = Math.max(worst, Math.abs(a - px[i * 4 + 3]!));
    }
    expect(worst).toBeLessThan(10);
    expect(mipsOf(px, W, W, false, true).data.map((d) => d.length)).toEqual([128, 32, 8]);
    const detail = new Uint8Array([10, 20, 30, 255, 1, 2, 3, 255, 7, 8, 9, 255]);
    arrange(detail, 1, 3);
    expect([...detail]).toEqual([30, 20, 30, 10, 3, 2, 3, 1, 128, 128, 128, 9]);
  });

  it('has a place for whoever is nearest when the street is fuller than there are places', () => {
    const buffer = (b: Buffer): ArrayBuffer => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
    const camera = new THREE.PerspectiveCamera();
    const cast = new Cast(camera, info, buffer(raw), buffer(bodies), new THREE.Texture(), new THREE.Texture());
    const act = blankAct();
    const pose = { hip: 0.93 } as Pose;
    const crowd = Array.from({ length: GFX.cast.most + 40 }, (_, i) => ({ ...pedOutfit(i), hair: 'short', pack: null }) as Outfit);
    // The furthest first, so that every place is taken by the time the near ones ask.
    const off = (i: number): THREE.Matrix4 => new THREE.Matrix4().makeTranslation(0, 0, -(4 + (crowd.length - i) * 0.25));
    const drawn = (): number[] => {
      cast.begin();
      const got: number[] = [];
      crowd.forEach((o, i) => {
        if (!cast.wants(o, off(i))) return;
        cast.add(off(i), o, act, pose, []);
        got.push(i);
      });
      // Somebody with a place of their own never asks (the player).
      cast.add(off(crowd.length), player, act, pose, []);
      cast.end();
      return got;
    };
    const player = { ...pedOutfit(999), hair: 'short', pack: null } as Outfit;
    for (let k = 0; k < 3; k++) {
      const got = drawn();
      for (let i = crowd.length - 60; i < crowd.length; i++) expect(got).toContain(i);
    }
  });
});
