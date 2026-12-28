import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Kit } from '../src/slice/kit';
import { planFor } from '../src/slice/merge';
import { SWING_VERTEX, TURN, turnedAt } from '../src/slice/swing';

// GFX-MAP, step 421: things that go round on an axle that looks out of the wall: a drum, a fan.
describe('what turns', () => {
  const yaw = 0.9;
  const k = new Kit();
  k.at(new THREE.Matrix4().makeRotationY(yaw).setPosition(40, 0.12, -70), () => k.turning(2, 1.5, () => k.box('turn', 2.2, 1.5, 0.3, 0.1, 0.02, 0.01)));
  const g = (k as unknown as { parts: Map<string, THREE.BufferGeometry[]> }).parts.get('turn')![0]!;
  const [p, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
  const hub = new THREE.Vector3(2, 1.5, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(40, 0.12, -70));
  const out = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));

  it('goes round its own hub, keeps its distance from it and its depth in the wall', () => {
    for (let i = 0; i < p.count; i++) {
      const at = new THREE.Vector3().fromBufferAttribute(p, i);
      const [d0, z0] = [at.clone().sub(hub).cross(out).length(), at.clone().sub(hub).dot(out)];
      for (const t of [0, 0.4, 3, 700]) {
        const q = turnedAt([at.x, at.y, at.z], [uv.getX(i), uv.getY(i)], t);
        const v = new THREE.Vector3(...q).sub(hub);
        expect(Math.abs(v.clone().cross(out).length() - d0)).toBeLessThan(0.004);
        expect(Math.abs(v.dot(out) - z0)).toBeLessThan(1e-3);
      }
      const still = turnedAt([at.x, at.y, at.z], [uv.getX(i), uv.getY(i)], 0);
      expect(new THREE.Vector3(...still).distanceTo(at)).toBeLessThan(1e-4);
    }
  });
  it('has turned a quarter after a quarter of its round', () => {
    const at: [number, number, number] = [p.getX(0), p.getY(0), p.getZ(0)];
    const q = new THREE.Vector3(...turnedAt(at, [uv.getX(0), uv.getY(0)], Math.PI / 2 / TURN.slow)).sub(hub);
    const v = new THREE.Vector3(...at).sub(hub);
    v.addScaledVector(out, -v.dot(out));
    expect(Math.abs(q.addScaledVector(out, -q.dot(out)).dot(v)) / v.lengthSq()).toBeLessThan(0.02);
  });
  it('is drawn with the rest, marked as what turns, lit or not', () => {
    const lit = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4 });
    const unlit = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    lit.userData.turns = unlit.userData.turns = true;
    const { plan } = planFor(new Map<string, THREE.Material>([['fan', lit], ['turn', unlit]]));
    expect(plan.get('fan')!.data[3]).toBe(4);
    expect(plan.get('turn')).toEqual({ to: 'unlit', data: [0, 0, 0, 4] });
    expect(SWING_VERTEX).toContain('aSurf.w > 3.5');
  });
});
