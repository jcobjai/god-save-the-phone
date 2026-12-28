import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Barriers } from '../src/render/Barriers';
import { lampLitAll, takesLamps } from '../src/render/lampMap';

// GFX-MAP, step 194: barriers, hoardings, statues, the Patrol's mopeds and dog stood dark under a street lamp that lit the wall behind them.
describe('what stands in the street takes the light of its lamps', () => {
  const mesh = (m: THREE.Material): THREE.Mesh => new THREE.Mesh(new THREE.BoxGeometry(), m);
  it('all of a group, but not what is lit from within, what is seen through or what takes no light', () => {
    const wood = new THREE.MeshStandardMaterial();
    const steel = new THREE.MeshLambertMaterial();
    const lamp = new THREE.MeshStandardMaterial({ emissive: 0xff0000, emissiveIntensity: 1 });
    const sign = new THREE.MeshStandardMaterial({ emissive: 0xffffff, emissiveMap: new THREE.Texture() });
    const glass = new THREE.MeshStandardMaterial({ transparent: true, opacity: 0.4 });
    const flat = new THREE.MeshBasicMaterial();
    const root = new THREE.Group().add(mesh(wood), new THREE.Group().add(mesh(steel)), mesh(lamp), mesh(sign), mesh(glass), mesh(flat));
    lampLitAll(root);
    expect([wood, steel, lamp, sign, glass, flat].map(takesLamps)).toEqual([true, true, false, false, false, false]);
  });
  it('the barriers, before and after they are made fine', () => {
    const b = new Barriers();
    const all = (): boolean[] => { const out: boolean[] = []; b.root.traverse((o) => { if (o instanceof THREE.Mesh) out.push(takesLamps(o.material as THREE.Material)); }); return out; };
    expect(all().length).toBeGreaterThan(4);
    expect(all().every(Boolean)).toBe(true);
    b.fine(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    expect(all().every(Boolean)).toBe(true);
  });
});
