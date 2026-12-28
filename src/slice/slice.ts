import * as THREE from 'three';
import { shopLight } from '../render/softDisc';
import { ART, playbills } from './playhouse';
import { paintPrints } from './paintPrints';
import { BUNCH, paintBunches } from './flowers';
import { SHEET } from './prints';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { DISSOLVE, GFX, SCREEN, SHUTTERS, WINDOWS } from '../config';
import { type Form, boxDistance, formAt } from '../gfx/form';
import { gfxState } from '../gfx/weight';
import { dissolveTime, dissolveWhole, setDissolve } from '../render/dissolve';
import { leafLight } from '../render/leafLight';
import { swayable } from '../render/sway';
import { lookUniforms, wetStone, wornPaint } from '../render/look';
import { Person, Rig, stand } from '../people/People';
import type { Stander } from '../people/life';
import { standingLevel } from '../people/shade';
import { threadsFor } from '../core/share';
import { prepaint } from './prepaint';
import { idle, indoors } from './keepers';
import { CARDS, SHUT_CARDS, STICKERS } from './doorCard';
import { Kit, planned, shopPanes, wallFrame } from './kit';
import { ALONG, BUILDINGS, O, type Stretch, WALLS, X0, X1, byHand, frameOf, packStretch, stretchAhead } from './stretch';
import { playing, screenGlow, screenStuff } from './greatScreen';
import { setShine, shine } from './shine';
import { shopLamps } from './boardLight';
import { isShut, shutterDown, shutterStuff } from './shutter';
import { refill, spend } from './slim';
import { type MergePlan, type MergeTo, mergeMaterials } from './merge';
import { lampShare } from './lit';
import { TOUCH } from '../core/device';
import { rations } from '../render/rations';
import { EnvFade } from './envFade';
import { once } from '../render/onePass';
import { ReflectPlan, onlyStill, stillAlone } from './reflectPlan';
import { swings } from './swing';
import * as T from './textures';
import { STRIPED } from './stripes';

/**
 * One stretch of Old Compton Street (Frith to Greek), built as finely as we can: LDN-SLICE, a study of what "detailed" could mean.
 * It replaces what the bake put there (view only; collisions are the bake's). Performance is deliberately ignored here.
 * Every name, mark and livery is invented; nothing is traced from a photograph.
 */
export { type Building, SIGNED, building, landmark } from './front';

export interface SliceHost {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  sun: THREE.DirectionalLight;
  ambient: THREE.HemisphereLight;
  city: THREE.Object3D;
  dressing: THREE.Object3D;
  /** The street put together ahead on another thread (`stretchAhead`); without it, it is put together here. */
  stretch?: Stretch | null;
  /** PEOPLE-REAL: the shops' people are drawn by the cast (`Slice.standers`), not sculpted here. */
  cast?: boolean;
}

