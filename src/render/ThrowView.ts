import * as THREE from 'three';
import { PED_MODEL, THROW } from '../config';
import { hash01 } from '../map/geom2d';
import { applyLook } from './look';
import { onePhone, phoneGlow } from './phone';

const BITS = 26;

/** A phone in the air, end over end, its screen lit; then it lies there, dark, among its glass (GFX-MAP, step 177). */
export class ThrowView {
  readonly root = new THREE.Group();
  private readonly glow = phoneGlow(PED_MODEL.tierColors.battered);
  private readonly lit = this.glow.color.clone();
  private readonly phone = onePhone(this.glow);
  private readonly bits: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly turn = new THREE.Quaternion();
  private readonly euler = new THREE.Euler();
  private readonly size = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();
  private t = -1;
  private flight = 1;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly way = new THREE.Vector3();

  constructor() {
    const shard = new THREE.BufferGeometry();
    shard.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.4, 0.1, 0, 0.6, 0.5, 0, -0.2], 3));
    shard.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    this.bits = new THREE.InstancedMesh(shard, applyLook(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.08, metalness: 0.2, side: THREE.DoubleSide })), BITS);
    const c = new THREE.Color();
    for (let i = 0; i < BITS; i++) this.bits.setColorAt(i, c.set(i % 4 === 0 ? 0x15181c : i % 4 === 1 ? 0x4a5560 : 0xb8c8d2));
    this.bits.frustumCulled = false;
    this.phone.castShadow = true;
    this.root.add(this.phone, this.bits);
    this.root.name = 'throw';
    this.root.visible = false;
  }

  /** `ground`: how high it is where it comes down. */
  launch(fx: number, fy: number, fz: number, tx: number, tz: number, ground: number): void {
    this.from.set(fx, fy + THROW.height, fz);
    this.to.set(tx, ground, tz);
    this.way.subVectors(this.to, this.from).setY(0).normalize();
    this.flight = Math.max(0.3, this.from.distanceTo(this.to) / THROW.speed);
    this.t = 0;
  }

  /** True on the frame it lands. */
  update(dt: number): boolean {
    this.root.visible = this.t >= 0;
    if (this.t < 0) return false;
    const was = this.t;
    this.t += dt;
    const k = Math.min(1, this.t / this.flight);
    const after = this.t - this.flight;
    const left = Math.min(1, Math.max(0.001, (THROW.lies - after) / THROW.goes));
    this.glow.color.copy(this.lit);
    this.phone.scale.setScalar(1);
    if (after <= 0) {
      this.phone.position.lerpVectors(this.from, this.to, k);
      this.phone.position.y += THROW.gravity * 0.5 * this.flight * this.flight * k * (1 - k);
      this.phone.rotation.set(this.t * 13, this.t * 7, 0);
    } else {
      // It skips on a little, turning, comes to rest on its back, and its screen goes out after a flicker or two.
      const run = 1 - Math.exp(-after * 5);
      const hop = after < 0.32 ? Math.sin((after / 0.32) * Math.PI) * 0.16 : 0;
      this.phone.position.copy(this.to).addScaledVector(this.way, run * 0.7);
      this.phone.position.y = this.to.y + 0.01 + hop;
      this.phone.rotation.set(-Math.PI / 2 + (after < 0.32 ? (0.32 - after) * 9 : 0), 0, run * 4.2, 'YXZ');
      this.phone.scale.setScalar(left);
      this.glow.color.multiplyScalar(after > 0.75 || Math.sin(after * 47) < -0.1 ? 0.002 : 0.8);
    }
    this.bits.visible = after > 0;
    for (let i = 0; i < BITS && after > 0; i++) {
      const [r, s, q] = [hash01(i, 1), hash01(i, 2), hash01(i, 3)];
      const air = 0.16 + 0.34 * r;
      const f = Math.min(1, after / air);
      const a = i * 2.4;
      const far = (0.1 + 0.6 * s) * (f + 0.15 * (1 - Math.exp(-Math.max(0, after - air) * 6)));
      this.spot.set(this.to.x + Math.cos(a) * far + this.way.x * far * 0.8, this.to.y + 0.006 + i * 0.0002 + 4 * f * (1 - f) * (0.1 + 0.45 * q), this.to.z + Math.sin(a) * far + this.way.z * far * 0.8);
      this.turn.setFromEuler(this.euler.set((1 - f) * 11 * (r + 0.3), a + f * 5, (1 - f) * 9 * s));
      this.bits.setMatrixAt(i, this.m.compose(this.spot, this.turn, this.size.setScalar((0.014 + 0.032 * q) * left)));
    }
    this.bits.instanceMatrix.needsUpdate = true;
    if (after > THROW.lies) this.t = -1;
    return was < this.flight && this.t >= this.flight;
  }
}
