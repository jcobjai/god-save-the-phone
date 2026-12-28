import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../src/config';
import { Beams, MovingCoronas, beamLight, coronaUniforms } from '../src/render/Effects';

// GFX-MAP, step 65: at night only the player's lamp lit the road; everybody else's were glows in front of a dark one.
describe('headlamps light the road ahead', () => {
  it('brightest a little way out, gone at the edges so no line shows', () => {
    const along = Array.from({ length: 101 }, (_, i) => beamLight(0, i / 100));
    const peak = along.indexOf(Math.max(...along));
    expect(peak).toBeGreaterThan(8);
    expect(peak).toBeLessThan(40);
    expect(beamLight(0, 0)).toBe(0);
    expect(beamLight(0, 1)).toBe(0);
    for (const t of [0.1, 0.3, 0.6, 0.9]) for (const side of [-1, 1]) expect(beamLight(side, t)).toBeLessThan(0.02);
    expect(beamLight(0.4, 0.8) / beamLight(0, 0.8)).toBeGreaterThan(beamLight(0.4, 0.1) / beamLight(0, 0.1)); // it widens
  });
  it('start at the front bumper and point the way the vehicle does', () => {
    const b = new Beams(4);
    coronaUniforms.uLamps.value = 1;
    b.begin();
    b.add(10, 0, 20, Math.PI / 2, 4, 1.8); // east
    b.end();
    const m = new THREE.Matrix4();
    b.mesh.getMatrixAt(0, m);
    b.mesh.geometry.computeBoundingBox();
    const box = b.mesh.geometry.boundingBox!.clone().applyMatrix4(m);
    expect(box.min.x).toBeCloseTo(12, 1);
    expect(box.max.x).toBeCloseTo(12 + EFFECTS.beam.length, 1);
    expect((box.min.z + box.max.z) / 2).toBeCloseTo(20, 5);
    expect(b.mesh.visible).toBe(true);
  });
  it('the player\'s own too, from the lamp on the bars, whatever way they ride (step 118)', () => {
    const b = new Beams(4);
    const c = new MovingCoronas(4, b);
    coronaUniforms.uLamps.value = 1;
    c.begin();
    c.rider({ x: 5, y: 1, z: 7 }, 0.1, 0, 0.5); // north
    c.end();
    expect(b.mesh.count).toBe(1);
    const m = new THREE.Matrix4();
    b.mesh.getMatrixAt(0, m);
    b.mesh.geometry.computeBoundingBox();
    const box = b.mesh.geometry.boundingBox!.clone().applyMatrix4(m);
    // (Step 165: it begins some way on, for the lamp itself lights what is nearer.)
    const R = EFFECTS.beam.rider;
    expect(box.max.z).toBeCloseTo(7 - R.ahead, 1);
    expect(box.min.z).toBeCloseTo(7 - R.ahead - R.far, 1);
    expect(box.max.x - box.min.x).toBeCloseTo(R.wide, 1);
    // On the road, not at the height of the lamp.
    expect(box.max.y).toBeLessThan(0.3);
  });
  it('and the tail lamps redden the road behind, more so while it brakes (step 127)', () => {
    const b = new Beams(4);
    const c = new MovingCoronas(16, b);
    coronaUniforms.uLamps.value = 1;
    const red = (brake: boolean): { box: THREE.Box3; color: THREE.Color } => {
      c.begin();
      c.vehicle(0, 0, 0, 0, 4, 1.8, 0.65, brake); // north
      c.end();
      expect(b.mesh.count).toBe(2);
      const m = new THREE.Matrix4();
      const color = new THREE.Color();
      b.mesh.getMatrixAt(1, m);
      b.mesh.getColorAt(1, color);
      b.mesh.geometry.computeBoundingBox();
      return { box: b.mesh.geometry.boundingBox!.clone().applyMatrix4(m), color };
    };
    const [rest, stop] = [red(false), red(true)];
    // From the back bumper, away from the vehicle, not as far as the headlamps.
    expect(rest.box.min.z).toBeCloseTo(2, 1);
    expect(rest.box.max.z).toBeGreaterThan(4);
    expect(rest.box.max.z - rest.box.min.z).toBeLessThan(EFFECTS.beam.length * 0.6);
    expect(rest.color.r).toBeGreaterThan(rest.color.g * 5);
    expect(stop.color.r).toBeGreaterThan(rest.color.r * 1.8);
  });
  it('and are not drawn by day', () => {
    const b = new Beams(4);
    coronaUniforms.uLamps.value = 0;
    b.begin();
    b.add(0, 0, 0, 0, 4, 1.8);
    b.end();
    expect(b.mesh.visible).toBe(false);
  });
});