export class Slice {
  readonly root: THREE.Group;
  /** Draws the frame with contact shading; null-safe: the ordinary path is used far away. */
  readonly centre = new THREE.Vector3(303, 0, 73.5);
  private readonly mats: Map<string, THREE.Material>;
  /** GFX-MAP: the materials that share a draw (`merge.ts`); null with `GFX.merge.on` off or `?nomerge` (to compare). */
  /** The graphics card has lost everything it was given: what is no longer kept here is made again (step 145). */
  anew(): void {
    this.merged?.anew();
    this.town?.anew();
    // What glass and stone reflect was drawn on the card, and lights the whole street: taken again at the next update.
    this.envFade.drop();
    this.host.scene.environment = null;
    this.shot = -99;
    const meshes = (l: readonly THREE.Object3D[]): THREE.Mesh[] => l.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh);
    const [full, lite] = [refill(meshes(this.full)), refill(meshes(this.lite))];
    void stretchAhead().then((s) => {
      const made = s ?? packStretch();
      full([...Kit.meshes(planned(made.full, this.plan), this.mats, true).children] as THREE.Mesh[]);
      lite([...Kit.meshes(planned(made.lite, this.plan), this.mats, false).children] as THREE.Mesh[]);
    });
  }
  private readonly merged: ReturnType<typeof mergeMaterials> | null;
  readonly plan: Map<string, MergeTo> | undefined;
  private readonly env: THREE.PMREMGenerator;
  private readonly envFade: EnvFade;
  private readonly cube = new THREE.WebGLCubeRenderTarget(GFX.mirrorCube, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  private readonly cubeCam = new THREE.CubeCamera(0.3, 600, this.cube);
  private readonly lights: THREE.PointLight[] = [];
  private lampsHeld: 0 | 1 | null = null;
  private composer: EffectComposer | null = null;
  private readonly size = new THREE.Vector2();
  private shot = -99;
  private glassWaits = false;
  private readonly reflecting = new ReflectPlan();
  private readonly sunAt = new THREE.Vector2(NaN, NaN);
  private readonly sunDir = new THREE.Vector3(...GFX.nightKey).normalize();
  /** The rest of the streets, built as the camera comes near. */
  /** Longest reflection update so far (ms). */
  reflectMs = 0;
  town: { root: THREE.Object3D; shadowReach: number; update: (at: THREE.Vector3) => void; who(camera: THREE.Camera, hours: number): void; notice(x: number, z: number): void; anew(): void; unshaded: (cache: THREE.Object3D[]) => void } | null = null;
  /** GFX-MAP: the stretch in full and in its lighter form; which is on show, and when it last changed. */
  private readonly full: THREE.Object3D[];
  private readonly lite: THREE.Object3D[];
  private readonly folk: THREE.Object3D[];
  /** Who is in the shops, for the cast to draw. */
  readonly standers: Stander[] = [];
  /** Step 489: and in those of them that shut for the night: only while `open`. */
  readonly dayStanders: Stander[] = [];
  open = true;
  private form: Form = 'full';
  private turned = -99;
  private wasShown = false;
  /** Each of them: 0 not drawn, 1 drawn, 2 drawn and throwing a shadow. */
  private readonly folkState: number[] = [];
  private frame = 0;
  private folkCast = true;
  private readonly castNear = (o: THREE.Object3D): void => {
    if (o.userData.casts) (o as THREE.Mesh).castShadow = this.folkCast;
  };
  private readonly v = new THREE.Vector3();
  props: { away(shut: boolean, now: number): void; update: (at: THREE.Vector3) => void } | null = null;
  parked: { update: (at: THREE.Vector3) => void } | null = null;
  readonly materials: Map<string, THREE.Material>;
  private night = -1;
  private readonly glowing: THREE.Material[] = [];
  /** GFX-CIRCUS: how much of this path's own brighter break in the cloud applies (the new picture brings its own sun). */
  boost = 1;

  /** GFX-CIRCUS: the sun was moved by someone else; put it back on the next update. */
  resetSun(): void {
    this.sunAt.set(NaN, NaN);
  }

  /** LOAD: in parts. */
  static *build(host: SliceHost): Generator<void, Slice> {
    const mats = materials();
    yield;
    const merged = GFX.merge.on && !new URLSearchParams(location.search).has('nomerge') ? mergeMaterials(mats) : null;
    yield;
    clearOld(host);
    yield;
    return new Slice(host, mats, merged);
  }

  private constructor(private readonly host: SliceHost, mats: Map<string, THREE.Material>, merged: ReturnType<typeof mergeMaterials> | null) {
    this.mats = this.materials = mats;
    this.merged = merged;
    this.plan = merged?.plan;
    performance.mark('load slice build');
    const built = build(this.mats, host.stretch ?? packStretch(), this.plan, host.cast ? [this.standers, this.dayStanders] : null);
    // (170 MB, and merged into meshes by now.)
    host.stretch = null;
    performance.mark('load slice built');
    this.root = built.root;
    this.root.name = 'slice';
    // The people of the street are not part of either form (they cannot dissolve): they have a distance of their own.
    this.full = this.root.children.filter((o) => o instanceof THREE.Mesh);
    this.folk = this.root.children.filter((o) => !(o instanceof THREE.Mesh) && !(o as THREE.Light).isLight);
    for (const f of this.folk) f.traverse((o) => { o.userData.casts = (o as THREE.Mesh).castShadow === true; });
    for (const o of this.full) o.userData.casts = (o as THREE.Mesh).castShadow === true;
    this.lite = built.lite;
    for (const o of this.lite) {
      o.visible = false;
      this.root.add(o);
    }
    host.scene.add(this.root);
    host.renderer.shadowMap.enabled = true;
    // (PCFSoft is gone from three, which makes it this one the first time a shadow is drawn: every shader asked for before that was made twice, step 491.)
    host.renderer.shadowMap.type = THREE.PCFShadowMap;
    const { sun } = host;
    sun.castShadow = true;
    sun.shadow.mapSize.set(GFX.shadow.size, GFX.shadow.size);
    const c = sun.shadow.camera;
    c.left = c.bottom = -42;
    c.right = c.top = 42;
    c.near = 1;
    c.far = 160;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 5;
    const dir = new THREE.Vector3(...GFX.nightKey).normalize();
    sun.target.position.copy(this.centre);
    sun.position.copy(this.centre).addScaledVector(dir, 80);
    host.scene.add(sun.target);
    this.env = new THREE.PMREMGenerator(host.renderer);
    this.envFade = new EnvFade(host.renderer, this.env, GFX.reflectFade);
    this.cubeCam.position.set(this.centre.x, 3.2, this.centre.z);
    host.scene.add(this.cubeCam);
    for (const b of BUILDINGS) {
      const { frame, length } = frameOf(b);
      const l = new THREE.PointLight({ sweets: 0xff9ad0, bar: 0xff4fa8, pearl: 0xffb0d0, records: 0xffd9a0 }[b.shop.goods as string] ?? 0xffc98a, 0, 8, 1.8);
      l.position.set(length / 2, 2.4, 1.1).applyMatrix4(frame);
      l.userData.shuts = b.shop.shuts;
      this.lights.push(l);
      this.root.add(l);
    }
    for (const x of [30.4, 13.2]) {
      const l = new THREE.PointLight(0xffb868, 0, 13, 1.6);
      l.position.set(x, 4.9, x > 20 ? -3.8 : 3.8).applyMatrix4(wallFrame(O, ALONG, 0).frame);
      this.lights.push(l);
      this.root.add(l);
    }
    // Everybody throws a real shadow here.
    host.scene.traverse((o) => {
      if (o instanceof THREE.InstancedMesh && !(Array.isArray(o.material) ? o.material[0]! : o.material).transparent) o.castShadow = true;
    });
  }

  /** Lights drawn by others (the vehicles), to come up with the night as the street's own do. */
  glow(lights: Iterable<THREE.Material>): void {
    this.glowing.push(...lights);
    this.night = -1;
  }

  /** Once a frame, before drawing. `night` is 0 by day, 1 when the lamps are lit. */
  update(hours: number, night: number): void {
    const M = this.mats;
    if (Math.abs(night - this.night) > 0.01) {
      this.night = night;
      const set = (name: string, day: number, dark: number): void => void (M.get(name) as THREE.MeshBasicMaterial).color.setScalar(day + (dark - day) * night);
      set('shop', 0.78, 0.82);
      set('turn', 0.78, 0.82);
      set('prints', 0.78, 0.82);
      set('bunches', 0.78, 0.82);
      set('room', WINDOWS.room.day, WINDOWS.room.night);
      for (const n of ['roomLit', 'workLit', 'strip', 'drape', 'drapeLit', 'net'] as const) set(n, WINDOWS[n].day, WINDOWS[n].night);
      for (const [n, as] of [['slats', 'drape'], ['slatsLit', 'drapeLit']] as const) set(n, WINDOWS[as].day, WINDOWS[as].night);
      (M.get('paneGlass') as THREE.Material).opacity = WINDOWS.glass.day + (WINDOWS.glass.night - WINDOWS.glass.day) * night;
      setShine(night);
      set('bulb', 1.25, 1.5);
      set('lamp', 0.7, 1.7);
      set('festoon', 0.72, 1.6);
      set('neonPink', 1.1, 1.9);
      (M.get('spill') as THREE.MeshBasicMaterial).color.setScalar(GFX.spill.night * night * night);
      M.get('spill')!.visible = night > 0.02;
      (M.get('spillDay') as THREE.MeshBasicMaterial).color.copy((M.get('spill') as THREE.MeshBasicMaterial).color);
      for (const m of [...M.values(), ...this.glowing]) if (m instanceof THREE.MeshStandardMaterial && m.userData.glows) m.emissiveIntensity = (m.userData.glows as number) * (0.12 + 0.88 * night);
    }
    const thrown = M.get('screenSpill') as THREE.MeshBasicMaterial;
    thrown.visible = night > 0.02;
    thrown.color.setRGB(...screenGlow(playing())).multiplyScalar(SCREEN.spill.night * night * night);
    const down = shutterDown(hours);
    (M.get('shutter')!.userData.down as (d: number, n: number) => void)(down, night);
    M.get('spillDay')!.visible = night > 0.02 && down < 0.8;
    // Step 522: the lamps over the boards of those shops, and what they light.
    shopLamps.value = 1 - down;
    (M.get('lampDay') as THREE.MeshBasicMaterial).color.copy((M.get('lamp') as THREE.MeshBasicMaterial).color).multiplyScalar(1 - down * 0.94);
    this.open = down <= 0.6;
    this.merged?.sync();
    (M.get('barberPole') as THREE.MeshStandardMaterial).map!.offset.x = (dissolveTime.value * GFX.hung.pole) % 1;
    // The lamps are lights only where and when they can be seen: a light at no brightness still costs every lit pixel on the map.
    const lit = this.lampsHeld ?? lampShare(night, Math.hypot(this.host.camera.position.x - this.centre.x, this.host.camera.position.z - this.centre.z), GFX.sliceLamps);
    for (const l of this.lights) {
      l.visible = lit > 0;
      l.intensity = night * lit * (l.distance > 10 ? 26 : 9) * (l.userData.shuts ? 1 - down * (1 - SHUTTERS.left) : 1);
    }
    // Costs nothing to speak of from anywhere else.
    this.host.renderer.shadowMap.autoUpdate = this.near && this.frame % GFX.shadow.every === 0;
    // GFX-CIRCUS diet: the studied stretch itself is only drawn from where it can be seen (it was drawn from everywhere once
    // the town existed, 750 m away at Oxford Circus included; `GFX.sliceReach` is past the day's haze: about 2.7M triangles a pass).
    const cam0 = this.host.camera.position;
    const close = Math.hypot(cam0.x - this.centre.x, cam0.z - this.centre.z) < GFX.sliceReach;
    const shown = this.near && close;
    // GFX-MAP: in full close to, in the lighter form further off; one gives way to the other a pixel at a time (FB-1210-1).
    const v = this.v.set(cam0.x, 0, cam0.z).applyMatrix4(STREET_INV);
    const d = boxDistance(STRETCH, v.x, v.z);
    const now = dissolveTime.value;
    const turning = now < this.turned + DISSOLVE.town;
    if (shown && !this.wasShown) {
      // Coming into range (far off, through the haze): straight into the right form, with no hand-over to draw both for.
      const first = gfxState.on ? formAt('lite', d, GFX.fronts) : 'full';
      if (first !== this.form && !turning) {
        for (const o of first === 'lite' ? this.lite : this.full) setDissolve((o as THREE.Mesh).geometry, now - DISSOLVE.town, 1);
        this.form = first;
      }
    } else if (!turning && shown) {
      const want = gfxState.on ? formAt(this.form, d, GFX.fronts) : 'full';
      if (want !== this.form) {
        const [out, into] = want === 'lite' ? [this.full, this.lite] : [this.lite, this.full];
        for (const o of out) if (o instanceof THREE.Mesh) setDissolve(o.geometry, now, -1);
        for (const o of into) if (o instanceof THREE.Mesh) setDissolve(o.geometry, now, 1);
        this.form = want;
        this.turned = now;
      }
    }
    this.wasShown = shown;
    const both = now < this.turned + DISSOLVE.town;
    const casts = d < (this.town?.shadowReach ?? GFX.shadow.town);
    for (const o of this.full) {
      o.visible = shown && (this.form === 'full' || both);
      // Shadows only fall near the camera: the whole street is not worth drawing into the shadow map from further off.
      if (o.userData.casts) (o as THREE.Mesh).castShadow = casts;
    }
    for (const o of this.lite) o.visible = shown && (this.form === 'lite' || both);
    this.frame++;
    for (let i = 0; i < this.folk.length; i++) {
      const f = this.folk[i]!;
      const at = f.userData.stands as THREE.Vector3;
      const far = shown && (this.open || !f.userData.day) ? Math.hypot(at.x - cam0.x, at.z - cam0.z) : Infinity;
      const state = far < GFX.slicePeopleShadow ? 2 : far < GFX.slicePeople ? 1 : 0;
      // Finer close to, once their shapes have come (asked for as the street comes into reach, to be ready by then).
      const who = f.userData.person as Person;
      if (far < GFX.slicePeople * GFX.slicePeopleAhead) who.ahead(1);
      if (state) who.detail(standingLevel(far, who.detailLevel), true);
      if (state && (far < GFX.keepers.slow || (this.frame + i) % 3 === 0)) (f.userData.idles as (t: number) => void)(now);
      if (state === this.folkState[i]) continue;
      this.folkState[i] = state;
      f.visible = state > 0;
      this.folkCast = state === 2;
      f.traverse(this.castNear);
    }
    // A brighter break in the cloud than the rest of the city gets.
    if (this.near) {
      this.host.sun.intensity *= 1 + 0.75 * this.boost;
      this.host.ambient.intensity *= 1 - 0.14 * this.boost;
    }
    // Shadows and reflections follow the camera, in steps, so they do not crawl.
    const cam = this.host.camera.position;
    const cx = Math.round(cam.x / 8) * 8;
    const cz = Math.round(cam.z / 8) * 8;
    if (cx !== this.sunAt.x || cz !== this.sunAt.y) {
      this.sunAt.set(cx, cz);
      const { sun } = this.host;
      sun.target.position.set(cx, 0, cz);
      sun.position.set(cx, 0, cz).addScaledVector(this.sunDir, 80);
      sun.target.updateMatrixWorld();
    }
    // Not moved while a re-shot is under way: its six faces are of one place.
    const due = !this.reflecting.busy && (Math.abs(hours - this.shot) > 0.3 || this.cubeCam.position.distanceTo(cam) > 40);
    if (due && !this.glassWaits) {
      this.shot = hours;
      this.cubeCam.position.set(cam.x, 3.2, cam.z);
    }
    const step = this.reflecting.step(due && !this.glassWaits, !!this.host.scene.environment);
    if (step.faces.length) this.reflect(step.faces);
    if (step.finish) {
      this.host.scene.environment = this.envFade.take(this.cube.texture);
    }
    this.envFade.step();
    this.town?.update(cam);
    this.town?.who(this.host.camera, hours);
    this.props?.away(isShut(hours), dissolveTime.value);
    this.props?.update(cam);
    this.parked?.update(cam);
  }

  /** Is this point part of the studied stretch? */
  /** Is (x, z) a face this stretch builds? With a wall direction, only faces along the street are: a corner face
   *  turned to a side street (Frith, Greek) is left to the town (FB-1209). */
  covers(x: number, z: number, dx?: number, dz?: number): boolean {
    const v = new THREE.Vector3(x, 0, z).applyMatrix4(STREET_INV);
    if (!(v.x > X0 - 1 && v.x < X1 + 1 && Math.abs(v.z) < 9.5)) return false;
    if (dx === undefined || dz === undefined) return true;
    const d = new THREE.Vector3(dx, 0, dz).transformDirection(STREET_INV);
    return Math.abs(d.x) > 0.7 && byHand(x, z);
  }

  get near(): boolean {
    if (this.town) return true;
    return Math.hypot(this.host.camera.position.x - this.centre.x, this.host.camera.position.z - this.centre.z) < 140;
  }

  /** GFX-MAP, step 15: hold the lamps lit (1) or out (0) whatever the hour and the place, or let them be (null): each is its own set of shaders, and both are made while loading. */
  warmLamps(held: 0 | 1 | null): void {
    this.lampsHeld = held;
    for (const l of this.lights) l.visible = held !== null ? held > 0 : l.visible;
  }

  /** GFX-MAP, step 13: all six ways at once, for whatever is shown now (`src/gfx/warm.ts`): these are shaders of their own. */
  warmGlass(): void {
    this.reflect([0, 1, 2, 3, 4, 5]);
  }

  /**
   * Step 491: taking the first reflection drew the street six ways before one of its shaders had been asked for, each waiting for the
   * last. It is put off (`wait`) until they are made; an empty sky stands in, as whether there is one is part of every shader.
   */
  glassWait(wait: boolean): void {
    const { scene } = this.host;
    if (wait === this.glassWaits) return;
    this.glassWaits = wait;
    if (wait && !scene.environment) scene.environment = this.envFade.take(this.cube.texture);
    else if (!wait) {
      this.envFade.drop();
      scene.environment = null;
      this.shot = -99;
    }
  }

  /** Step 491: asks for the shaders of what the glass sees (`compileAhead`). */
  compileGlass(): void {
    const { scene, renderer } = this.host;
    const lit = this.lights.map((l) => l.visible);
    for (const l of this.lights) l.visible = false;
    try {
      stillAlone(scene, () => renderer.compile(scene, this.cubeCam.children[0] as THREE.PerspectiveCamera));
    } finally {
      this.lights.forEach((l, i) => (l.visible = lit[i]!));
    }
  }

  /**
   * MOBILE (D-055): a black sky, as big as the one that lights the street. What the glass sees is lit by none, but whether there is one
   * is part of every shader: with none at all a phone had sixty more of them to make.
   */
  private noSky(): THREE.Texture {
    return (this.black ??= this.env.fromCubemap(new THREE.WebGLCubeRenderTarget(this.cube.width, { type: this.cube.texture.type }).texture).texture);
  }
  private black: THREE.Texture | null = null;

  /** MOBILE: the hand-built street's two forms, and where its middle is (`Larder`). */
  get forms(): { full: readonly THREE.Object3D[]; lite: readonly THREE.Object3D[]; x: number; z: number } {
    return { full: this.full, lite: this.lite, x: this.centre.x, z: this.centre.z };
  }

  /** What glass, paint and wet stone see: these faces of it (`ReflectPlan`: a face a frame). */
  private reflect(faces: readonly number[]): void {
    const { scene, renderer } = this.host;
    const old = scene.environment;
    scene.environment = TOUCH ? this.noSky() : null;
    // Nor do the lamps light it: with them it would be one more shader of everything, for a glow no window shows.
    const lit = this.lights.map((l) => l.visible);
    for (const l of this.lights) l.visible = false;
    const t0 = performance.now();
    // Three draws the six in one call (and makes the smaller copies with the last): the faces not wanted now are passed over.
    const draw = renderer.render;
    let face = 0;
    renderer.render = (s, c) => {
      if (faces.includes(face++)) draw.call(renderer, s, c);
    };
    try {
      // Glass sees the street's colours and the sky, not every glazing bar: the rebuilt fronts sit this one out.
      // (MOBILE: nor anything that has not been seen in the street yet: six ways round it sent up half the town at once.)
      rations?.hold(scene, this.host.camera, true);
      onlyStill(scene, renderer.shadowMap, !!this.host.sun.shadow.map, () => this.cubeCam.update(renderer, scene));
    } finally {
      renderer.render = draw;
      rations?.release();
    }
    this.lights.forEach((l, i) => (l.visible = lit[i]!));
    this.reflectMs = Math.max(this.reflectMs, performance.now() - t0);
    scene.environment = old;
  }

  /** Draw with ambient occlusion. False if the ordinary path should be used. */
  render(): boolean {
    if (!this.near) return false;
    const { renderer, scene, camera } = this.host;
    renderer.getSize(this.size);
    const pr = renderer.getPixelRatio();
    if (!this.composer) {
      const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(renderer, target);
      this.composer.addPass(new RenderPass(scene, camera));
      const ao = new GTAOPass(scene, camera, 4, 4);
      ao.output = GTAOPass.OUTPUT.Default;
      ao.blendIntensity = 0.95;
      ao.updateGtaoMaterial({ radius: 0.55, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
      ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, radiusExponent: 1.4, rings: 2, samples: 16 });
      // Glass, light pools and shadows are not there as far as contact shading goes.
      const pass = ao as unknown as { _overrideVisibility: () => void };
      const hide = pass._overrideVisibility.bind(ao);
      const cache = (ao as unknown as { _visibilityCache: THREE.Object3D[] })._visibilityCache;
      pass._overrideVisibility = () => {
        hide();
        scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh) || !o.visible) return;
          const mat = (Array.isArray(o.material) ? o.material[0] : o.material) as THREE.Material;
          if (!mat.transparent && mat.depthWrite) return;
          o.visible = false;
          cache?.push(o);
        });
        if (cache) this.town?.unshaded(cache);
      };
      // Contact shading is soft by nature: half the pixels each way, a quarter of the cost, and it does not show.
      const full = ao.setSize.bind(ao);
      ao.setSize = (w: number, h: number) => full(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
      // The shadow map was drawn a second time for this pass's own drawing of the scene (4M triangles a frame in Soho,
      // found 18 Dec): it is already up to date from the frame's first drawing.
      const draw = ao.render.bind(ao);
      ao.render = (...args: Parameters<typeof draw>) => {
        const was = renderer.shadowMap.autoUpdate;
        renderer.shadowMap.autoUpdate = false;
        try {
          draw(...args);
        } finally {
          renderer.shadowMap.autoUpdate = was;
        }
      };
      this.composer.addPass(ao);
      this.composer.addPass(new OutputPass());
    }
    const c = this.composer as EffectComposer & { _w?: number; _h?: number; _p?: number };
    if (c._w !== this.size.x || c._h !== this.size.y || c._p !== pr) {
      c._w = this.size.x;
      c._h = this.size.y;
      c._p = pr;
      c.setPixelRatio(pr);
      c.setSize(this.size.x, this.size.y);
    }
    c.render();
    return true;
  }
}

