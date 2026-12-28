import * as THREE from 'three';
import { HELI } from '../config';
import type { Heli } from '../sim/Heli';
import type { MovingCoronas } from './Effects';
import { NOISE, applyLook, lookUniforms } from './look';
import { searchlight } from '../gfx/beacons';
import { softDisc } from './softDisc';
import { TileSoup } from './tileSoup';

/** The Patrol helicopter, its searchlight beam and the pool of light on the ground. */
export class HeliView {
  readonly root = new THREE.Group();
  private readonly body = new THREE.Group();
  private rotor: THREE.Object3D;
  private tail: THREE.Object3D;
  private readonly beam: THREE.Mesh;
  private readonly pool: THREE.Mesh;
  private readonly beamPos: THREE.BufferAttribute;
  private readonly lamp = new THREE.Vector3();
  private readonly beamUniforms = { uLamp: { value: this.lamp }, uSpot: { value: new THREE.Vector3() }, uAir: { value: 0 } };
  private time = 0;

  constructor(private readonly coronas: MovingCoronas) {
    const s = new TileSoup();
    s.frame(0, 0, 0);
    // Cabin, boom, fin, skids. Nose towards -z.
    s.box(0, 0.5, -0.2, 1.7, 1.6, 3.4, 0x1f3f7a);
    s.box(0, 0.75, -2.1, 1.3, 1.05, 0.9, 0x16202c);
    s.box(0, 1.1, 3.4, 0.42, 0.5, 4.4, 0x1f3f7a);
    s.box(0, 1.2, 5.4, 0.14, 1.5, 0.8, 0xe8c531);
    s.box(0, 1.1, -0.2, 1.74, 0.34, 3.42, 0xe8c531);
    s.box(0, 2.1, 0.1, 0.5, 0.5, 0.9, 0x2a2d31);
    for (const x of [-0.85, 0.85]) {
      s.box(x, 0, -0.1, 0.1, 0.1, 3.4, 0x22252a);
      for (const z of [-1.1, 1]) s.box(x * 0.9, 0.1, z, 0.08, 0.5, 0.08, 0x22252a);
    }
    const mat = applyLook(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { tiled: true });
    this.body.add(new THREE.Mesh(s.geometry(), mat));
    const blade = new TileSoup();
    blade.frame(0, 0, 0);
    blade.box(0, 0, 0, 0.3, 0.05, 9.6, 0x1a1c1f);
    blade.box(0, 0, 0, 9.6, 0.05, 0.3, 0x1a1c1f);
    this.rotor = new THREE.Mesh(blade.geometry(), mat);
    this.rotor.position.y = 2.65;
    const small = new TileSoup();
    small.frame(0, 0, 0);
    small.box(0, 0, 0, 0.05, 1.5, 0.16, 0x1a1c1f);
    this.tail = new THREE.Mesh(small.geometry(), mat);
    this.tail.position.set(0.16, 1.6, 5.5);
    this.body.add(this.rotor, this.tail);

    const glow = (opacity: number): THREE.MeshBasicMaterial =>
      applyLook(new THREE.MeshBasicMaterial({ color: HELI.color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }));
    const n = 14;
    const g = new THREE.BufferGeometry();
    this.beamPos = new THREE.BufferAttribute(new Float32Array(n * 9), 3);
    this.beamPos.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.beamPos);
    this.beam = new THREE.Mesh(g, this.shaft(glow(HELI.shaft.level)));
    const poolMat = glow(HELI.poolOpacity);
    poolMat.map = softDisc();
    poolMat.polygonOffset = true;
    poolMat.polygonOffsetFactor = -4;
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(HELI.spotRadius * 2.6, HELI.spotRadius * 2.6).rotateX(-Math.PI / 2), poolMat);
    for (const m of [this.beam, this.pool]) m.frustumCulled = false;
    this.root.add(this.body, this.beam, this.pool);
    this.root.name = 'heli';
    this.root.visible = false;
  }

  /**
   * GFX-MAP, step 175: the beam as light in the air: as thick as the look through it is long (so it has no edge), strongest
   * at the lamp, with a little drifting in it.
   */
  private shaft(material: THREE.MeshBasicMaterial): THREE.MeshBasicMaterial {
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      Object.assign(shader.uniforms, this.beamUniforms);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAir;').replace('#include <project_vertex>', '#include <project_vertex>\nvAir = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vAir;\nuniform vec3 uLamp;\nuniform vec3 uSpot;\nuniform float uAir;\n${NOISE}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 axis = uSpot - uLamp;
float far = length(axis);
axis /= far;
vec3 look = normalize(vAir - cameraPosition);
// Where this look passes nearest to the middle of the beam.
vec3 off = cross(look, axis);
float across = max(length(off), 0.02);
float miss = abs(dot(vAir - uLamp, off / across));
float down = clamp(dot(vAir - uLamp, axis) / far, 0.0, 1.0);
float wide = max(${HELI.spotRadius.toFixed(1)} * down, 0.12);
float body = max(0.0, 1.0 - (miss * miss) / (wide * wide));
float dust = gfxNoise(vAir.xz * 0.35 + vec2(uAir * 0.4, -vAir.y * 0.22 + uAir * 0.25));
diffuseColor.a *= body * body * (0.75 + 0.5 * dust) * mix(1.0, ${HELI.shaft.foot.toFixed(2)}, pow(down, 0.6));
// From inside it there is hardly anything to see of it.
vec3 here = cameraPosition - uLamp;
float hereDown = max(dot(here, axis), 0.0);
diffuseColor.a *= mix(${HELI.shaft.inside.toFixed(2)}, 1.0, smoothstep(0.9, 2.2, length(here - axis * hereDown) / max(${HELI.spotRadius.toFixed(1)} * hereDown / far, 0.5)));`);
    };
    material.customProgramCacheKey = () => `${key}-shaft`;
    return material;
  }

  /** GFX-MAP, step 174: the detailed model in place of the boxes. */
  dress(m: { body: THREE.Object3D; rotor: THREE.Object3D; tail: THREE.Object3D }, rotorAt: readonly [number, number, number], tailAt: readonly [number, number, number]): void {
    this.body.clear();
    m.rotor.position.set(...rotorAt);
    m.tail.position.set(...tailAt);
    this.rotor = m.rotor;
    this.tail = m.tail;
    this.body.add(m.body, m.rotor, m.tail);
  }

  /** `night`: 0 by day, when its light hardly shows, to 1. */
  update(h: Heli, alpha: number, frameDt: number, night: number): void {
    this.root.visible = h.active;
    if (!h.active) return searchlight.off();
    this.time += frameDt;
    const shows = HELI.byDay + (1 - HELI.byDay) * night;
    (this.beam.material as THREE.MeshBasicMaterial).opacity = HELI.shaft.level * shows;
    (this.pool.material as THREE.MeshBasicMaterial).opacity = HELI.poolOpacity * shows * (1 - lookUniforms.uGfx.value);
    const x = h.px + (h.x - h.px) * alpha;
    const z = h.pz + (h.z - h.pz) * alpha;
    const sx = h.pspotX + (h.spotX - h.pspotX) * alpha;
    const sz = h.pspotZ + (h.spotZ - h.pspotZ) * alpha;
    const y = h.y + Math.sin(this.time * 0.9) * 0.8;
    this.body.position.set(x, y, z);
    this.body.rotation.set(0.12, -h.heading, 0, 'YXZ');
    this.rotor.rotation.y = this.time * HELI.rotorRate;
    this.tail.rotation.x = this.time * HELI.rotorRate * 1.6;
    this.pool.position.set(sx, 0.24, sz);
    const n = this.beamPos.count / 3;
    // Out of the lamp under its nose (step 174's model).
    this.body.updateMatrix();
    const lamp = this.lamp.set(0.3, 0.2, -1.7).applyMatrix4(this.body.matrix);
    this.beamUniforms.uSpot.value.set(sx, 0.2, sz);
    searchlight.aim(lamp.x, lamp.y, lamp.z, sx, 0.2, sz, HELI.spotRadius, HELI.lit.level * shows);
    this.beamUniforms.uAir.value = this.time;
    for (let i = 0; i < n; i++) {
      for (const [k, j] of [[1, i], [2, i + 1]] as const) {
        const a = (j / n) * Math.PI * 2;
        this.beamPos.setXYZ(i * 3 + k, sx + Math.cos(a) * HELI.spotRadius, 0.2, sz + Math.sin(a) * HELI.spotRadius);
      }
      this.beamPos.setXYZ(i * 3, lamp.x, lamp.y, lamp.z);
    }
    this.beamPos.needsUpdate = true;
    const blink = Math.floor(this.time * 2) % 2 === 0;
    this.coronas.add(x, y + 0.3, z, blink ? 0xff4030 : 0xffffff, 1.4, 0, 0);
  }
}
