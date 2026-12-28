import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GFX } from '../src/config';
import { STAGES } from '../src/map/stage';
import type { NavData } from '../src/map/types';
import { type FrontDone, buildFronts } from '../src/slice/frontJob';
import { HALL_MATERIALS, HALL_PARTS } from '../src/slice/hall';
import { type Ask, LateHall } from '../src/slice/lateHall';

// GFX-MAP, step 723: the market hall is built as the rider comes near, by the workers, and not while the game loads.
const nav = JSON.parse(readFileSync('public/assets/map/nav.json', 'utf8')) as NavData;
const H = GFX.market.late;
const m = nav.landmarks!.find((l) => l.id === 'market')!;
const away = (d: number): THREE.Vector3 => new THREE.Vector3(m.x - d, 2, m.z);

/** A hall, what it has asked for, and an answer to each. */
function hall(starts?: readonly string[]): { h: LateHall; ask: Ask; jobs: { part: number; answer: () => void }[] } {
  const mats = new Map<string, THREE.Material>([...HALL_MATERIALS, 'unlit'].map((n) => [n, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide })]));
  const jobs: { part: number; answer: () => void }[] = [];
  const h = LateHall.on(nav, mats, undefined, (t) => (mats.set(`sg:${t}`, new THREE.MeshStandardMaterial()), `sg:${t}`), starts)!;
  return { h, jobs, ask: (job, done) => void jobs.push({ part: job.hall!.part, answer: () => done(answers(job)) }) };
}
const made = new Map<number, FrontDone>();
const answers = (job: Parameters<NonNullable<Ask>>[0]): FrontDone => {
  const { part } = job.hall!;
  if (!made.has(part)) made.set(part, buildFronts({ ...job, id: 1 }));
  return structuredClone(made.get(part)!);
};
const meshes = (h: LateHall): THREE.Mesh[] => {
  const out: THREE.Mesh[] = [];
  const go = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    if (o instanceof THREE.Mesh) out.push(o);
    o.children.forEach(go);
  };
  go(h.root);
  return out;
};
const points = (l: readonly THREE.Mesh[]): number => l.reduce((n, o) => n + o.geometry.getAttribute('position').count, 0);