const STREET_INV = wallFrame(O, ALONG, 0).frame.clone().invert();
/** The stretch in the street's own frame: along it, and across to the backs of the fronts. */
const STRETCH = [X0, -9.5, X1, 9.5] as const;

/** Take away what the bake and the dressing put where this goes: triangles wholly inside a facade's slab, or standing in the street. */
function clearOld(host: SliceHost): void {
  const boxes = WALLS.map((w) => {
    const { frame, length } = wallFrame(w.a, w.b, 0);
    return { inv: frame.clone().invert(), length };
  });
  const st = wallFrame(O, ALONG, 0).frame.clone().invert();
  const v = new THREE.Vector3();
  const inWall = (p: THREE.Vector3): boolean =>
    p.y > -1 && boxes.some(({ inv, length }) => {
      v.copy(p).applyMatrix4(inv);
      const over = v.y > 8 ? 1 : 0.3;
      return v.x > -over && v.x < length + over && v.z > (v.y < 4.4 ? -4.3 : -0.95) && v.z < 2.2;
    });
  const inStreet = (p: THREE.Vector3): boolean => {
    v.copy(p).applyMatrix4(st);
    return v.x > X0 && v.x < X1 && Math.abs(v.z) < 6.6;
  };
  const a = new THREE.Vector3();
  const each = (root: THREE.Object3D, gone: (p: THREE.Vector3) => boolean): void => {
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      if (o instanceof THREE.Points) {
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) if (gone(a.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld))) pos.setY(i, -900);
        pos.needsUpdate = true;
        return;
      }
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
      const g = o.geometry as THREE.BufferGeometry;
      const sphere = g.boundingSphere;
      if (sphere && Math.hypot(sphere.center.x - 303, sphere.center.z - 73) > sphere.radius + 60) return;
      const pos = g.getAttribute('position');
      const index = g.index;
      const count = index ? index.count : pos.count;
      const keep: number[] = [];
      for (let i = 0; i + 2 < count; i += 3) {
        const ids = [0, 1, 2].map((k) => (index ? index.getX(i + k) : i + k));
        const inside = ids.filter((k) => gone(a.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld))).length;
        // The pavement itself stays; a pool of lamplight goes if any of it falls here.
        const flat = Math.max(...ids.map((k) => pos.getY(k))) < 0.17 && root === host.city;
        if (flat || inside < (/^(pool|shade)/.test(o.name) ? 1 : 3)) keep.push(...ids);
      }
      if (keep.length !== count) g.setIndex(keep);
    });
  };
  each(host.city, inWall);
  each(host.dressing, inStreet);
}

