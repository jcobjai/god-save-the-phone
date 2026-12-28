import { describe, expect, it } from 'vitest';
import { PARKED, parkedSpots } from '../src/render/parked';
import { FINE_NEAR, FINE_PROPS } from '../src/slice/fineList';

describe('the rides lined up outside a ride shop (GFX-MAP, step 17)', () => {
  const venues = [
    { kind: 'bikes', x: 10, z: 20, h: 0 },
    { kind: 'cafe', x: 0, z: 0, h: 0 },
    { kind: 'bikes', x: -50, z: 5, h: Math.PI / 2 },
  ];

  it('are three a shop, one of each kind sold, and only at ride shops', () => {
    const s = parkedSpots(venues);
    expect(s.length).toBe(6);
    expect(s.slice(0, 3).map((p) => p.id)).toEqual(PARKED.map((p) => p.id));
    expect(new Set(s.map((p) => p.shop))).toEqual(new Set([0, 2]));
  });

  it('stand in a row along the front, just off the wall, turned a little', () => {
    const s = parkedSpots(venues);
    // Heading 0: the row runs along x.
    expect(s[0]!.x).toBeCloseTo(10 + PARKED[0]!.off, 5);
    expect(s[0]!.z).toBeCloseTo(20 + 0.15, 5);
    expect(s[0]!.turn).toBeCloseTo(0.5, 5);
    // A quarter turn: the row runs along z.
    expect(s[3]!.x).toBeCloseTo(-50 - 0.15, 5);
    expect(s[3]!.z).toBeCloseTo(5 + PARKED[0]!.off, 5);
  });

  it('have a detailed model near the camera, so the far one is dropped there', () => {
    expect(FINE_NEAR.has('ride')).toBe(true);
    // Not a prop: props are drawn by `FineProps`, which has no model for one.
    expect(FINE_PROPS.has('ride')).toBe(false);
    for (const p of FINE_PROPS) expect(FINE_NEAR.has(p)).toBe(true);
  });
});

describe('a parked ride stands as one left by somebody (GFX-MAP, step 18)', () => {
  it('leans on a stand whose foot is on the ground', async () => {
    const { standFoot } = await import('../src/render/parked');
    const { GFX } = await import('../src/config');
    const a = GFX.parked.lean;
    for (const out of [0.14, 0.2]) {
      const [x, y] = standFoot(out, a);
      // Leant over by `a` towards the stand, the foot comes down to the pavement exactly.
      expect(-x * Math.sin(a) + y * Math.cos(a)).toBeCloseTo(0, 9);
      expect(x).toBe(out);
    }
  });

  it('leans a little, not over, with the front wheel turned', async () => {
    const { GFX } = await import('../src/config');
    expect(GFX.parked.lean).toBeGreaterThan(0.08);
    expect(GFX.parked.lean).toBeLessThan(0.25);
    expect(Math.abs(GFX.parked.steer)).toBeGreaterThan(0.3);
    expect(Math.abs(GFX.parked.steer)).toBeLessThan(0.8);
  });
});

describe('the shops share one row (24 December: the made-over rides are many corners, and there are a dozen shops)', () => {
  it('has the same shapes at every shop, each ride standing exactly where its spot is', async () => {
    const THREE = await import('three');
    const { ParkedRides } = await import('../src/slice/parked');
    const { RIDES } = await import('../src/render/rides');
    const { GFX } = await import('../src/config');
    const box = new THREE.MeshStandardMaterial();
    const parts = (): never => {
      const g = (x = 0): InstanceType<typeof THREE.Group> => new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1).translate(x, 0.05, 0).toNonIndexed(), box));
      return { frame: g(), fork: g(), wheels: [g(), g()] } as never;
    };
    const spots = parkedSpots([
      { kind: 'bikes', x: 10, z: 20, h: 0.3 },
      { kind: 'bikes', x: -50, z: 5, h: 2.1 },
    ]);
    const root = new ParkedRides(spots, 0.14, parts, RIDES, new THREE.MeshStandardMaterial(), new Map([['iron', new THREE.MeshStandardMaterial()]])).root;
    const meshes = root.children.map((g) => g.children.filter((o) => o instanceof THREE.Mesh));
    expect(meshes.length).toBe(2);
    expect(new Set(meshes.flat().map((m) => m.geometry)).size).toBe(meshes[0]!.length);
    root.updateMatrixWorld(true);
    // Each frame's box stands on its spot, leant over: its lower middle is there.
    root.children.forEach((g, i) => {
      const at = new THREE.Vector3();
      const all: InstanceType<typeof THREE.Vector3>[] = [];
      g.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const p = o.geometry.getAttribute('position');
        for (let q = 0; q < p.count; q++) all.push(at.fromBufferAttribute(p, q).applyMatrix4(o.matrixWorld).clone());
      });
      for (const s of spots.slice(i * 3, i * 3 + 3)) {
        const foot = new THREE.Vector3(-0.05, 0, -0.05).applyEuler(new THREE.Euler(0, -s.turn, -GFX.parked.lean, 'YZX')).add(new THREE.Vector3(s.x, 0.14, s.z));
        expect(Math.min(...all.map((p) => p.distanceTo(foot)))).toBeLessThan(1e-4);
      }
    });
  });
});
