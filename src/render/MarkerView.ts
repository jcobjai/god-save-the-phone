import * as THREE from 'three';
import { EFFECTS } from '../config';
import { applyLook } from './look';

const M = EFFECTS.marker;

/** A mesh of light: points with how strong each is, in strips of four corners. */
class Light {
  private readonly pos: number[] = [];
  private readonly col: number[] = [];
  quad(p: readonly (readonly [number, number, number, number])[]): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z, a] = p[i]!;
      this.pos.push(x, y, z);
      this.col.push(1, 1, 1, a);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 4));
    return g;
  }
}

/**
 * The mark where there is something to ride to: a ring of light on the ground, some of it rising from the line, and a column
 * to find it by from the next street. (Step 168: it was a band of twelve flat boards and a six-sided pole.)
 */
export class MarkerView {
  readonly root = new THREE.Group();
  private readonly ring: THREE.Mesh;
  private readonly flat: THREE.Mesh;
  private readonly parts: { mat: THREE.MeshBasicMaterial; most: number }[] = [];
  private readonly beam: THREE.Mesh;
  private time = 0;
  private amount = 0;
  private placed = false;

  constructor(radius: number, color: number) {
    const part = (name: string, l: Light, most: number): THREE.Mesh => {
      const mat = applyLook(new THREE.MeshBasicMaterial({ color, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog: false }));
      this.parts.push({ mat, most });
      const mesh = new THREE.Mesh(l.geometry(), mat);
      mesh.name = name;
      this.root.add(mesh);
      return mesh;
    };
    const flat = new Light();
    const wall = new Light();
    // Out from the middle: nothing, the light inside, the line, its soft edge.
    const steps = [[radius * (1 - M.inside), 0], [radius - M.line - M.soft, M.glow], [radius - M.line, 1], [radius, 1], [radius + M.soft, 0]] as const;
    for (let i = 0; i < M.sides; i++) {
      const [a, b] = [(i / M.sides) * Math.PI * 2, ((i + 1) / M.sides) * Math.PI * 2];
      for (let s = 0; s + 1 < steps.length; s++) {
        const [[r0, k0], [r1, k1]] = [steps[s]!, steps[s + 1]!];
        flat.quad([[Math.cos(a) * r0, 0.03, Math.sin(a) * r0, k0], [Math.cos(b) * r0, 0.03, Math.sin(b) * r0, k0], [Math.cos(b) * r1, 0.03, Math.sin(b) * r1, k1], [Math.cos(a) * r1, 0.03, Math.sin(a) * r1, k1]]);
      }
      const up = (t: number): number => 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(t * M.dashes)) ** 2;
      const at = (t: number, y: number, k: number): readonly [number, number, number, number] => [Math.cos(t) * (radius - M.line / 2), y, Math.sin(t) * (radius - M.line / 2), k];
      for (const [y0, k0, y1, k1] of [[0.03, 1, M.wall * 0.35, 0.36], [M.wall * 0.35, 0.36, M.wall, 0]] as const) wall.quad([at(a, y0, k0 * up(a)), at(b, y0, k0 * up(b)), at(b, y1, k1 * up(b)), at(a, y1, k1 * up(a))]);
    }
    this.flat = part('ring', flat, M.ring);
    this.ring = part('wall', wall, M.wallGlow);
    // The column faces the lens: strong down its middle, gone at its sides and its top.
    const column = new Light();
    const across = [[-1, 0], [-0.35, 0.45], [0, 1], [0.35, 0.45], [1, 0]] as const;
    const heights = [[0, 0.55], [M.high * 0.05, 1], [M.high * 0.5, 0.6], [M.high, 0]] as const;
    for (let i = 0; i + 1 < across.length; i++)
      for (let j = 0; j + 1 < heights.length; j++) {
        const [[x0, k0], [x1, k1]] = [across[i]!, across[i + 1]!];
        const [[y0, h0], [y1, h1]] = [heights[j]!, heights[j + 1]!];
        column.quad([[x0 * M.beam, y0, 0, k0 * h0], [x1 * M.beam, y0, 0, k1 * h0], [x1 * M.beam, y1, 0, k1 * h1], [x0 * M.beam, y1, 0, k0 * h1]]);
      }
    this.beam = part('beam', column, M.beamGlow);
    this.beam.onBeforeRender = (_r, _s, camera) => {
      const [c, e] = [camera.matrixWorld.elements, this.beam.matrixWorld.elements];
      const [x, y, z] = [e[12]!, e[13]!, e[14]!];
      this.beam.matrixWorld.makeRotationY(Math.atan2(c[12]! - x, c[14]! - z)).setPosition(x, y, z);
    };
    this.root.name = 'marker';
    this.root.visible = false;
  }

  /** Step 195: at (x, z), on the ground as it lies there, the road and the pavement by it. Asked only when it is put somewhere else. */
  put(x: number, z: number, groundAt: (x: number, z: number, near: number) => number | null): void {
    const at = this.root.position;
    if (this.placed && at.x === x && at.z === z) return;
    this.placed = true;
    const middle = groundAt(x, z, 0) ?? 0;
    at.set(x, middle, z);
    const p = this.flat.geometry.getAttribute('position') as THREE.BufferAttribute;
    let low = middle;
    for (let i = 0; i < p.count; i++) {
      const y = groundAt(x + p.getX(i), z + p.getZ(i), middle) ?? middle;
      low = Math.min(low, y);
      p.setY(i, y - middle + 0.03);
    }
    p.needsUpdate = true;
    this.flat.geometry.computeBoundingSphere();
    // What rises from the line goes round: from the lowest ground, and what is higher hides the foot of it.
    this.ring.position.y = low - middle;
  }

  update(frameDt: number, visible: boolean): void {
    this.amount = Math.min(1, Math.max(0, this.amount + ((visible ? 1 : -1) * frameDt) / M.fade));
    this.root.visible = visible || this.amount > 0;
    if (!this.root.visible) return;
    this.time += frameDt;
    const k = this.amount * this.amount * (3 - 2 * this.amount) * (0.9 + 0.1 * Math.sin(this.time * 2.4));
    for (const { mat, most } of this.parts) mat.opacity = most * k;
    this.ring.rotation.y = this.time * M.turn;
  }
}