// ---------------------------------------------------------------------------

function build(mats: Map<string, THREE.Material>, made: Stretch, plan: MergePlan | undefined, standers: readonly [Stander[], Stander[]] | null): { root: THREE.Group; lite: THREE.Object3D[] } {
  const root = Kit.meshes(planned(made.full, plan), mats, true);
  performance.mark('load slice people');
  // Who is in: dressed from the same wardrobe as everybody else, lit by the shop.
  made.people.forEach((q, i) => {
    const at = new THREE.Matrix4().fromArray(q.at);
    const staff = q.apron !== 0;
    const o = indoors(i, q.shirt, staff);
    if (standers) {
      standers[q.day ? 1 : 0].push({ outfit: o, at, i, staff, sit: q.sit });
      return;
    }
    const p = new Person(o, GFX.keepers.sliceFill);
    const rig = new Rig();
    stand(rig, at, p.outfit, idle(i, staff, q.sit, 0));
    p.pose(rig);
    p.root.userData.idles = (t: number) => {
      stand(rig, at, p.outfit, idle(i, staff, q.sit, t));
      p.pose(rig);
    };
    // Step 51: made finer when somebody comes (`Slice.update`), by the other thread: sculpting all of them here and
    // now was three seconds of the loading screen for a street most rides never start in.
    p.root.userData.person = p;
    p.root.userData.day = q.day;
    // Where this one stands in the world, to be drawn by distance (`Slice.update`).
    p.root.userData.stands = new THREE.Vector3().setFromMatrixPosition(at);
    root.add(p.root);
  });
  for (const o of root.children) if (o instanceof THREE.Mesh) spend((o.geometry = dissolveWhole(o.geometry)));
  const lite = [...Kit.meshes(planned(made.lite, plan), mats, false).children];
  for (const o of lite) spend(((o as THREE.Mesh).geometry = dissolveWhole((o as THREE.Mesh).geometry)));
  return { root, lite };
}

// ---------------------------------------------------------------------------

/**
 * GFX-MAP, step 53: start the street's surfaces painting on other threads (`prepaint.ts`); `materials` then finds them
 * done. Wait for it before making a `Slice`. Never fails: what is not ready is painted on the spot.
 */
export function prepaintStreet(): Promise<void> {
  return prepaint(T.listPaint(() => void materials(true)), threadsFor(GFX.paint.workers));
}

/** GFX-MAP, step 80: the ground of the hand-built street is wet as the city's is. */
export function wetStreet(m: Map<string, THREE.Material>): void {
  wetStone(m.get('tarmac') as THREE.MeshStandardMaterial, true, true);
  wetStone(m.get('paving') as THREE.MeshStandardMaterial, false, false, true);
  // Step 238: the stones of the gutter and the kerb; the same granite on a doorstep stays dry.
  m.set('gutter', wetStone(m.get('granite')!.clone() as THREE.MeshStandardMaterial, true));
}