describe('the market hall comes as it is come near', () => {
  it('is not built at the start by one who starts far off, and is asked of the workers once in reach', () => {
    const { h, ask, jobs } = hall(STAGES.soho.spawns);
    h.update(away(1300), ask);
    h.update(away(H.ask + 5), ask);
    expect(jobs).toEqual([]);
    expect(h.root.children).toEqual([]);
    expect(h.waited).toBe(false);
    for (let i = 0; i < 3; i++) h.update(away(H.ask - 5), ask);
    expect(jobs.map((j) => j.part).sort()).toEqual([0, 1, 2, 3, 4]);
    expect(HALL_PARTS).toBe(5);
  });
  it('is asked for at once where a programme starts by it', () => {
    const { h, ask, jobs } = hall(STAGES.dials.spawns);
    h.update(away(1300), ask);
    expect(jobs.length).toBe(5);
  });
  it('is given to the graphics card a little a frame, unseen, and then comes in all together', () => {
    const { h, ask, jobs } = hall(STAGES.soho.spawns);
    h.update(away(200), ask);
    expect(h.waited).toBe(true);
    for (const j of jobs) j.answer();
    const most = Math.max(...[...made.values()].flatMap((d) => [...d.full, ...d.lite]).map((p) => p.position.length / 3));
    let frames = 0;
    while (h.waited && frames++ < 500) {
      h.update(away(200), ask);
      if (!h.waited) break;
      const seen = meshes(h);
      expect(points(seen)).toBeLessThan(H.points + most);
      for (const o of seen) {
        expect(o.geometry.getAttribute('aDissolve').getX(0)).toBeGreaterThan(1e8);
        expect(o.castShadow).toBe(false);
      }
    }
    expect(frames).toBeGreaterThan(3);
    expect(frames).toBeLessThan(60);
    const seen = meshes(h);
    expect(seen.length).toBeGreaterThan(50);
    for (const o of seen) {
      const a = o.geometry.getAttribute('aDissolve');
      expect(a.getY(0)).toBe(1);
      expect([a.getZ(0), a.getW(0)]).toEqual(H.reach);
      expect(o.frustumCulled).toBe(true);
    }
    // From so far it is the lighter form of it.
    expect(points(seen)).toBeLessThan(points([...made.values()].flatMap((d) => d.full).map((p) => new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(p.position, 3))))) / 2);
    h.update(away(H.see + 5), ask);
    expect(meshes(h)).toEqual([]);
  }, 60000);
  it('is let go of far off, and an answer that comes too late is not taken', () => {
    const { h, ask, jobs } = hall(STAGES.soho.spawns);
    h.update(away(300), ask);
    jobs[0]!.answer();
    expect(h.root.children.length).toBe(2);
    h.update(away(H.drop + 5), ask);
    expect(h.root.children).toEqual([]);
    jobs[1]!.answer();
    expect(h.root.children).toEqual([]);
    h.update(away(300), ask);
    expect(jobs.length).toBe(10);
  }, 60000);
  it('is built here, a part a frame, where there are no workers', () => {
    const { h } = hall(STAGES.soho.spawns);
    h.update(away(300), null);
    expect(h.root.children.length).toBe(2);
  }, 60000);
  it('is gone from sight before it is put out, and needs no material nobody made ready', () => {
    const r = Math.max(...m.ring!.map((_, i) => (i % 2 ? 0 : Math.hypot(m.ring![i]! - m.x, m.ring![i + 1]! - m.z))));
    expect(H.see - r).toBeGreaterThanOrEqual(H.reach[1] - 1);
    expect(H.ask).toBeGreaterThan(H.see + 100);
    for (const d of made.values()) for (const p of [...d.full, ...d.lite]) if (!p.name.startsWith('sg:')) expect(HALL_MATERIALS).toContain(p.name);
  });
  // It was 951,000 triangles, 169 MB of them with the lighter forms.
  // (858,000 when it was made; 911,000 with the counters, cakes and guitars the other four areas gave its trades: step 743.)
  it('is no heavier than it looks', () => {
    const n = (of: 'full' | 'lite'): number => [...made.values()].flatMap((d) => d[of]).reduce((s, p) => s + p.position.length / 9, 0);
    expect(made.size).toBe(5);
    expect(n('full')).toBeLessThan(920000);
    expect(n('lite')).toBeLessThan(260000);
  });
  // Step 729: a hundred and more of them were worked out with its shops and thrown away: every shop in it was empty.
  it('has people in its shops and behind its barrows, once it is there and not before', () => {
    const { h, ask, jobs } = hall(STAGES.soho.spawns);
    h.update(away(H.see - 20), ask);
    expect(h.people.length).toBe(0);
    for (const j of jobs) j.answer();
    expect(h.people.length).toBe(0);
    for (let i = 0; i < 80; i++) h.update(away(H.see - 20), ask);
    expect(h.people.length).toBeGreaterThan(100);
    const now = h.people;
    h.update(away(H.see - 20), ask);
    expect(h.people).toBe(now);
    // All of them within its walls, on a floor; and some behind barrows, clear of one another.
    for (const p of h.people) {
      expect(Math.hypot(p.at[12]! - m.x, p.at[14]! - m.z)).toBeLessThan(60);
      expect(p.at[13]!).toBeLessThan(0.3);
    }
    const barrows = made.get(4)!.people;
    expect(barrows.length).toBeGreaterThan(8);
    for (const [i, a] of barrows.entries()) for (const b of barrows.slice(i + 1)) expect(Math.hypot(a.at[12]! - b.at[12]!, a.at[14]! - b.at[14]!)).toBeGreaterThan(0.6);
    h.update(away(H.drop + 5), ask);
    expect(h.people.length).toBe(0);
  });
});
