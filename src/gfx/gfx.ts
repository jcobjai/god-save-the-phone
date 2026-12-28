import * as THREE from 'three';
import { beacons, searchlight } from './beacons';
import { shadeSize } from './shadeSize';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GFX } from '../config';
import { lookUniforms } from '../render/look';
import { Mirror } from './mirror';
import { motion } from './motion';
import { BLOOM_DOWN, BLOOM_UP, COMPOSITE, QUAD_VERT, SHAFTS } from './shaders';
import { sunSpot } from './shafts';
import { fitShadow } from './shadows';
import { drawSize, gfxState } from './weight';
import { EDGES } from './edges';

/**
 * GFX-FRONTS: the mirror is drawn in two parts over two frames, so frames cost alike: these scene groups (what stands still:
 * the ground, the blocks, the sky) in the first, everything else (people, vehicles, street furniture) in the second.
 */
const MIRROR_FIRST = new Set(['city', 'sky', 'landmarks', 'gfx_mirror_city']);
/** Scene groups the mirror leaves out. */
const MIRROR_SKIPS = new Set(['tactile', 'lookWords', 'apron', 'shadows', 'town', 'slice', 'fineProps', 'trails', 'beams', 'spray', 'grass']);

export interface GfxHost {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  city: THREE.Object3D;
}

/** What the time of day hands over each frame (src/render/Atmosphere.ts). */
export interface GfxHour {
  /** Weight times daylight: how much of the after-rain hour applies. */
  mix: number;
  exposure: number;
  air: THREE.Color;
}

/**
 * The baked buildings as shadow casters only: they draw nothing in the picture, but throw the sun's shadow across the
 * Circus at a fraction of the triangles of the rebuilt fronts. Taken before anything hides baked triangles.
 */