/** `list`: only to learn which surfaces are asked for (`T.listPaint`): nothing is drawn and nothing outside is touched. */
export function materials(list = false): Map<string, THREE.Material> {
  const m = new Map<string, THREE.Material>();
  const std = (name: string, p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, envMapIntensity: 0.45, ...p });
    m.set(name, mat);
    return mat;
  };
  const surf = (name: string, s: T.Surface, p: THREE.MeshStandardMaterialParameters = {}): void => void std(name, { ...s, roughness: 1, metalness: 0, ...p });
  surf('brickStock', T.brick([[172, 142, 100], [164, 134, 92], [178, 150, 108], [156, 124, 86], [168, 136, 98]], [154, 146, 130], 11, 0.24));
  surf('brickRed', T.brick(...GFX.redBrick.wall));
  surf('brickSoot', T.brick([[100, 86, 68], [92, 78, 63], [108, 91, 71], [86, 74, 61]], [92, 86, 78], 31, 0.3));
  // Step 715: brick under a coat of paint.
  surf('brickPaint', T.brick([[236, 233, 227], [230, 227, 220], [239, 236, 231], [226, 223, 216]], [214, 211, 204], 37, 0.3, 0.85));
  surf('terracotta', T.brick(...GFX.redBrick.terra));
  surf('rubbed', T.render([232, 226, 220], 41, 0.85));
  surf('portland', T.ashlar(...GFX.stone.portland));
  surf('stuccoWhite', T.render([232, 228, 216], 47, 0.62));
  surf('stuccoBlue', T.render([158, 186, 200], 53, 0.66));
  surf('stuccoCream', T.render([232, 214, 176], 59, 0.66));
  surf('concrete', T.ashlar(...GFX.stone.concrete));
  surf('glazedWhite', T.tiles([226, 226, 216], 61, 10, 20, 1.5, 1.5), { envMapIntensity: 0.8 });
  surf('glazed', T.tiles([240, 240, 236], 67, 8, 16, 1, 1), { envMapIntensity: 0.8 });
  surf('terracottaPot', T.render([230, 226, 222], 71, 0.85));
  const paint = T.paintwork(73);
  surf('paint', paint, { envMapIntensity: 0.6 });
  surf('timber', T.wood([214, 200, 186], 79));
  surf('bark', T.bark(81));
  surf('granite', T.granite([226, 224, 220], 83, 0.75));
  surf('marble', T.granite([232, 230, 226], 85, 0.2));
  const pave = T.paving(89);
  const tar = T.tarmac(97);
  surf('paving', pave);
  surf('tarmac', tar);
  wetStreet(m);
  const grass = T.lawn(GFX.lawn.seed);
  const metal = T.metal(101);
  if (list) return m;
  lookUniforms.uPave.value = pave.map;
  lookUniforms.uTar.value = tar.map;
  lookUniforms.uGrass.value = grass.map;
  lookUniforms.uDetail.value = 1;
  surf('iron', metal, { metalness: 0.25 });
  surf('lead', metal, { metalness: 0.5 });
  surf('brass', metal, { metalness: 0.9, roughness: 0.6, envMapIntensity: 1 });
  // Metal paint on somebody's skin and clothes (acts.ts): duller than metal.
  surf('bodyPaint', metal, { metalness: 0.42, roughness: 0.62, envMapIntensity: 0.9 });
  surf('chrome', metal, { metalness: 0.95, roughness: 0.3, envMapIntensity: 1.1 });
  std('plastic', { roughness: 0.5 });
  std('gloss', { roughness: 0.12, envMapIntensity: 0.8 });
  std('trim', { roughness: 0.62 });
  std('tyre', { roughness: 0.85 });
  std('card', { roughness: 0.9 });
  std('canvas', { roughness: 0.92 });
  // An awning right before the lens would be all there is to see (step 75).
  m.get('canvas')!.userData.lensClear = true;
  // Its stripes (step 510), and theirs at the edge that blows.
  std('striped', { roughness: 0.92 }).userData.lensClear = true;
  std('stripedEdge', { roughness: 0.92 }).userData.swings = true;
  m.get('stripedEdge')!.userData.lensClear = true;
  for (const n of ['striped', 'stripedEdge']) m.get(n)!.userData.striped = true;
  swings(m.get('stripedEdge')!, STRIPED.blown);
  // A sign on its hooks (step 114).
  std('swing', { roughness: 0.55 }).userData.swings = true;
  swings(m.get('swing')!, 2);
  // A fan in a wall (step 421); `turn`, with the unlit ones below, is what goes round in a shop.
  std('fan', { roughness: 0.6 }).userData.turns = true;
  swings(m.get('fan')!, 4);
  std('leaf', { roughness: 0.75 });
  // A basket of it on a bracket, and the edge of an awning (step 128).
  std('hungLeaf', { roughness: 0.75 }).userData.swings = true;
  swings(m.get('hungLeaf')!, 2);
  const valance = std('valance', { roughness: 0.92 });
  valance.userData.swings = valance.userData.lensClear = true;
  swings(valance, 3);
  // Step 556: the same, of the shops that take theirs in at night. (Always merged: `merge.ts` leaves them out by the hour.)
  for (const n of ['canvas', 'striped', 'stripedEdge', 'valance']) {
    const [was, own] = [m.get(n)!, m.get(n)!.clone()];
    own.onBeforeCompile = was.onBeforeCompile;
    own.customProgramCacheKey = was.customProgramCacheKey;
    own.userData.goesIn = true;
    m.set(`${n}In`, own);
  }
  // Flowers in a bed or a window box: they give to the wind in waves, as the awnings do (step 269).
  const blown = std('blown', { roughness: 0.75 });
  blown.userData.swings = blown.userData.lensClear = true;
  swings(blown, 3);
  // A tree's: the same, but it moves in the wind.
  const crown = std('crown', { roughness: 0.75 });
  crown.userData.own = true;
  swayable(crown);
  leafLight(crown);
  std('sack', { roughness: 0.28, envMapIntensity: 0.8 });
  std('porcelain', { roughness: 0.15 });
  std('mirror', { roughness: 0.03, metalness: 1, envMapIntensity: 1.2 });
  std('mosaic', { map: panel(256, 256, (g) => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) {
      g.fillStyle = (i + j) % 2 ? '#e9e4d6' : '#1c1d20';
      g.fillRect(i * 16, j * 16, 15, 15);
    }
  }, true), roughness: 0.3 });
  std('ticket', { roughness: 0.6 });
  m.set('carBlack', new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x08090b, roughness: 0.28, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.9 }));
  m.set('carPaint', new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, color: 0x9c1f24, roughness: 0.38, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.9 }));
  const glass = (name: string, color: number, opacity: number): void =>
    void m.set(name, new THREE.MeshPhysicalMaterial({ color, roughness: 0.03, metalness: 0, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2, specularIntensity: 1, ior: 2, vertexColors: true }));
  glass('glass', 0x161e22, 0.26);
  // Upstairs panes (FB-1210-2): mostly the sky and the street opposite by day; opacity follows the light (`update`).
  glass('paneGlass', WINDOWS.glass.color, WINDOWS.glass.day);
  shopPanes(m.get('paneGlass')!, 0.26);
  for (const n of ['glass', 'paneGlass']) shine(m.get(n)!);
  glass('carGlass', 0x0c1214, 0.5);
  glass('glassware', 0xe6f0f2, 0.3);
  glass('beer', 0xb5741c, 0.85);
  glass('lanternGlass', 0xfff0d0, 0.3);
  glass('headlamp', 0xf2f6f8, 0.75);
  // The same on a parked car; what is moving has its lamps lit (`vehicleLights`).
  glass('frontlamp', 0xf2f6f8, 0.75);
  std('taillamp', { roughness: 0.1, color: 0xc01820, envMapIntensity: 0.9 });
  std('amber', { roughness: 0.12, envMapIntensity: 0.9 });
  m.set('puddle', new THREE.MeshPhysicalMaterial({ color: 0x15181b, roughness: 0.04, transparent: true, opacity: 0.72, envMapIntensity: 1.4, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2 }));
  wornPaint(std('roadPaint', { roughness: 0.7, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -1 }));
  const basic = (name: string): void => void m.set(name, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  for (const n of ['shop', 'turn', 'room', 'roomLit', 'workLit', 'strip', 'drape', 'drapeLit', 'slats', 'slatsLit', 'net', 'bulb', 'lamp', 'lampDay', 'festoon', 'neonPink', 'emberRed', 'emberBlue']) basic(n);
  for (const n of ['slats', 'slatsLit']) m.get(n)!.userData.slats = true;
  m.get('turn')!.userData.turns = true;
  swings(m.get('turn')!, 4);
  // Step 109: over the paving: what is drawn there, times this and once more.
  m.set('spill', shopLight(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: THREE.DoubleSide, visible: false })));
  // Step 411: the same for shops whose shutter will keep it in, and the shutters.
  m.set('spillDay', shopLight((m.get('spill') as THREE.MeshBasicMaterial).clone()));
  // Step 414: and for the great screens, whose colour changes. The sets in shops show the same (step 415).
  m.set('sig:screen', screenStuff());
  m.set('screenSpill', shopLight((m.get('spill') as THREE.MeshBasicMaterial).clone()));
  const shut = shutterStuff();
  m.set('shutter', shut.material);
  m.set('lightsOut', shut.lightsOut);
  shut.material.userData.down = shut.set;
  signs(m);
  shut.turned(m.get('shutCard')!);
  // What a street brings later is made of these (step 638).
  m.forEach(once);
  return m;
}

