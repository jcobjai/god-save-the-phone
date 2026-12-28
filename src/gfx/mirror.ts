import * as THREE from 'three';
import { GFX } from '../config';

/**
 * GFX-MAP, step 634: which point of the street the ground at `g` shows to somebody at `eye`: the look is thrown up off the road
 * and followed for `GFX.wet.carry` m. Read there in the mirror's picture, what is seen in a puddle stays where it is while the
 * camera rides on from where the picture was made (read at the ground itself, it went along with the paving and jumped back
 * with every new picture). With the camera still both are the same place. `SEEN_IN_WET` is the same in the shader.
 */
export function seenInWet(eye: THREE.Vector3, g: THREE.Vector3, to: THREE.Vector3): THREE.Vector3 {
  to.copy(g).sub(eye).normalize().multiplyScalar(GFX.wet.carry);
  return to.set(g.x + to.x, g.y - to.y, g.z + to.z);
}
export const SEEN_IN_WET = /* glsl */ `
    vec3 wetWay = normalize(vec3(vGround.x, 0.0, vGround.y) - cameraPosition) * ${GFX.wet.carry.toFixed(1)};
    vec4 mc = uMirrorMatrix * vec4(vGround.x + wetWay.x, -wetWay.y, vGround.y + wetWay.z, 1.0);
    float wetNear = max(0.1, mc.w - ${GFX.wet.carry.toFixed(1)});`;

/**
 * GFX-CIRCUS: what the wet ground sees. The scene is drawn once more from the camera's mirror image in the road (y = 0), at
 * a fraction of the frame's size, into a texture with mips so damp tarmac can read it blurred and a puddle sharp.
 * The near plane is slanted onto the ground (an oblique projection), so nothing below the pavement gets in.
 *
 * GFX-FRONTS: it is drawn into a second texture, in as many parts as the caller likes over as many frames (`aim`, then
 * `draw` for each part, then `swap`), so no one frame carries the whole of it; the ground reads the finished one meanwhile.
 */
export class Mirror {
  /** The finished picture, which the ground reads. */
  target: THREE.WebGLRenderTarget;
  /** The one being drawn. */
  private back: THREE.WebGLRenderTarget;
  /** World position to the mirror texture's coordinates (of `target`). */
  readonly matrix = new THREE.Matrix4();
  private readonly next = new THREE.Matrix4();
  private readonly camera = new THREE.PerspectiveCamera();
  private readonly plane = new THREE.Plane();
  private readonly clip = new THREE.Vector4();
  private readonly q = new THREE.Vector4();
  private readonly v = new THREE.Vector3();
  private readonly look = new THREE.Vector3();
  private readonly up = new THREE.Vector3();
  /** Where the camera was, and which way it looked, at the last `aim`. */
  private readonly from = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private aimed = false;

  constructor() {
    const make = (): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.target = make();
    this.back = make();
    this.camera.matrixAutoUpdate = true;
  }

  setSize(w: number, h: number): void {
    if (this.target.width === w && this.target.height === h) return;
    this.target.setSize(w, h);
    this.back.setSize(w, h);
  }

  /** Has the camera jumped (a cut, a fresh start, a look behind) since the picture now being made or read was aimed? Then neither is any use. */
  jumped(main: THREE.PerspectiveCamera): boolean {
    main.getWorldDirection(this.look);
    return !this.aimed || this.from.distanceTo(main.position) > GFX.wet.jump[0] || this.way.dot(this.look) < Math.cos(GFX.wet.jump[1]);
  }

  /** `level`: the height of the mirror plane (the clip sits just above the kerb so pavements do not show in themselves). */
  aim(main: THREE.PerspectiveCamera, clipY: number, far: number): void {
    const cam = this.camera;
    // The camera's image in the plane y = 0.
    cam.position.set(main.position.x, -main.position.y, main.position.z);
    main.getWorldDirection(this.look);
    this.aimed = true;
    this.from.copy(main.position);
    this.way.copy(this.look);
    this.look.y = -this.look.y;
    this.up.set(0, 1, 0).applyQuaternion(main.quaternion);
    this.up.y = -this.up.y;
    cam.up.copy(this.up);
    cam.lookAt(this.v.copy(cam.position).add(this.look));
    cam.fov = main.fov;
    cam.aspect = main.aspect;
    cam.near = main.near;
    cam.far = far;
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();

    this.next.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);

    // Slant the near plane onto the ground (Lengyel): keep what is above `clipY`, seen from below.
    this.plane.set(this.v.set(0, 1, 0), -clipY).applyMatrix4(cam.matrixWorldInverse);
    this.clip.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant);
    const p = cam.projectionMatrix.elements;
    this.q.set((Math.sign(this.clip.x) + p[8]!) / p[0]!, (Math.sign(this.clip.y) + p[9]!) / p[5]!, -1, (1 + p[10]!) / p[14]!);
    this.clip.multiplyScalar(2 / this.clip.dot(this.q));
    p[2] = this.clip.x;
    p[6] = this.clip.y;
    p[10] = this.clip.z + 1;
    p[14] = this.clip.w;
  }

  /** Draw what is visible in the scene now into the picture being made, from where `aim` put the camera. `first`: start it afresh. */
  draw(renderer: THREE.WebGLRenderer, scene: THREE.Scene, first: boolean): void {
    const cam = this.camera;
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    const before = renderer.getRenderTarget();
    const clear = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.back);
    try {
      if (first) renderer.clear();
      renderer.render(scene, cam);
    } finally {
      renderer.setRenderTarget(before);
      renderer.shadowMap.autoUpdate = shadows;
      renderer.autoClear = clear;
    }
  }

  /** The picture being made is finished: the ground reads it from now on. */
  swap(): void {
    [this.target, this.back] = [this.back, this.target];
    this.matrix.copy(this.next);
  }

  dispose(): void {
    this.target.dispose();
    this.back.dispose();
  }
}
