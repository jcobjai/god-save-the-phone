import type * as THREE from 'three';
import { FLY_CAM } from '../config';
import type { Input } from '../core/Input';

const MAX_PITCH = Math.PI / 2 - 0.001;

/**
 * Free-fly inspection camera. View-only (not part of the sim), so it runs on frame time.
 * Yaw 0 looks north (-Z); positive yaw turns right (clockwise from above), i.e. a compass bearing.
 */
export class FlyCamera {
  yaw = 0;
  pitch = 0;

  constructor(
    private readonly camera: THREE.PerspectiveCamera,
    private readonly input: Input,
    canvas: HTMLCanvasElement,
  ) {
    camera.rotation.order = 'YXZ';
    canvas.addEventListener('click', () => {
      // Pointer lock can be refused (e.g. embedded previews); drag-to-look still works.
      void Promise.resolve(canvas.requestPointerLock?.()).catch(() => undefined);
    });
    const s = FLY_CAM.start;
    this.setPose(s.x, s.y, s.z, s.yaw, s.pitch);
  }

  setPose(x: number, y: number, z: number, yaw: number, pitch: number): void {
    this.camera.position.set(x, y, z);
    this.yaw = yaw;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, pitch));
    this.apply();
  }

  /** Straight down, north at the top of the screen. */
  overview(): void {
    this.setPose(0, FLY_CAM.overviewHeight, 0, 0, -MAX_PITCH);
  }

  update(dt: number): void {
    const mouse = this.input.consumeMouseDelta();
    const look = this.input.getLook();
    this.yaw += mouse.dx * FLY_CAM.mouseSensitivity + look.x * FLY_CAM.stickLookSpeed * dt;
    this.pitch -= mouse.dy * FLY_CAM.mouseSensitivity - look.y * FLY_CAM.stickLookSpeed * dt;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));

    const move = this.input.getMove();
    // Q / E and the gamepad triggers (LT down, RT up) move vertically.
    const lift =
      (this.input.isDown('KeyE') ? 1 : 0) - (this.input.isDown('KeyQ') ? 1 : 0) + this.input.padButton(7) - this.input.padButton(6);
    const fast = this.input.isDown('ShiftLeft') || this.input.isDown('ShiftRight') || this.input.padButton(0) > 0.5;
    const speed = FLY_CAM.speed * (fast ? FLY_CAM.fastMultiplier : 1) * dt;

    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);
    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    // Forward for a compass yaw: (sin yaw, 0, -cos yaw), tilted by pitch. Right: (cos yaw, 0, sin yaw).
    const p = this.camera.position;
    p.x += (sy * cp * move.y + cy * move.x) * speed;
    p.y += (sp * move.y + lift) * speed;
    p.z += (-cy * cp * move.y + sy * move.x) * speed;
    if (p.y < 0.5) p.y = 0.5;
    this.apply();
  }

  private apply(): void {
    // Three's Y rotation is counter-clockwise from above, so negate the compass yaw.
    this.camera.rotation.set(this.pitch, -this.yaw, 0);
  }
}