export function panel(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, repeat = false): THREE.CanvasTexture {
  const t = T.panel(w, h, draw);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** The stripes of a barber's pole, w by h: they meet round the back and end to end (step 114), since it turns. */
export const polePicture = (w: number, h: number) => (x: number, y: number): string => {
  const at = (((x / w + (2 * y) / h) % 1) + 1) % 1;
  return at < 0.22 ? '#1f3f94' : at >= 0.5 && at < 0.72 ? '#c0202a' : '#f4f4f0';
};

/** Every printed or painted face. System typefaces only; every name is made up. */
function signs(m: Map<string, THREE.Material>): void {
  type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
  const add = (name: string, w: number, h: number, draw: Draw, o: { glows?: number; rough?: number; cut?: boolean; basic?: boolean } = {}): void => {
    const map = panel(w, h, draw);
    if (o.basic) {
      m.set(name, new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true }));
      return;
    }
    const mat = new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.4, side: THREE.DoubleSide, envMapIntensity: 0.5, vertexColors: true, transparent: o.cut === true, alphaTest: o.cut ? 0.02 : 0 });
    if (o.glows) {
      mat.emissive = new THREE.Color(0xffffff);
      mat.emissiveMap = map;
      mat.userData.glows = o.glows;
    }
    m.set(name, mat);
  };
  const fill = (g: CanvasRenderingContext2D, w: number, h: number, c: string): void => {
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
  };
  const fit = (g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, font: string, weight = ''): void => {
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let s = size;
    do g.font = `${weight} ${s}px ${font}`;
    while (g.measureText(text).width > max && (s -= 2) > 6);
    g.fillText(text, x, y);
  };
  /** Gilt letters, shaded and outlined as a signwriter does them. */
  const gilt = (g: CanvasRenderingContext2D, text: string, x: number, y: number, max: number, size: number, font: string, weight = 'bold', shade = '#5a1a1a'): void => {
    for (let i = 9; i > 0; i--) {
      g.fillStyle = shade;
      fit(g, text, x + i, y + i, max, size, font, weight);
    }
    g.fillStyle = '#1a1208';
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]] as const) fit(g, text, x + dx, y + dy, max, size, font, weight);
    const gr = g.createLinearGradient(0, y - size / 2, 0, y + size / 2);
    for (const [t, c] of [[0, '#fff2c0'], [0.35, '#e2b858'], [0.55, '#a8782a'], [0.75, '#e9c66e'], [1, '#8a5f1e']] as const) gr.addColorStop(t, c);
    g.fillStyle = gr;
    fit(g, text, x, y, max, size, font, weight);
  };
  const DIDOT = "Didot, 'Bodoni 72', Georgia, serif";
  const GILL = "'Gill Sans', 'Gill Sans MT', sans-serif";
  const FUT = "Futura, 'Century Gothic', sans-serif";
  const SCRIPT = "'Snell Roundhand', 'Brush Script MT', cursive";
  const FAT = "'Cooper Black', 'Arial Rounded MT Bold', sans-serif";
  const IMPACT = "Impact, 'Arial Black', sans-serif";
  const CHALK = "Chalkduster, 'Bradley Hand', cursive";
  const rule = (g: CanvasRenderingContext2D, w: number, h: number, c: string, t = 6, pad = 14): void => {
    g.strokeStyle = c;
    g.lineWidth = t;
    g.strokeRect(pad, pad, w - pad * 2, h - pad * 2);
  };

  add('sgSwan', 2048, 120, (g, w, h) => { fill(g, w, h, '#10241c'); gilt(g, 'THE SULKY SWAN', w / 2, h / 2 + 2, w * 0.5, 92, DIDOT); for (const [x, t] of [[w * 0.12, 'ALES & GRIEVANCES'], [w * 0.88, 'EST. LATER THAN CLAIMED']] as const) gilt(g, t, x, h / 2, w * 0.2, 40, GILL, '', '#0a1812'); }, { rough: 0.3 });
  add('sgCandy', 1280, 128, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    for (const [t, c] of [[0, '#ff1f7a'], [0.33, '#ff9a1f'], [0.66, '#ffd91f'], [1, '#1fc9ff']] as const) gr.addColorStop(t, c);
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a0a5a';
    fit(g, 'AMERICAN-STYLE CANDY & LUGGAGE', w / 2 + 5, h / 2 + 7, w * 0.94, 78, IMPACT);
    g.fillStyle = '#ffffff';
    fit(g, 'AMERICAN-STYLE CANDY & LUGGAGE', w / 2, h / 2 + 2, w * 0.94, 78, IMPACT);
  }, { glows: 1.2 });
  add('sgCandyBlade', 300, 950, (g, w, h) => { fill(g, w, h, '#ff1f7a'); g.fillStyle = '#ffe14a'; 'CANDY'.split('').forEach((c, i) => fit(g, c, w / 2, 110 + i * 175, w, 190, IMPACT)); rule(g, w, h, '#ffffff', 14, 14); }, { glows: 1.4 });
  add('sgFlour', 1280, 130, (g, w, h) => { fill(g, w, h, '#2f4a5c'); g.fillStyle = '#f4efe2'; fit(g, 'Flour Power', w / 2, h / 2 + 4, w * 0.6, 100, SCRIPT, 'bold'); g.fillStyle = '#d9c9a0'; fit(g, 'BAKERS', w * 0.12, h / 2, 200, 40, GILL); fit(g, 'OF INTEREST', w * 0.88, h / 2, 220, 40, GILL); });
  add('sgFlourHang', 512, 512, (g, w, h) => { fill(g, w, h, '#f4efe2'); g.fillStyle = '#2f4a5c'; g.beginPath(); g.arc(256, 256, 226, 0, 7); g.lineWidth = 14; g.strokeStyle = '#2f4a5c'; g.stroke(); fit(g, 'Flour', 256, 210, 380, 150, SCRIPT, 'bold'); fit(g, 'Power', 256, 330, 380, 150, SCRIPT, 'bold'); });
  add('sgLantern', 2048, 120, (g, w, h) => { fill(g, w, h, '#182649'); gilt(g, 'LANTERN THEATRE', w / 2, h / 2 + 2, w * 0.6, 96, DIDOT); });
  add('sgMarquee', 2048, 84, (g, w, h) => { fill(g, w, h, '#f7efd6'); g.fillStyle = '#17120c'; fit(g, 'ALADDIN   ·   AND THE WONDERFUL LOST PROPERTY   ·   ALADDIN', w / 2, h / 2 + 4, w * 0.97, 70, IMPACT); }, { glows: 1.3 });
  add('sgLanternBlade', 280, 1000, (g, w, h) => { fill(g, w, h, '#182649'); g.fillStyle = '#ffe2a0'; 'LANTERN'.split('').forEach((c, i) => fit(g, c, w / 2, 80 + i * 140, w, 136, DIDOT, 'bold')); }, { glows: 1.2 });
  add('sgFork', 2048, 120, (g, w, h) => { fill(g, w, h, '#1d2b3f'); gilt(g, 'The Gilded Fork', w / 2, h / 2 + 2, w * 0.5, 104, DIDOT, 'italic', '#0c1420'); for (const x of [w * 0.15, w * 0.85]) gilt(g, 'DINING ROOMS', x, h / 2, 400, 44, GILL, '', '#0c1420'); });
  add('sgBar', 2048, 110, (g, w, h) => { fill(g, w, h, '#15151a'); g.fillStyle = '#8a8a94'; fit(g, 'OPEN TILL WE ARE ASKED TO STOP', w / 2, h / 2, w * 0.7, 46, FUT); });
  add('neonBar', 1024, 268, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, h);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold 190px ${SCRIPT}`;
    for (const [blur, c, lw] of [[44, '#ff2f9a', 12], [22, '#ff5fb4', 9], [6, '#ffd0ea', 5]] as const) {
      g.shadowBlur = blur;
      g.shadowColor = '#ff2f9a';
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.strokeText('Bar None', w / 2, h / 2);
    }
  }, { basic: true });
  add('sgBarber', 1024, 120, (g, w, h) => { fill(g, w, h, '#e9e6dc'); g.fillStyle = '#7a1c1c'; fit(g, 'SHORT BACK & SIDE-EYE', w / 2, h / 2 + 2, w * 0.92, 76, DIDOT, 'bold'); });
  add('barberPole', 128, 256, (g, w, h) => {
    const at = polePicture(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { g.fillStyle = at(x + 0.5, y + 0.5); g.fillRect(x, y, 1, 1); }
  }, { glows: 0.8 });
  // Step 399: the bills and pictures inside, as light as the rooms are.
  m.set('prints', new THREE.MeshBasicMaterial({ map: panel(SHEET.w, SHEET.h, (g) => paintPrints(g)), vertexColors: true, side: THREE.DoubleSide }));
  // Step 486: the same sheet, pasted up out of doors.
  // Step 493: cut flowers, in a shop and out of doors.
  const flowers = { map: panel(BUNCH.w, BUNCH.h, (g) => paintBunches(g)), vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true };
  m.set('bunches', new THREE.MeshBasicMaterial(flowers));
  m.set('bunchesOut', new THREE.MeshStandardMaterial({ ...flowers, color: new THREE.Color().setScalar(GFX.bunches.out), roughness: 0.8 }));
  m.set('posted', new THREE.MeshStandardMaterial({ map: (m.get('prints') as THREE.MeshBasicMaterial).map, vertexColors: true, roughness: 0.9 }));
  // Step 540: paper on a wall throws no shadow on it.
  m.get('posted')!.userData.flat = true;
  add('playbills', ART.size, ART.size, (g) => playbills(g), { glows: 0.9, rough: 0.85 });
  const pole = (m.get('barberPole') as THREE.MeshStandardMaterial).map!;
  pole.wrapS = pole.wrapT = THREE.RepeatWrapping;
  add('sgPearl', 1280, 124, (g, w, h) => { fill(g, w, h, '#f4c9d6'); g.fillStyle = '#ffffff'; fit(g, 'pearl clutchers', w / 2 + 3, h / 2 + 6, w * 0.8, 108, FAT); g.fillStyle = '#c93a78'; fit(g, 'pearl clutchers', w / 2, h / 2, w * 0.8, 108, FAT); }, { glows: 0.9 });
  add('sgPearlHang', 512, 512, (g, w, h) => { fill(g, w, h, '#f29ab8'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(160, 130); g.lineTo(352, 130); g.lineTo(316, 420); g.lineTo(196, 420); g.fill(); g.fillStyle = '#c98a5a'; g.fillRect(182, 210, 148, 120); g.fillStyle = '#2a1810'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(206 + (i % 5) * 25, 350 + Math.floor(i / 5) * 25, 12, 0, 7); g.fill(); } g.strokeStyle = '#ff2f7a'; g.lineWidth = 20; g.beginPath(); g.moveTo(290, 130); g.lineTo(330, 40); g.stroke(); }, { glows: 1 });
  add('sgDeli', 1280, 128, (g, w, h) => { fill(g, w, h, '#1f3d2f'); gilt(g, 'BRINDLE & SONS', w / 2, h / 2 - 2, w * 0.62, 84, DIDOT, 'bold', '#0c1c14'); gilt(g, 'PROVISIONS', w * 0.1, h / 2, 200, 34, GILL, '', '#0c1c14'); gilt(g, 'DAUGHTER RUNS IT', w * 0.9, h / 2, 220, 34, GILL, '', '#0c1c14'); });
  add('sgDeliHang', 512, 384, (g, w, h) => { fill(g, w, h, '#1f3d2f'); rule(g, w, h, '#c9a24a', 8, 18); gilt(g, 'HAM', w / 2, 140, 400, 150, DIDOT); gilt(g, '(OTHER THINGS TOO)', w / 2, 270, 420, 48, GILL, ''); });
  add('sgGroove', 1280, 124, (g, w, h) => { fill(g, w, h, '#17304a'); g.fillStyle = '#f2b43a'; fit(g, 'GROOVE & REMORSE', w / 2, h / 2 + 3, w * 0.86, 96, FUT, 'bold'); });
  add('sgGrooveHang', 512, 512, (g, w, h) => { fill(g, w, h, '#17304a'); g.fillStyle = '#0c0c0e'; g.beginPath(); g.arc(256, 256, 240, 0, 7); g.fill(); g.strokeStyle = '#2a2a2e'; g.lineWidth = 2; for (let q = 100; q < 236; q += 7) { g.beginPath(); g.arc(256, 256, q, 0, 7); g.stroke(); } g.fillStyle = '#f2b43a'; g.beginPath(); g.arc(256, 256, 88, 0, 7); g.fill(); g.fillStyle = '#17304a'; fit(g, 'GROOVE &', 256, 226, 150, 34, FUT, 'bold'); fit(g, 'REMORSE', 256, 288, 150, 34, FUT, 'bold'); g.beginPath(); g.arc(256, 256, 9, 0, 7); g.fill(); });
  add('sgSwanHang', 512, 700, (g, w, h) => {
    fill(g, w, h, '#1c3a5a');
    g.fillStyle = '#2f6a5a';
    g.fillRect(0, 430, w, 270);
    g.fillStyle = '#f6f4ee';
    g.beginPath();
    g.ellipse(250, 440, 165, 92, 0, 0, 7);
    g.fill();
    g.lineWidth = 52;
    g.strokeStyle = '#f6f4ee';
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(370, 410);
    g.bezierCurveTo(450, 300, 300, 250, 368, 180);
    g.stroke();
    g.fillStyle = '#f6f4ee';
    g.beginPath();
    g.arc(366, 178, 40, 0, 7);
    g.fill();
    g.fillStyle = '#e0742a';
    g.beginPath();
    g.moveTo(392, 180);
    g.lineTo(446, 214);
    g.lineTo(386, 204);
    g.fill();
    g.fillStyle = '#111';
    g.fillRect(356, 160, 34, 7);
    g.beginPath();
    g.arc(376, 174, 6, 0, 7);
    g.fill();
    fill(g, w, 0, '#000');
    g.fillStyle = '#10241c';
    g.fillRect(0, 570, w, 130);
    gilt(g, 'THE SULKY SWAN', w / 2, 634, 460, 70, DIDOT);
    rule(g, w, h, '#c9a24a', 10, 8);
  });
  add('flagUnion', 512, 320, (g, w, h) => {
    fill(g, w, h, '#1b2f6b');
    const diag = (c: string, t: number): void => { g.strokeStyle = c; g.lineWidth = t; for (const [a, b] of [[0, h], [h, 0]] as const) { g.beginPath(); g.moveTo(0, a); g.lineTo(w, b); g.stroke(); } };
    diag('#f2f0ea', 62);
    diag('#c0202c', 22);
    g.fillStyle = '#f2f0ea';
    g.fillRect(w / 2 - 52, 0, 104, h);
    g.fillRect(0, h / 2 - 52, w, 104);
    g.fillStyle = '#c0202c';
    g.fillRect(w / 2 - 31, 0, 62, h);
    g.fillRect(0, h / 2 - 31, w, 62);
  }, { rough: 0.9 });
  add('flagRainbow', 512, 320, (g, w, h) => { ['#e0202c', '#f28a1f', '#f7dd2f', '#2f9a4a', '#2f5fc0', '#7a2f9a'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (i * h) / 6, w, h / 6 + 1); }); }, { rough: 0.9 });
  add('flagFork', 512, 320, (g, w, h) => { fill(g, w, h, '#7a1c22'); gilt(g, 'F', w / 2, h / 2, 300, 240, DIDOT, 'italic'); }, { rough: 0.9 });
  // Step 396: a sheet of them each (doorCard.ts).
  const quarter = (g: CanvasRenderingContext2D, i: number, w: number, h: number, draw: () => void): void => { g.save(); g.translate((i % 2) * w, Math.floor(i / 2) * h); draw(); g.restore(); };
  const TINTS = [['#1f5fc0', '#e9e2d0', '#c0202c', '#2f8a4a'], ['#2f8a4a', '#c0202c', '#1f5fc0', '#e9e2d0'], ['#e9e2d0', '#17181a', '#e0b12a', '#c0202c'], ['#1f5fc0', '#c0202c', '#2f8a4a', '#17181a']] as const;
  add('stickers', 512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    STICKERS.forEach((set, i) => quarter(g, i, 256, 256, () => set.forEach((t, q) => {
      const [x, y, c] = [[8, 130, 10, 132][q]!, [10, 14, 130, 132][q]!, TINTS[i]![q]!];
      g.fillStyle = c;
      g.fillRect(x, y, 110, 100);
      g.fillStyle = c === '#e9e2d0' || c === '#e0b12a' ? '#111' : '#fff';
      fit(g, t, x + 55, y + 52, 100, 30, GILL, 'bold');
    })));
  }, { cut: true });
  for (const [name, cards] of [['open', CARDS], ['shutCard', SHUT_CARDS]] as const) add(name, 512, 600, (g) => cards.forEach(([word, under, ground, ink], i) => quarter(g, i, 256, 150, () => {
    g.fillStyle = ground;
    g.fillRect(0, 0, 256, 150);
    g.strokeStyle = ink;
    g.lineWidth = 8;
    g.strokeRect(12, 12, 232, 126);
    g.fillStyle = ink;
    fit(g, word, 128, 62, 214, 70, i % 3 === 1 ? GILL : DIDOT, 'bold');
    fit(g, under, 128, 116, 214, 22, GILL);
  })));
  add('poSale', 512, 680, (g, w, h) => { fill(g, w, h, '#e0202c'); g.fillStyle = '#ffe14a'; fit(g, 'CLOSING', w / 2, 130, 470, 130, IMPACT); fit(g, 'DOWN', w / 2, 270, 470, 170, IMPACT); g.fillStyle = '#fff'; fit(g, 'SINCE 2019', w / 2, 430, 470, 100, IMPACT); fit(g, 'EVERYTHING MUST STAY', w / 2, 580, 470, 60, IMPACT); });
  add('poSale2', 512, 680, (g, w, h) => { fill(g, w, h, '#fff4f8'); g.fillStyle = '#c93a78'; fit(g, 'NEW!', w / 2, 120, 470, 150, FAT); fit(g, 'warm', w / 2, 300, 470, 110, FAT); fit(g, 'ice', w / 2, 420, 470, 110, FAT); fit(g, '£8.50', w / 2, 580, 470, 120, FAT); });
  for (const [i, [t, s, c]] of ([['ALADDIN', 'AND THE WONDERFUL LOST PROPERTY', '#12243f'], ['NED WELLER', 'WASHES THIS', '#3a0f2a']] as const).entries())
    add(`poPlay${i}`, 512, 1240, (g, w, h) => {
      fill(g, w, h, c);
      const gr = g.createRadialGradient(w / 2, 560, 40, w / 2, 560, 420);
      gr.addColorStop(0, 'rgba(255,214,140,0.95)');
      gr.addColorStop(1, 'rgba(255,214,140,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#0a0a0c';
      for (let q = 0; q < 9; q++) { g.beginPath(); g.arc(60 + q * 50, 720 - q * 14, 22, 0, 7); g.fill(); g.fillRect(40 + q * 50, 735 - q * 14, 40, 150); }
      gilt(g, t, w / 2, 170, 460, 110, DIDOT);
      g.fillStyle = '#f4e6c0';
      fit(g, s, w / 2, 280, 440, 60, GILL);
      fit(g, '★★ "It moved, eventually."', w / 2, 1000, 450, 40, DIDOT, 'italic');
      fit(g, 'BOOK AT THE BACK', w / 2, 1120, 400, 44, GILL, 'bold');
    }, { glows: 0.6 });
  for (const [i, [t, c, d]] of ([['THE KERBS', '#f2b43a', '#17304a'], ['MILD PERIL', '#e94f6a', '#1a0a14'], ['DAMP & SONS', '#7ad0c0', '#0f2a2a']] as const).entries())
    add(`poGig${i}`, 256, 436, (g, w, h) => { fill(g, w, h, c); g.fillStyle = d; g.beginPath(); g.arc(128, 170, 92, 0, 7); g.fill(); g.fillStyle = c; g.fillRect(40, 160, 176, 22); g.fillStyle = d; fit(g, t, 128, 320, 230, 46, IMPACT); fit(g, 'LIVE, ALLEGEDLY', 128, 380, 220, 26, GILL); });
  const menu = (head: string, lines: readonly string[]): Draw => (g, w, h) => { fill(g, w, h, '#f6f0de'); g.fillStyle = '#2a1a10'; fit(g, head, w / 2, 46, w * 0.9, 40, DIDOT, 'bold'); lines.forEach((t, i) => fit(g, t, w / 2, 100 + i * 34, w * 0.86, 20, GILL)); rule(g, w, h, '#8a6a34', 3, 8); };
  add('poMenu', 300, 460, menu('Bill of Fare', ['Soup, described, 14', 'Bread (for the table), 9', 'Bread (for you), 9', 'Fish, with explanation, 31', 'Small plate, 22', 'Smaller plate, 24', 'Plate, 12', 'A word with the chef, 40', 'Service is extra', 'So are you']));
  add('poBar', 300, 460, menu('Tonight', ['9pm: nothing', '10pm: Bar', '11pm: Still Bar', '12am: A Speech', '1am: Regret (ft. DJ Regret)', 'Free entry', 'Exit £5']));
  const chalk = (lines: readonly (readonly [string, number, string])[]): Draw => (g, w, h) => { fill(g, w, h, '#1b1e1f'); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.02})`; g.fillRect(Math.random() * w, Math.random() * h, 30, 2); } for (const [t, y, c] of lines) { g.fillStyle = c; fit(g, t, w / 2, y, w * 0.9, 64, CHALK); } };
  add('abFlour', 400, 580, chalk([['BUNS', 110, '#ffe9b0'], ['as seen', 230, '#fff'], ['through', 310, '#fff'], ['the window', 390, '#fff'], ['£4', 500, '#ff9ac2']]), { rough: 0.9 });
  add('abPearl', 400, 580, chalk([['CHEWY', 110, '#ff9ac2'], ['drinks for', 230, '#fff'], ['people who', 310, '#fff'], ['are also', 390, '#fff'], ['tired', 490, '#9ad0ff']]), { rough: 0.9 });
  add('abSwan', 400, 580, chalk([['QUIZ NIGHT', 110, '#ffe9b0'], ['Question 1:', 240, '#fff'], ['what are you', 320, '#fff'], ['looking at', 400, '#fff'], ['Tues', 500, '#9ad0ff']]), { rough: 0.9 });
  add('plParking', 340, 480, (g, w, h) => { fill(g, w, h, '#f6f6f2'); g.fillStyle = '#1f4fa8'; g.fillRect(30, 24, 130, 130); g.fillStyle = '#fff'; fit(g, 'P', 95, 92, 120, 124, GILL, 'bold'); g.fillStyle = '#17181a'; for (const [i, t] of ['Residents only', 'Mon - Sun', '00.00 - 24.00', 'Not those', 'residents'].entries()) fit(g, t, w / 2, 210 + i * 52, 290, 40, GILL, i === 0 ? 'bold' : ''); });
  add('plLoading', 340, 480, (g, w, h) => { fill(g, w, h, '#f6f6f2'); g.fillStyle = '#e0b12a'; g.fillRect(0, 0, w, 110); g.fillStyle = '#17181a'; fit(g, 'NO WAITING', w / 2, 58, 300, 50, GILL, 'bold'); for (const [i, t] of ['at any time', 'Loading 3 min', 'at 4am', 'if brisk'].entries()) fit(g, t, w / 2, 180 + i * 64, 290, 46, GILL); });
  add('roadText', 1024, 240, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(226,222,210,0.9)';
    g.font = `bold 190px ${GILL}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('LOADING', w / 2, h / 2, w * 0.98);
  }, { cut: true, rough: 0.8 });
  const plate = (text: string, c: string): Draw => (g, w, h) => { fill(g, w, h, c); g.fillStyle = '#111'; fit(g, text, w / 2, h / 2 + 3, w * 0.9, h * 0.82, "'Arial Narrow', Arial", 'bold'); };
  for (const [id, t] of [['plateA', 'LD19 OOH'], ['plateB', 'LD72 NOP']] as const) {
    add(`${id}F`, 520, 112, plate(t, '#f2f2ee'));
    add(`${id}R`, 520, 112, plate(t, '#f0c22e'));
  }
  m.set('hire', new THREE.MeshStandardMaterial({ color: 0xffb03a, emissive: 0xff8a1a, emissiveIntensity: 0.7, roughness: 0.4, vertexColors: true }));
  add('hireText', 300, 66, (g, w, h) => { fill(g, w, h, '#ffb03a'); g.fillStyle = '#17120c'; fit(g, 'TAXI', w / 2, h / 2 + 2, w * 0.8, 58, GILL, 'bold'); }, { glows: 0.9 });
  // Worn and wet as the lines beside it (step 251), not in its own picture.
  wornPaint(m.get('roadText') as THREE.MeshStandardMaterial);
  (m.get('roadText') as THREE.Material).polygonOffset = true;
  (m.get('roadText') as THREE.Material).polygonOffsetFactor = -2;
}
