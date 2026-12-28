import * as THREE from 'three';
import { LANDMARKS, LOOK, PHONE_PICTURE, RENDER } from '../config';
import { PICTURE, TOUCH } from '../core/device';
import { Sharpness } from './sharpness';
import { BLIT, renderSettings } from './look';
import { rations } from './rations';

/**
 * Owns the Three.js renderer, scene, lights, fog and camera. View only: no gameplay rules here.
 * By default the scene is drawn straight to the canvas, multisampled. Other resolution modes and film grain go through
 * an offscreen target and a bilinear upscale.
 */
export class Renderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  /** Draws the frame instead, if it says so. */
  post: (() => boolean) | null = null;
  /** The main view's own draw calls and triangles this frame: the game scene from the game camera, once. What the budget is about. */
  drawCalls = 0;
  triangles = 0;
  /** Everything this frame drew: the main view plus shadow maps, depth / normal passes, post and the blit (PERF-A, counters). */
  frameCalls = 0;
  frameTriangles = 0;
  /** Called just before the shadow map is drawn (true) and just after (false): what throws a shadow may wear a plainer shape for it. */
  onShadows: ((on: boolean) => void) | null = null;
  /** Of the frame, what went on shadow maps (re-drawn by every render of a scene that casts shadows). */
  shadowCalls = 0;
  shadowTriangles = 0;
  /** Size the scene was drawn at. */
  renderWidth = 0;
  renderHeight = 0;

  private readonly target: THREE.WebGLRenderTarget;
  private readonly blitScene = new THREE.Scene();
  private readonly blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly blitMaterial: THREE.ShaderMaterial;
  private readonly fog = new THREE.Fog(0xffffff, 1, 400);
  readonly ambient = new THREE.HemisphereLight();
  readonly sun = new THREE.DirectionalLight();
  private aspect = 1;
  private offscreen = false;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    // (MOBILE: a page left half loaded, still holding the card, keeps the next one from ever getting it in Safari.)
    // (What is in the haze is put away: `larder.ts`.)
    if (PICTURE === 'less') renderSettings.fogScale = PHONE_PICTURE.haze;
    if (TOUCH) window.addEventListener('pagehide', () => this.renderer.forceContextLoss());
    // One info reset per frame, so the blit does not hide the scene's numbers.
    this.renderer.info.autoReset = false;
    this.countPasses();

    this.camera = new THREE.PerspectiveCamera(RENDER.fovDeg, 1, RENDER.near, LANDMARKS.farPlane);
    this.scene.fog = this.fog;
    this.scene.add(this.ambient);
    this.sun.position.set(RENDER.sunPosition.x, RENDER.sunPosition.y, RENDER.sunPosition.z);
    this.scene.add(this.sun);

    // Apron below the baked ground so the world's edge reads as dark land, not sky.
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(RENDER.apronSize, RENDER.apronSize), new THREE.MeshBasicMaterial({ color: RENDER.apronColor }));
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.5;
    apron.name = 'apron';
    this.scene.add(apron);

    this.target = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true, type: THREE.HalfFloatType, samples: LOOK.samples });
    this.blitMaterial = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: this.target.texture }, uGrain: { value: 0 }, uTime: { value: 0 } },
      vertexShader: BLIT.vertexShader,
      fragmentShader: BLIT.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blitMaterial);
    quad.frustumCulled = false;
    this.blitScene.add(quad);

    window.addEventListener('resize', () => this.resize());
    this.resize();
  }

  /**
   * Keep the main view's numbers apart from the other passes. A post path (src/slice) draws the scene more than once a frame
   * (shadow map, a normal pass for contact shading, the view itself), and `info.render` adds them all up. Three calls the scene's
   * onBeforeRender before the shadow map, so the shadow map's own share is counted on the side and taken off.
   */
  private countPasses(): void {
    const info = this.renderer.info.render;
    const shadowMap = this.renderer.shadowMap;
    const drawShadows = shadowMap.render.bind(shadowMap);
    shadowMap.render = (lights, scene, camera) => {
      const calls = info.calls;
      const tris = info.triangles;
      this.onShadows?.(true);
      drawShadows(lights, scene, camera);
      this.onShadows?.(false);
      this.shadowCalls += info.calls - calls;
      this.shadowTriangles += info.triangles - tris;
    };
    let start: [number, number, number, number] | null = null;
    this.scene.onBeforeRender = (_r, scene, camera) => {
      start = camera === this.camera && (scene as THREE.Scene).overrideMaterial === null ? [info.calls, info.triangles, this.shadowCalls, this.shadowTriangles] : null;
    };
    this.scene.onAfterRender = () => {
      if (!start) return;
      this.drawCalls += info.calls - start[0] - (this.shadowCalls - start[2]);
      this.triangles += info.triangles - start[1] - (this.shadowTriangles - start[3]);
      start = null;
    };
  }

  /** MOBILE: a phone that went down once starts a step lower and stays there. */
  private readonly sharpness = new Sharpness(PICTURE === 'less' ? 1 : 0);
  /** A phone that cannot keep up gets fewer pixels, until it can. */
  keepUp(frameDt: number): void {
    if (this.sharpness.frame(frameDt)) this.resize();
  }

  resize(): void {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, TOUCH ? PHONE_PICTURE.ratios[this.sharpness.step]! : RENDER.maxPixelRatio));
    this.renderer.setSize(w, h, false);
    this.aspect = w / Math.max(h, 1);
    this.camera.aspect = this.aspect;
    this.camera.updateProjectionMatrix();
  }

  /** Push the live look settings into the target size and fog. */
  private applySettings(): void {
    const s = renderSettings;
    const lines = LOOK.heights[s.resolution] ?? 0;
    this.offscreen = lines > 0 || s.grain;
    this.renderHeight = lines > 0 ? lines : this.canvas.height;
    this.renderWidth = Math.max(1, Math.round(this.renderHeight * this.aspect));
    if (this.offscreen && (this.target.width !== this.renderWidth || this.target.height !== this.renderHeight)) this.target.setSize(this.renderWidth, this.renderHeight);
    this.blitMaterial.uniforms.uGrain!.value = s.grain ? LOOK.grain : 0;
    this.blitMaterial.uniforms.uTime!.value = performance.now() / 1000;
    this.fog.near = s.fogFar * LOOK.fogNearFraction;
    this.fog.far = s.fogFar;
  }

  setAtmosphere(a: { fog: THREE.Color; fogFar: number; ambient: THREE.Color; ambientIntensity: number; sun: THREE.Color; sunIntensity: number }): void {
    renderSettings.fogFar = a.fogFar * renderSettings.fogScale;
    this.fog.color.copy(a.fog);
    this.renderer.setClearColor(a.fog);
    this.ambient.color.copy(a.ambient);
    const g = RENDER.groundBounce;
    this.ambient.groundColor.setRGB(a.ambient.r * g.r, a.ambient.g * g.g, a.ambient.b * g.b);
    this.ambient.intensity = a.ambientIntensity;
    this.sun.color.copy(a.sun);
    this.sun.intensity = a.sunIntensity;
  }

  /** Pixels per metre at one metre from the camera (point sprites size themselves with it). */
  get pixelsPerMetre(): number {
    return this.renderHeight / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
  }

  /** Hide merged chunks that are wholly lost in the haze, with a band of hysteresis so nothing strobes at the edge. */
  cullChunks(group: THREE.Object3D): void {
    const reach = renderSettings.fogFar;
    const cam = this.camera.position;
    for (const o of group.children) {
      if (!(o instanceof THREE.Mesh) && !(o instanceof THREE.Points)) continue;
      const sphere = (o.userData.reach as THREE.Sphere | undefined) ?? (o instanceof THREE.InstancedMesh ? o.boundingSphere : (o.geometry as THREE.BufferGeometry).boundingSphere);
      const always = o.name.startsWith('lmk_');
      const near = sphere ? sphere.center.distanceTo(cam) - sphere.radius : 0;
      const shown = o.userData.shown !== false;
      const inReach = always || near < reach + (shown ? LOOK.cullHide : LOOK.cullShow);
      o.userData.shown = inReach;
      o.visible = o.userData.off !== true && inReach;
    }
  }

  render(): void {
    this.applySettings();
    const r = this.renderer;
    r.info.reset();
    this.drawCalls = this.triangles = this.shadowCalls = this.shadowTriangles = 0;
    // A study that draws its own frame (src/slice).
    rations?.hold(this.scene, this.camera);
    if (this.post?.() !== true) {
      r.setRenderTarget(this.offscreen ? this.target : null);
      r.render(this.scene, this.camera);
      if (this.offscreen) {
        r.setRenderTarget(null);
        r.render(this.blitScene, this.blitCamera);
      }
    }
    rations?.release();
    this.frameCalls = r.info.render.calls;
    this.frameTriangles = r.info.render.triangles;
  }
}