export function shadowProxies(city: THREE.Object3D): THREE.Group {
  const group = new THREE.Group();
  group.name = 'gfx_casters';
  // The same blocks again, in their own material: what the wet road's mirror shows instead of the rebuilt fronts (a blurred
  // half-size reflection cannot tell them apart, and they are a tenth of the triangles).
  const standIns = new THREE.Group();
  standIns.name = 'gfx_mirror_city';
  standIns.visible = false;
  group.userData.standIns = standIns;
  const mat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
  // Step 444: these cast with their far sides, so a wall with the sun behind it is its own caster; drawn nearer the sun by
  // what the comparison gives away and a sill's depth, or low sun comes in along its foot and on to its sills.
  const nearer = new THREE.MeshDepthMaterial();
  nearer.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\n\tgl_Position.z += ${(2 * (GFX.shadow.bias - GFX.shadow.sill / GFX.shadow.far)).toFixed(6)};`);
  };
  city.updateMatrixWorld(true);
  city.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !o.name.startsWith('bld')) return;
    const src = o.geometry as THREE.BufferGeometry;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', src.getAttribute('position'));
    if (src.index) g.setIndex(src.index.clone());
    g.boundingSphere = src.boundingSphere?.clone() ?? null;
    g.boundingBox = src.boundingBox?.clone() ?? null;
    const m = new THREE.Mesh(g, mat);
    m.matrixAutoUpdate = false;
    m.matrix.copy(o.matrixWorld);
    m.castShadow = true;
    m.customDepthMaterial = nearer;
    group.add(m);
    const full = new THREE.BufferGeometry();
    for (const name of Object.keys(src.attributes)) full.setAttribute(name, src.getAttribute(name));
    full.setIndex(g.index);
    full.boundingSphere = g.boundingSphere;
    full.boundingBox = g.boundingBox;
    const twin = new THREE.Mesh(full, o.material);
    twin.matrixAutoUpdate = false;
    twin.matrix.copy(o.matrixWorld);
    twin.name = o.name;
    // Step 303: or a wall in the shade lies in the road as bright as one in the sun.
    twin.receiveShadow = true;
    standIns.add(twin);
  });
  group.visible = false;
  return group;
}

/**
 * GFX-CIRCUS (D-024): draws the frame at Oxford Circus. One drawing of the scene into a float target with its depth, one
 * smaller drawing for the wet ground's mirror, then contact shading from that depth, air, bloom, a film curve and a grade.
 * Everything is scaled by the weight, so it hands over to the ordinary path (src/slice) without a step.
 */
export class Gfx {
  weight = 0;
  private hour: GfxHour = { mix: 0, exposure: 1, air: new THREE.Color() };
  private readonly scene: THREE.WebGLRenderTarget;
  private readonly bloom: THREE.WebGLRenderTarget[] = [];
  private readonly mirror = new Mirror();
  private readonly ao: GTAOPass;
  private readonly quad = new FullScreenQuad();
  private readonly down: THREE.ShaderMaterial;
  private readonly up: THREE.ShaderMaterial;
  private readonly composite: THREE.ShaderMaterial;
  /** Step 511: the finished picture, before its edges are smoothed. */
  private readonly whole = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  private readonly edges: THREE.ShaderMaterial;
  /** Step 487: the sunbeams' own small picture. */
  private readonly shafts = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
  private readonly beams: THREE.ShaderMaterial;
  private readonly spot = new THREE.Vector3();
  private readonly size = new THREE.Vector2();
  private receiving = false;
  private readonly sunDir = new THREE.Vector3();
  /** Where the ordinary path keeps the sun (src/slice). */
  private readonly baseDir = new THREE.Vector3(...GFX.nightKey).normalize();
  /** Called when the sun is handed back, so the ordinary path puts it where it wants it. */
  onRelease: (() => void) | null = null;
  private readonly hourDir = new THREE.Vector3(...GFX.hour.sunDir).normalize();
  private saved: { l: number; r: number; t: number; b: number; far: number; bias: number; normalBias: number; radius: number } | null = null;
  private readonly hidden: THREE.Object3D[] = [];
  private frame = 0;
  private screenW = 0;
  private screenH = 0;
  private scale = 0;
  private readonly blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  private readonly standIns: THREE.Group;
  private readonly uncast: THREE.Object3D[] = [];
  /** The rebuilt town's shadow distance (src/slice/town.ts), lowered while the baked blocks cast for it. */
  town: { shadowReach: number } | null = null;
  private townReach = 0;

  /** Told when the wet ground's mirror is about to be drawn, and when it has been. */
  onMirror: ((on: boolean) => void) | null = null;

  constructor(
    private readonly host: GfxHost,
    private readonly casters: THREE.Group,
  ) {
    const depth = new THREE.DepthTexture(4, 4);
    depth.type = THREE.UnsignedIntType;
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: GFX.aa, depthTexture: depth });
    for (let i = 0; i < GFX.bloom.levels; i++) this.bloom.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.ao = new GTAOPass(host.scene, host.camera, 4, 4, { depthTexture: depth });
    this.ao.output = GTAOPass.OUTPUT.Off;
    this.ao.updateGtaoMaterial({ radius: GFX.ao.radius, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: GFX.ao.samples, distanceFallOff: 1, screenSpaceRadius: false });
    this.ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1.4, rings: 2, samples: GFX.ao.samples });
    const mat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, add = false): THREE.ShaderMaterial =>
      new THREE.ShaderMaterial({ vertexShader: QUAD_VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...(add ? { blending: THREE.AdditiveBlending, transparent: true } : {}) });
    this.down = mat(BLOOM_DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uCurve: { value: new THREE.Vector3() } });
    this.up = mat(BLOOM_UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } }, true);
    this.beams = mat(SHAFTS, { tDepth: { value: depth }, uSunSpot: { value: this.spot } });
    this.edges = mat(EDGES, { tPicture: { value: this.whole.texture }, uTexel: { value: new THREE.Vector2() } });
    const G = GFX.grade;
    this.composite = mat(COMPOSITE, {
      tColor: { value: this.scene.texture },
      tDepth: { value: depth },
      tAo: { value: this.ao.pdRenderTarget.texture },
      tBloom: { value: this.bloom[0]!.texture },
      tShafts: { value: this.shafts.texture },
      uShaftTexel: { value: new THREE.Vector2() },
      uSunSpot: { value: this.spot },
      uInvProj: { value: new THREE.Matrix4() },
      uCamWorld: { value: new THREE.Matrix4() },
      uSunDir: { value: new THREE.Vector3() },
      uSunColor: { value: new THREE.Color() },
      uAir: { value: new THREE.Color() },
      uW: { value: 0 },
      uHour: { value: 0 },
      uAo: { value: GFX.ao.strength },
      uHaze: { value: new THREE.Vector4(GFX.haze.density, GFX.haze.falloff, GFX.haze.glow, GFX.haze.glowPower) },
      uHazeSky: { value: GFX.haze.sky },
      uBloom: { value: GFX.bloom.strength },
      uExposure: { value: 1 },
      uLift: { value: new THREE.Vector3(...G.lift) },
      uGain: { value: new THREE.Vector3(...G.gain) },
      uGrade: { value: new THREE.Vector3(G.contrast, G.saturation, G.vignette) },
      uBeacons: { value: 0 },
      uSpotAt: { value: searchlight.at },
      uSpotAxis: { value: searchlight.axis },
      uSpotWiden: searchlight.widen,
      uViewProj: { value: new THREE.Matrix4() },
      uBefore: motion.before,
      uBlur: motion.blur,
      uRider: motion.rider,
      uGoing: motion.going.count,
      uGoAt: motion.going.at,
      uGoBy: motion.going.by,
      uBeaconAt: { value: beacons.at },
      uBeaconColor: { value: beacons.color },
    });
    host.scene.add(casters);
    this.standIns = casters.userData.standIns as THREE.Group;
    host.scene.add(this.standIns);
    lookUniforms.uMirror.value = this.mirror.target.texture;
  }

  /**
   * Once a frame, after the ordinary light and shadow have been set for the frame. `weight`: 0 away from the Circus, 1 in it.
   * Takes over the sun's direction and its shadow box while the weight is above 0, and gives them back at 0.
   */
  update(weight: number, hour: GfxHour): void {
    this.weight = weight;
    this.hour = hour;
    const { sun, city } = this.host;
    const on = weight > 0;
    // The baked city takes shadows only while the new picture is switched on at all (a different program: not per frame).
    if (gfxState.on !== this.receiving) {
      this.receiving = gfxState.on;
      city.traverse((o) => {
        if (o instanceof THREE.Mesh && (o.name.startsWith('bld') || o.name.startsWith('mrk'))) o.receiveShadow = this.receiving;
      });
    }
    lookUniforms.uGfx.value = weight;
    lookUniforms.uMirrorOn.value = weight;
    // Only while the shadows are drawn (`shadows`).
    this.casters.visible = false;
    const cam = sun.shadow.camera;
    if (!on) {
      if (this.saved) {
        const s = this.saved;
        cam.left = s.l;
        cam.right = s.r;
        cam.top = s.t;
        cam.bottom = s.b;
        cam.far = s.far;
        cam.updateProjectionMatrix();
        sun.shadow.bias = s.bias;
        sun.shadow.normalBias = s.normalBias;
        sun.shadow.radius = s.radius;
        this.saved = null;
        for (const o of this.uncast) o.castShadow = true;
        this.uncast.length = 0;
        if (this.town) this.town.shadowReach = this.townReach;
        this.onRelease?.();
      }
      return;
    }
    if (!this.saved) {
      this.saved = { l: cam.left, r: cam.right, t: cam.top, b: cam.bottom, far: cam.far, bias: sun.shadow.bias, normalBias: sun.shadow.normalBias, radius: sun.shadow.radius };
      const S = GFX.shadow;
      cam.left = cam.bottom = -S.radius;
      cam.right = cam.top = S.radius;
      cam.far = S.far;
      cam.updateProjectionMatrix();
      sun.shadow.bias = S.bias;
      sun.shadow.normalBias = S.normalBias;
      sun.shadow.radius = S.softness;
      // The barriers stand at the edge of the map: not worth a place in the shadow map. Fronts cast only close to.
      this.host.scene.getObjectByName('barriers')?.traverse((o) => {
        if (o instanceof THREE.Mesh && o.castShadow) {
          o.castShadow = false;
          this.uncast.push(o);
        }
      });
      if (this.town) {
        this.townReach = this.town.shadowReach;
        this.town.shadowReach = S.town;
      }
    }
    // The sun swings from where the ordinary path has it to the hour's low south-west as the weight comes up.
    this.sunDir.copy(this.baseDir).lerp(this.hourDir, hour.mix).normalize();
    const view = this.host.camera.position;
    const at = fitShadow({ x: view.x, z: view.z }, [this.sunDir.x, this.sunDir.y, this.sunDir.z], GFX.shadow.radius, sun.shadow.mapSize.x);
    sun.target.position.set(at.x, at.y, at.z);
    sun.position.copy(sun.target.position).addScaledVector(this.sunDir, GFX.shadow.back);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
  }

  /**
   * The shadow map is about to be drawn (`on`), or has been. The blocks that only throw a shadow are there for that alone: the
   * picture's own list of what to draw is made before it, so they are not gone over again in the picture, to draw nothing.
   */
  shadows(on: boolean): void {
    this.casters.visible = on && this.weight > 0;
  }

  private resize(): void {
    const { renderer } = this.host;
    renderer.getDrawingBufferSize(this.size);
    // Only when the screen or the share of it changes (no work, and nothing made, on an ordinary frame).
    if (this.size.x === this.screenW && this.size.y === this.screenH && gfxState.scale === this.scale) return;
    this.screenW = this.size.x;
    this.screenH = this.size.y;
    this.scale = gfxState.scale;
    const [w, h] = drawSize(this.size.x, this.size.y, gfxState.scale);
    // A resized mirror is empty: draw it on the next frame, whichever that is.
    this.frame = 0;
    this.scene.setSize(w, h);
    this.whole.setSize(w, h);
    (this.edges.uniforms.uTexel!.value as THREE.Vector2).set(1 / w, 1 / h);
    this.ao.setSize(...shadeSize(w, h));
    this.bloom.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
    this.shafts.setSize(Math.max(1, Math.round(w / GFX.shafts.part)), Math.max(1, Math.round(h / GFX.shafts.part)));
    (this.composite.uniforms.uShaftTexel!.value as THREE.Vector2).set(1 / this.shafts.width, 1 / this.shafts.height);
    this.mirror.setSize(Math.max(1, Math.round(w * GFX.wet.scale)), Math.max(1, Math.round(h * GFX.wet.scale)));
  }

  private pass(material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null): void {
    const { renderer } = this.host;
    this.quad.material = material;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }

  /** Draw the frame. False where the new picture does not apply: the ordinary path draws it. */
  render(): boolean {
    if (this.weight <= 0) return false;
    const { renderer, scene, camera, sun } = this.host;
    this.resize();
    const clear = renderer.autoClear;
    renderer.autoClear = true;

    // 1. What the wet ground sees (it must not look at itself while it is being drawn).
    lookUniforms.uMirrorOn.value = 0;
    // The mirror is drawn once every `GFX.wet.every` frames: its matrix is kept with it, so what stands still stays put.
    // Over two frames or more it is drawn half in one and half in the next (GFX-FRONTS), from where the camera was at the first.
    // After a jump of the camera all of it is drawn at once (step 337).
    const jump = this.mirror.jumped(camera);
    if (jump) this.frame = 0;
    const phase = this.frame++ % GFX.wet.every;
    const split = GFX.wet.every > 1 && !jump;
    // (The second half was in it already.)
    if (jump) this.frame = GFX.wet.every;
    if (phase === 0 || (split && phase === 1)) {
      // The ground's materials keep the mirror's texture bound even when they do not read it; they get a blank one for this pass.
      lookUniforms.uMirror.value = this.blank;
      if (phase === 0) this.mirror.aim(camera, GFX.wet.clipY, GFX.wet.reach);
      this.hide(split ? phase : -1);
      try {
        this.mirror.draw(renderer, scene, phase === 0);
      } finally {
        this.show();
        if (phase === (split ? 1 : 0)) this.mirror.swap();
        lookUniforms.uMirror.value = this.mirror.target.texture;
      }
    }
    lookUniforms.uMirrorMatrix.value.copy(this.mirror.matrix);
    lookUniforms.uMirrorOn.value = this.weight;

    // 2. The scene, once, with its depth.
    renderer.setRenderTarget(this.scene);
    renderer.render(scene, camera);

    // 3. Contact shading from that depth.
    this.ao.render(renderer, this.scene, this.scene, 0, false);

    // 4. Bloom: down the chain, then back up it.
    const B = GFX.bloom;
    for (let i = 0; i < this.bloom.length; i++) {
      const src = i === 0 ? this.scene : this.bloom[i - 1]!;
      this.down.uniforms.tSrc!.value = src.texture;
      (this.down.uniforms.uTexel!.value as THREE.Vector2).set(0.5 / src.width, 0.5 / src.height);
      (this.down.uniforms.uCurve!.value as THREE.Vector3).set(B.threshold, B.knee, i === 0 ? 1 : 0);
      this.pass(this.down, this.bloom[i]!);
    }
    renderer.autoClear = false;
    for (let i = this.bloom.length - 1; i > 0; i--) {
      const src = this.bloom[i]!;
      this.up.uniforms.tSrc!.value = src.texture;
      (this.up.uniforms.uTexel!.value as THREE.Vector2).set(1 / src.width, 1 / src.height);
      this.pass(this.up, this.bloom[i - 1]!);
    }
    renderer.autoClear = true;

    // 5. Air, bloom, the film curve and the grade, onto the screen.
    motion.take(camera);
    const u = this.composite.uniforms;
    (u.uInvProj!.value as THREE.Matrix4).copy(camera.projectionMatrixInverse);
    (u.uCamWorld!.value as THREE.Matrix4).copy(camera.matrixWorld);
    (u.uViewProj!.value as THREE.Matrix4).multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    (u.uSunDir!.value as THREE.Vector3).copy(this.sunDir);
    sunSpot(this.sunDir, u.uViewProj!.value as THREE.Matrix4, this.spot);
    if (this.spot.z > 0 && this.hour.mix > 0) this.pass(this.beams, this.shafts);
    (u.uSunColor!.value as THREE.Color).copy(sun.color);
    (u.uAir!.value as THREE.Color).copy(this.hour.air);
    u.uW!.value = this.weight;
    u.uBeacons!.value = beacons.count;
    u.uHour!.value = this.hour.mix;
    u.uExposure!.value = this.hour.exposure;
    this.pass(this.composite, this.whole);
    this.pass(this.edges, null);
    renderer.autoClear = clear;
    return true;
  }

  /**
   * Not in the mirror: things that draw nothing, and the rebuilt fronts and their props, which the baked blocks stand in
   * for (whole again, from the copy taken at load).
   */
  private hide(part: number): void {
    this.onMirror?.(true);
    this.hidden.length = 0;
    const off = (o: THREE.Object3D): void => {
      if (!o.visible) return;
      o.visible = false;
      this.hidden.push(o);
    };
    // `part`: 0 the first half only, 1 the second, -1 all of it at once.
    for (const o of this.host.scene.children) if (o === this.casters || MIRROR_SKIPS.has(o.name) || (part >= 0 && !(o instanceof THREE.Light) && o !== this.standIns && MIRROR_FIRST.has(o.name) !== (part === 0))) off(o);
    for (const o of this.host.city.children) if (o.name.startsWith('bld')) off(o);
    // A mark over somebody is on the screen, not in the street: a puddle does not show it.
    for (const o of this.host.scene.getObjectByName('pedestrians')?.children ?? []) if (o.name.startsWith('cue')) off(o);
    this.standIns.visible = part !== 1;
  }

  private show(): void {
    this.onMirror?.(false);
    for (const o of this.hidden) o.visible = true;
    this.standIns.visible = false;
  }

  dispose(): void {
    this.scene.dispose();
    this.bloom.forEach((t) => t.dispose());
    this.mirror.dispose();
    this.ao.dispose();
    this.down.dispose();
    this.up.dispose();
    this.composite.dispose();
    this.whole.dispose();
    this.edges.dispose();
    this.shafts.dispose();
    this.beams.dispose();
  }
}
