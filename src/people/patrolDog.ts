import * as THREE from 'three';
import { LOOK } from '../config';
import { lampLitAll } from '../render/lampMap';
import { NOISE, applyLook } from '../render/look';
import { smooth } from './sdf';
import { type ShapeWanted, shapes } from './People';
import { DOG_JOINTS } from './parts';
import { panel } from '../slice/textures';

/**
 * GFX-MAP, step 176: the Patrol's dog, sculpted whole over a skeleton of its own: it trots, and stretches into a gallop when it
 * goes fast; at rest it breathes and wags. Feet at 0, facing -z. One of it: there is never more than one out.
 */
export const patrolDogShapes = (): ShapeWanted[] => [['patrol_dog', 0, ['patrolDog']], ['patrol_dog_vest', 0, ['patrolDogVest']]];

const [TAN, BLACK, PALE, NAVY, LIME] = [0x7d5a36, 0x15120f, 0xa68c66, 0x1f3f7a, 0xc8e020].map((c) => new THREE.Color(c)) as [THREE.Color, THREE.Color, THREE.Color, THREE.Color, THREE.Color];

function paint(g: THREE.BufferGeometry, of: (x: number, y: number, z: number, out: THREE.Color) => void): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const open = g.getAttribute('aOpen');
  const c = new Float32Array(p.count * 3);
  const col = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    of(p.getX(i), p.getY(i), p.getZ(i), col);
    col.multiplyScalar(0.55 + 0.45 * open.getX(i)).toArray(c, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
const coatAt = (x: number, y: number, z: number, out: THREE.Color): void => {
  out.copy(TAN);
  const a = Math.abs(x);
  out.lerp(PALE, (1 - smooth(0.36, 0.44, y)) * smooth(-0.3, -0.1, z) * (1 - smooth(0.12, 0.2, z)) * 0.7);
  // Paler down the legs, a dark smudge over the toes, black claws.
  const fore = z < 0.1;
  out.lerp(PALE, 0.45 * (1 - smooth(0.1, 0.32, y)));
  const toes = z + (fore ? 0.266 : -0.336);
  out.lerp(BLACK, 0.4 * (1 - smooth(0.02, 0.06, y)) * (1 - smooth(-0.012, 0.012, toes)));
  if (y < 0.014) out.lerp(BLACK, 0.85 * (1 - smooth(-0.03, -0.018, toes)));
  // The saddle, the nape, the top of the tail; the mask and the ears.
  const edge = 0.02 * Math.sin(z * 31) + 0.012 * Math.sin(z * 67 + x * 40);
  if (z > -0.42) out.lerp(BLACK, smooth(0.47 + edge, 0.54 + edge, y) * smooth(-0.44, -0.34, z));
  if (z > 0.42) out.lerp(BLACK, 0.75 * smooth(0.44, 0.52, z));
  out.lerp(BLACK, 1 - smooth(-0.62, -0.555, z + a * 0.5));
  if (y > 0.84) out.lerp(BLACK, smooth(0.85, 0.89, y) * 0.9);
};

export class PatrolDog {
  readonly root = new THREE.Group();
  readonly coat: THREE.SkinnedMesh;
  readonly bones: THREE.Bone[];
  private readonly lead: THREE.Mesh;
  private readonly ring = new THREE.Vector3();
  private turn = 0;
  private time = 0;
  /** 0 standing, 1 on the go; 0 at a trot, 1 at a gallop. Both eased. */
  private going = 0;
  private fast = 0;

  /** `scene`: where the lead is drawn, in world space. */
  constructor(scene: THREE.Object3D | null) {
    this.bones = DOG_JOINTS.map(() => new THREE.Bone());
    DOG_JOINTS.forEach(([parent, at], i) => {
      const b = this.bones[i]!;
      const from = parent < 0 ? [0, 0, 0] : DOG_JOINTS[parent]![1];
      b.position.set(at[0] - from[0]!, at[1] - from[1]!, at[2] - from[2]!);
      (parent < 0 ? this.root : this.bones[parent]!).add(b);
    });
    this.root.updateMatrixWorld(true);
    const skeleton = new THREE.Skeleton(this.bones);
    const look = (m: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial => applyLook(m, { fade: LOOK.figureFade });
    const [coat, vest] = patrolDogShapes().map(([key, level, recipe]) => shapes.get(key, level, recipe));
    const fur = look(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }));
    const before = fur.onBeforeCompile;
    const key = fur.customProgramCacheKey();
    fur.onBeforeCompile = (shader, renderer) => {
      before.call(fur, shader, renderer);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCoat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vCoat;\n${NOISE}`)
        // Hair, lying back along the body and down the legs.
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat down = (1.0 - smoothstep(0.3, 0.44, vCoat.y)) * (1.0 - smoothstep(0.42, 0.48, vCoat.z));\nfloat hair = mix(gfxNoise(vec2(vCoat.z * 34.0 + vCoat.y * 20.0, (vCoat.y + abs(vCoat.x)) * 230.0)), gfxNoise(vec2(vCoat.y * 40.0, (vCoat.z + abs(vCoat.x)) * 260.0)), down);\ndiffuseColor.rgb *= 0.72 + 0.56 * hair;');
    };
    fur.customProgramCacheKey = () => `${key}-coat`;
    this.coat = new THREE.SkinnedMesh(paint(coat!, coatAt), fur);
    const cloth = new THREE.SkinnedMesh(paint(vest!, (_, y, z, out) => void out.copy(Math.abs(z + 0.27) < 0.014 || Math.abs(z - 0.0) < 0.014 || Math.abs(y - 0.45) < 0.012 ? LIME : NAVY)), look(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })));
    for (const m of [this.coat, cloth]) {
      m.bind(skeleton, new THREE.Matrix4());
      m.frustumCulled = false;
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    }
    const dark = look(new THREE.MeshStandardMaterial({ color: 0x0c0908, roughness: 0.18 }));
    const hold = (bone: number, x: number, y: number, z: number, g: THREE.BufferGeometry, m: THREE.Material): THREE.Mesh => {
      const mesh = new THREE.Mesh(g, m);
      const o = DOG_JOINTS[bone]![1];
      mesh.position.set(x - o[0], y - o[1], z - o[2]);
      this.bones[bone]!.add(mesh);
      return mesh;
    };
    for (const s of [-1, 1]) hold(2, s * 0.05, 0.793, -0.558, new THREE.SphereGeometry(0.0125, 12, 8), dark);
    hold(2, 0, 0.758, -0.704, new THREE.SphereGeometry(0.019, 12, 8).scale(1.1, 0.85, 0.8), dark);
    // Its label, and the ring its lead is clipped to.
    if (typeof document !== 'undefined') {
      const map = panel(512, 192, (c) => {
        c.fillStyle = '#101318';
        c.fillRect(0, 0, 512, 192);
        c.strokeStyle = c.fillStyle = '#f2f4f5';
        c.lineWidth = 6;
        c.strokeRect(8, 8, 496, 176);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = "bold 58px 'Gill Sans', 'Gill Sans MT', Futura, sans-serif";
        c.fillText('PLEASE DO NOT', 256, 66);
        c.fillText('COMPLIMENT', 256, 130);
      });
      const label = look(new THREE.MeshStandardMaterial({ map, roughness: 0.7 }));
      for (const s of [-1, 1]) hold(0, s * 0.162, 0.535, -0.135, new THREE.BoxGeometry(0.2, 0.075, 0.01), label).rotation.set(-0.22, (s * Math.PI) / 2, 0, 'YXZ');
    }
    const steel = look(new THREE.MeshStandardMaterial({ color: 0xa8adb2, roughness: 0.3, metalness: 0.8 }));
    hold(0, 0, 0.665, -0.03, new THREE.TorusGeometry(0.018, 0.004, 6, 14), steel);

    const rope = new THREE.CylinderGeometry(0.008, 0.008, 1, 6, 14, true);
    rope.setAttribute('along', rope.getAttribute('position').clone());
    this.lead = new THREE.Mesh(rope, look(new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.75, side: THREE.DoubleSide })));
    this.lead.frustumCulled = false;
    this.lead.castShadow = true;
    scene?.add(this.lead);
    lampLitAll(this.root);
    lampLitAll(this.lead);
    this.show(false);
  }

  show(on: boolean): void {
    this.root.visible = this.lead.visible = on;
  }

  /** The lead from its back to a hand, given in the world: straight at full stretch, hanging when near. */
  hold(x: number, y: number, z: number): void {
    this.root.updateMatrixWorld(true);
    const a = this.ring.set(0, 0.68 - DOG_JOINTS[0]![1][1], -0.03 - DOG_JOINTS[0]![1][2]).applyMatrix4(this.bones[0]!.matrixWorld);
    const p = this.lead.geometry.getAttribute('position');
    const o = this.lead.geometry.getAttribute('along');
    const [dx, dy, dz] = [x - a.x, y - a.y, z - a.z];
    const sag = Math.sqrt(Math.max(0.01, 2.0 ** 2 - (dx * dx + dy * dy + dz * dz))) * 0.16;
    const flat = Math.hypot(dx, dz) || 1;
    for (let i = 0; i < p.count; i++) {
      const t = o.getY(i) + 0.5;
      p.setXYZ(i, a.x + dx * t + (o.getX(i) * -dz) / flat, a.y + dy * t - sag * 4 * t * (1 - t) + o.getZ(i), a.z + dz * t + (o.getX(i) * dx) / flat);
    }
    p.needsUpdate = true;
  }

  pose(speed: number, dt: number): void {
    this.time += dt;
    const ease = 1 - Math.exp(-dt * 8);
    this.going += (Math.min(1, speed / 1.4) - this.going) * ease;
    this.fast += (smooth(3.6, 6.2, speed) - this.fast) * (1 - Math.exp(-dt * 3));
    const { going, fast } = this;
    this.turn = (this.turn + (speed * dt) / (0.6 + speed * 0.27)) % 1;
    const TAU = Math.PI * 2;
    const b = this.bones;
    const phase = this.turn * TAU;
    // Gathered and stretched, by the back.
    const bend = Math.sin(phase) * fast * going;
    b[0]!.rotation.x = -0.05 * bend;
    b[0]!.position.y = DOG_JOINTS[0]![1][1] + going * (-0.02 + 0.012 * Math.sin(phase * 2) * (1 - fast) + 0.035 * Math.cos(phase - 0.6) * fast) + 0.003 * Math.sin(this.time * 9) * (1 - going);
    b[1]!.rotation.x = 0.22 * bend;
    b[2]!.rotation.x = -0.3 * going * (0.5 + fast) + 0.07 * bend + 0.03 * Math.sin(this.time * 1.3) * (1 - going);
    b[2]!.rotation.y = 0.16 * Math.sin(this.time * 0.7) * (1 - going);
    // Fore left, fore right, hind left, hind right: diagonal pairs at a trot, the fore after the hind at a gallop.
    const offsets = [0.5, 1 - 0.38 * fast, 0, 0.5 - 0.38 * fast];
    for (let i = 0; i < 4; i++) {
      const p = phase - offsets[i]! * TAU;
      const swing = Math.sin(p) * going * (0.42 + 0.33 * fast);
      const lift = Math.max(0, Math.cos(p)) ** 2 * going;
      if (i < 2) {
        b[3 + i * 2]!.rotation.x = swing + 0.1 * lift;
        b[4 + i * 2]!.rotation.x = -lift * (1.05 + 0.3 * fast);
      } else {
        const j = 7 + (i - 2) * 3;
        b[j]!.rotation.x = swing + 0.25 * lift;
        b[j + 1]!.rotation.x = -lift * (0.75 + 0.25 * fast);
        b[j + 2]!.rotation.x = lift * 0.55 - 0.2 * swing;
      }
    }
    b[13]!.rotation.x = -0.55 * going - 0.12 * bend;
    b[13]!.rotation.y = Math.sin(this.time * (9 - 3 * going)) * (0.35 - 0.22 * going);
    b[14]!.rotation.y = Math.sin(this.time * (9 - 3 * going) - 0.8) * (0.3 - 0.15 * going);
    b[14]!.rotation.x = 0.35 * going;
  }
}
