import * as THREE from 'three';

/** Which size of the picture is worked on in a frame, and how much of the new one is laid over it: `steps` rounds of all `levels`. */
export class FadePlan {
  private at = -1;
  constructor(private readonly levels: number, private readonly steps: number) {}

  start(): void {
    this.at = 0;
  }
  step(): { level: number; share: number } | null {
    if (this.at < 0) return null;
    const round = Math.floor(this.at / this.levels);
    const out = { level: this.at % this.levels, share: 1 / (this.steps - round) };
    if (++this.at >= this.levels * this.steps) this.at = -1;
    return out;
  }
}

/** The way each texel of a cube's face looks, as the graphics card counts them (s, t from -1 to 1). */
const WAYS = ['vec3(1., -p.y, -p.x)', 'vec3(-1., -p.y, p.x)', 'vec3(p.x, 1., p.y)', 'vec3(p.x, -1., -p.y)', 'vec3(p.x, -p.y, 1.)', 'vec3(-p.x, -p.y, -1.)'];

/**
 * GFX-MAP, step 637. What glass, chrome and wet stone reflect, and what light the street throws on everything, is a picture taken
 * again every 40 m. It was swapped for the new one in a single frame: everything changed a little at once. The new one is now laid
 * over what is shown a little at a time; the texture the materials hold is always the same.
 */
export class EnvFade {
  private shown: THREE.WebGLCubeRenderTarget | null = null;
  private next: THREE.WebGLCubeRenderTarget | null = null;
  private plan: FadePlan | null = null;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly ways: THREE.ShaderMaterial[];

  constructor(private readonly renderer: THREE.WebGLRenderer, private readonly made: THREE.PMREMGenerator, private readonly steps: number) {
    const uniforms = { tNext: { value: null as THREE.CubeTexture | null }, uLevel: { value: 0 }, uShare: { value: 0 } };
    this.ways = WAYS.map((way) => new THREE.ShaderMaterial({
      uniforms,
      vertexShader: 'varying vec2 p;\nvoid main() { p = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `uniform samplerCube tNext;\nuniform float uLevel;\nuniform float uShare;\nvarying vec2 p;\nvoid main() { gl_FragColor = vec4(textureLod(tNext, ${way}, uLevel).rgb, uShare); }`,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    }));
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.ways[0]!);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
  }

  /** A new picture has been taken: shown at once if there is none, otherwise `step` brings it in. */
  take(cube: THREE.CubeTexture): THREE.Texture {
    if (!this.shown) {
      this.shown = this.made.fromCubemap(cube) as THREE.WebGLCubeRenderTarget;
      return this.shown.texture;
    }
    this.next = this.made.fromCubemap(cube, this.next as never) as THREE.WebGLCubeRenderTarget;
    this.plan ??= new FadePlan(this.shown.texture.mipmaps!.length, this.steps);
    this.plan.start();
    return this.shown.texture;
  }

  /** A frame's share of the change, if one is under way. */
  step(): void {
    const s = this.plan?.step();
    if (!s || !this.shown || !this.next) return;
    const { renderer, shown } = this;
    const [target, face, level, clear] = [renderer.getRenderTarget(), renderer.getActiveCubeFace(), renderer.getActiveMipmapLevel(), renderer.autoClear];
    const u = this.ways[0]!.uniforms;
    u.tNext!.value = this.next.texture;
    u.uLevel!.value = s.level;
    u.uShare!.value = s.share;
    const size = shown.width >> s.level;
    renderer.autoClear = false;
    shown.viewport.set(0, 0, size, size);
    for (let f = 0; f < 6; f++) {
      this.quad.material = this.ways[f]!;
      renderer.setRenderTarget(shown, f, s.level);
      renderer.render(this.scene, this.camera);
    }
    shown.viewport.set(0, 0, shown.width, shown.height);
    renderer.autoClear = clear;
    renderer.setRenderTarget(target, face, level);
  }

  /** Nothing is shown any more: the next one is shown at once. */
  drop(): void {
    this.shown?.dispose();
    this.next?.dispose();
    this.shown = this.next = this.plan = null;
  }
}
