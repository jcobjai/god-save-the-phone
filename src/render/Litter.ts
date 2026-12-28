import * as THREE from 'three';
import { LITTER } from '../config';
import { hash01 } from '../map/geom2d';
import { lampLit } from './lampMap';
import { applyLook } from './look';

type Settings = Omit<typeof LITTER, 'gust'> & { readonly gust: { readonly [K in keyof typeof LITTER.gust]: number } };
interface Scrap {
  cell: number;
  on: boolean;
  /** Laid out anew, and not yet told to the graphics card. */
  fresh: boolean;
  paper: boolean;
  stuck: boolean;
  size: number;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  ground: number;
  /** Off the ground, or still sliding on it. */
  up: boolean;
  moving: boolean;
  yaw: number; tilt: number; roll: number;
}
const UP = new THREE.Vector3(0, 1, 0);

/**
 * GFX-MAP, step 188: wet leaves and scraps of paper, lying about in drifts. The same ones are always in the same place; what
 * goes by fast lifts them, and now and then the wind does. Those that move are worked out here, a handful at a time.
 */
export class Litter {
  readonly mesh: THREE.InstancedMesh;
  private readonly scraps: Scrap[];
  private readonly heap: { cell: number; x: number; z: number; along: number | null; leaves: number; spread: number }[];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly turn = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly c = new THREE.Color();
  private readonly kind: THREE.InstancedBufferAttribute;
  private readonly about = { value: new THREE.Vector2() };
  private changed = false;
  private dt = 0;
  private x = 0;
  private z = 0;
  private wait = 0;
  private blown = 0;
  private shedding = 0;

  constructor(private readonly groundAt: (x: number, z: number, near: number) => number | null, private readonly L: Settings = LITTER, public trees: readonly { x: number; z: number }[] = []) {
    this.scraps = Array.from({ length: L.most }, () => ({ cell: NaN, on: false, fresh: false, paper: false, stuck: false, size: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: 0, up: false, moving: false, yaw: 0, tilt: 0, roll: 0 }));
    this.heap = Array.from({ length: Math.ceil(L.most / L.group) }, () => ({ cell: NaN, x: 0, z: 0, along: null, leaves: 1, spread: 0 }));
    this.kind = new THREE.InstancedBufferAttribute(new Float32Array(L.most * 2), 2);
    const g = new THREE.PlaneGeometry(2, 2, 4, 4).rotateX(-Math.PI / 2);
    // Nothing that has lain in the rain is flat: its long edges lift a little.
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) at.setY(i, 0.22 * at.getX(i) ** 2 + 0.1 * at.getZ(i) ** 2 * (at.getX(i) > 0 ? 1 : 0.3));
    g.computeVertexNormals();
    g.setAttribute('aScrap', this.kind);
    const material = lampLit(applyLook(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })));
    const before = material.onBeforeCompile;
    const key = material.customProgramCacheKey();
    material.onBeforeCompile = (shader, renderer) => {
      before.call(material, shader, renderer);
      shader.uniforms.uAbout = this.about;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform vec2 uAbout;\nattribute vec2 aScrap;\nvarying vec2 vScrap;\nvarying vec2 vOn;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed *= 1.0 - smoothstep(${L.fade[0].toFixed(1)}, ${L.fade[1].toFixed(1)}, distance(instanceMatrix[3].xz, uAbout));\nvScrap = aScrap;\nvOn = position.xz;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vScrap;\nvarying vec2 vOn;')
        .replace('#include <color_fragment>', `#include <color_fragment>
if (vScrap.x < 0.5) {
  // A leaf: broad below its middle, toothed, its rib and veins paler; a stalk.
  float along = vOn.y * 0.5 + 0.5;
  float half_ = 0.95 * sqrt(max(0.0, along)) * (1.0 - along * along) * 1.25 * (1.0 + 0.09 * sin(along * 34.0 + vScrap.y * 6.0));
  float off = abs(vOn.x);
  if (off > max(half_, along > 0.86 ? 0.05 : 0.0)) discard;
  float vein = smoothstep(0.09, 0.02, off) + 0.5 * smoothstep(0.75, 1.0, sin((along * 26.0 - off * 9.0)));
  diffuseColor.rgb *= 0.72 + 0.4 * vein + 0.2 * fract(vScrap.y * 13.0);
} else {
  // A slip or a sheet, a corner gone, something printed on it that the rain has been at.
  vec2 q = vOn * vec2(1.0, 1.0);
  if (q.x + q.y > 1.55 + 0.45 * fract(vScrap.y * 7.0)) discard;
  float line = step(0.45, fract(q.y * 5.5 + vScrap.y)) * step(abs(q.x), 0.72 * (0.6 + 0.4 * fract(floor(q.y * 5.5 + vScrap.y) * 0.618)));
  float head = step(0.55, q.y) * step(q.y, 0.85) * step(abs(q.x), 0.75);
  diffuseColor.rgb *= 1.0 - 0.32 * line * (1.0 - head) - 0.45 * head * step(0.5, fract(vScrap.y * 3.0));
  diffuseColor.rgb *= 0.8;
}`);
    };
    material.customProgramCacheKey = () => `${key}-litter`;
    this.mesh = new THREE.InstancedMesh(g, material, L.most);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(L.most * 3).fill(1), 3);
    this.mesh.name = 'litter';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  /** Where the rider is: those left behind are laid out again ahead. */
  begin(dt: number, x: number, z: number): void {
    const { L } = this;
    this.dt = dt;
    this.x = x;
    this.z = z;
    for (let i = 0; i < L.most; i++) {
      const group = Math.floor(i / L.group);
      const cx = Math.round((x - hash01(group, 1881) * L.across) / L.across);
      const cz = Math.round((z - hash01(group, 1882) * L.across) / L.across);
      const cell = cx * 4096 + cz;
      if (this.scraps[i]!.cell === cell) continue;
      if (i % L.group === 0 || this.heap[group]!.cell !== cell) this.gather(group, cx, cz, cell);
      this.lay(i, group, cell);
    }
    this.shedding += dt;
    if (this.shedding > L.tree.every) {
      this.shedding = 0;
      this.shed();
    }
    this.wait += dt;
    if (this.wait > L.gust.every) {
      this.wait = 0;
      const p = this.scraps[Math.floor(hash01(this.blown++, 1883) * L.most)]!;
      if (p.on && !p.stuck && !p.moving) {
        const much = 0.5 + hash01(this.blown, 1884);
        this.lift(p, Math.sin(L.gust.way) * L.gust.along * much, L.gust.up * much, -Math.cos(L.gust.way) * L.gust.along * much);
      }
    }
  }

  /** Step 193: a leaf comes down from one of the trees near by, in place of one that nobody sees. */
  private shed(): void {
    const { L } = this;
    const T = L.tree;
    const near = this.trees.filter((t) => Math.hypot(t.x - this.x, t.z - this.z) < L.fade[0]);
    if (!near.length) return;
    const n = this.blown++;
    const tree = near[Math.floor(hash01(n, 1885) * near.length)]!;
    const from = Math.floor(hash01(n, 1886) * L.most);
    for (let k = 0; k < L.most; k++) {
      const p = this.scraps[(from + k) % L.most]!;
      if (p.paper || p.moving || (p.on && Math.hypot(p.x - this.x, p.z - this.z) < L.fade[1])) continue;
      const a = hash01(n, 1887) * Math.PI * 2;
      const d = Math.sqrt(hash01(n, 1888)) * T.reach * 0.55;
      p.x = tree.x + Math.sin(a) * d;
      p.z = tree.z + Math.cos(a) * d;
      p.ground = this.groundAt(p.x, p.z, 0) ?? 0;
      p.y = p.ground + T.from[0] + (T.from[1] - T.from[0]) * hash01(n, 1889);
      p.vx = p.vy = p.vz = 0;
      p.on = p.up = p.moving = true;
      return;
    }
  }

  /** Where a drift lies: against the kerb if one is near. */
  private gather(group: number, cx: number, cz: number, cell: number): void {
    const { L } = this;
    const h = this.heap[group]!;
    h.cell = cell;
    h.x = (cx + hash01(group, 1881)) * L.across;
    h.z = (cz + hash01(group, 1882)) * L.across;
    h.along = null;
    const T = L.tree;
    // Step 193: what comes down near a tree lies under it, spread about; elsewhere there is little.
    let tree: { x: number; z: number } | null = null;
    let least: number = T.draw;
    for (const t of this.trees) {
      const d = Math.hypot(t.x - h.x, t.z - h.z);
      if (d < least) [tree, least] = [t, d];
    }
    h.leaves = tree ? T.under : T.far;
    h.spread = L.spread;
    if (tree) {
      const a = hash01(group * 7919 + cell, 18) * Math.PI * 2;
      const d = Math.sqrt(hash01(group * 7919 + cell, 19)) * T.reach * 0.7;
      h.x = tree.x + Math.sin(a) * d;
      h.z = tree.z + Math.cos(a) * d;
      h.spread = T.spread;
    }
    const y = this.groundAt(h.x, h.z, 0);
    // Most of what is under a tree has not been swept to the kerb yet.
    if (y === null || (tree && hash01(group * 7919 + cell, 20) < T.unswept)) return;
    const first = Math.floor(hash01(group * 7919 + cell, 15) * 8);
    for (let k = 0; k < 8; k++) {
      const a = ((first + k) * Math.PI) / 4;
      const [ax, az] = [Math.sin(a), Math.cos(a)];
      const other = this.groundAt(h.x + ax * L.gutter[0], h.z + az * L.gutter[0], y);
      if (other === null || Math.abs(other - y) < 0.05) continue;
      let [near, far] = [0, L.gutter[0]];
      for (let n = 0; n < 6; n++) {
        const mid = (near + far) / 2;
        if (Math.abs((this.groundAt(h.x + ax * mid, h.z + az * mid, y) ?? y) - y) < 0.05) near = mid;
        else far = mid;
      }
      // On the lower side of it.
      const at = other > y ? near - L.gutter[1] : far + L.gutter[1];
      h.x += ax * at;
      h.z += az * at;
      h.along = a + Math.PI / 2;
      return;
    }
  }

  private lay(i: number, group: number, cell: number): void {
    const { L } = this;
    const p = this.scraps[i]!;
    const r = (salt: number): number => hash01(i * 7919 + cell, salt);
    const drift = hash01(group * 7919 + cell, 11);
    p.cell = cell;
    p.fresh = true;
    const h = this.heap[group]!;
    const [u, v] = [(r(1) + r(2) - 1) * h.spread, (r(16) + r(17) - 1) * (h.along === null ? h.spread : L.gutter[1])];
    const a = h.along ?? 0;
    p.x = h.x + Math.sin(a) * u + Math.cos(a) * v;
    p.z = h.z + Math.cos(a) * u - Math.sin(a) * v;
    const y = this.groundAt(p.x, p.z, 0);
    p.y = p.ground = y ?? 0;
    p.vx = p.vy = p.vz = 0;
    p.up = p.moving = false;
    // Under a tree it is mostly leaves; as much paper everywhere.
    p.paper = r(4) < L.paper;
    p.on = y !== null && r(3) < (0.35 + drift) * (p.paper ? 1 : h.leaves);
    p.stuck = r(5) < L.stuck;
    const kind = p.paper ? L.sheet : L.leaf;
    p.size = (kind.long[0] + (kind.long[1] - kind.long[0]) * r(6)) as number;
    p.yaw = r(7) * Math.PI * 2;
    p.tilt = (r(8) - 0.5) * 0.12;
    p.roll = (r(9) - 0.5) * 0.12;
    this.kind.setXY(i, p.paper ? 1 : 0, r(10));
    this.kind.needsUpdate = true;
    this.c.set(kind.colors[Math.floor(r(12) * kind.colors.length)]!);
    this.mesh.setColorAt(i, this.c);
    this.mesh.instanceColor!.needsUpdate = true;
  }

  private lift(p: Scrap, vx: number, vy: number, vz: number): void {
    p.vx += vx;
    p.vy = Math.max(p.vy, vy);
    p.vz += vz;
    p.up = p.moving = true;
  }

  /** Something going by at (x, z), (vx, vz) m/s, that moves the air `wide` m to each side. */
  stir(x: number, z: number, vx: number, vz: number, wide: number): void {
    const S = this.L.stir;
    const speed = Math.hypot(vx, vz);
    if (speed < S.from || Math.abs(x - this.x) + Math.abs(z - this.z) > this.L.across) return;
    for (let i = 0; i < this.L.most; i++) {
      const p = this.scraps[i]!;
      const [dx, dz] = [p.x - x, p.z - z];
      const d = Math.hypot(dx, dz);
      if (!p.on || d > wide || p.y - p.ground > S.high || (p.stuck && d > wide * 0.3)) continue;
      // In its wake, not before it, and not again while it is on its way up.
      if (dx * vx + dz * vz > 0 || (p.up && p.vy > 0)) continue;
      const k = (1 - d / wide) * (0.6 + 0.8 * hash01(i, 13));
      const out = (S.out * speed * k) / Math.max(0.2, d);
      this.lift(p, vx * S.along * k + dx * out, speed * S.up * k, vz * S.along * k + dz * out);
    }
  }

  end(): void {
    const { L } = this;
    this.about.value.set(this.x, this.z);
    for (let i = 0; i < L.most; i++) {
      const p = this.scraps[i]!;
      if (p.moving) this.move(p, i);
      else if (!p.fresh) continue;
      p.fresh = false;
      this.changed = true;
      const k = p.on ? 1 : 0;
      this.q.setFromEuler(this.e.set(p.tilt, 0, p.roll)).premultiply(this.turn.setFromAxisAngle(UP, p.yaw));
      this.mesh.setMatrixAt(i, this.m.compose(this.p.set(p.x, p.y + L.up, p.z), this.q, this.s.set(p.size * k * (p.paper ? 0.62 : 0.8), p.size * k, p.size * k)));
    }
    if (this.changed) this.mesh.instanceMatrix.needsUpdate = true;
    this.changed = false;
  }

  private move(p: Scrap, i: number): void {
    const { L, dt } = this;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    // The ground only matters near it.
    if (p.y - p.ground < 0.3) p.ground = this.groundAt(p.x, p.z, p.ground) ?? p.ground;
    const slow = Math.exp(-(p.up ? L.drag[0] : L.drag[1]) * dt);
    // In the air it goes with the wind in the end.
    const wind = p.up ? L.tree.wind * (1 - slow) : 0;
    p.vx = p.vx * slow + Math.sin(L.gust.way) * wind;
    p.vz = p.vz * slow - Math.cos(L.gust.way) * wind;
    if (p.up) {
      // Falls no faster than the air lets it, and sideslips as it does.
      p.vy += -L.pull * (1 + p.vy / L.fall) * dt;
      p.y += p.vy * dt;
      const flutter = Math.sin(p.y * 19 + i) * 0.9 * dt;
      p.x += Math.cos(p.yaw) * flutter;
      p.z += Math.sin(p.yaw) * flutter;
      const spin = L.spin * (0.5 + hash01(i, 14)) * dt;
      p.tilt += spin;
      p.roll += spin * 0.6;
      p.yaw += spin * 0.4;
      if (p.y <= p.ground && p.vy <= 0) p.up = false;
    }
    if (!p.up) {
      p.y = p.ground;
      p.vy = 0;
      // Comes to lie on whichever side it landed.
      const flat = Math.exp(-14 * dt);
      p.tilt = Math.round(p.tilt / Math.PI) * Math.PI + (p.tilt - Math.round(p.tilt / Math.PI) * Math.PI) * flat;
      p.roll = Math.round(p.roll / Math.PI) * Math.PI + (p.roll - Math.round(p.roll / Math.PI) * Math.PI) * flat;
      p.moving = Math.hypot(p.vx, p.vz) > 0.02 || Math.abs(Math.sin(p.tilt)) + Math.abs(Math.sin(p.roll)) > 0.04;
    }
  }

  /** Where they all are, for tests. */
  all(): { x: number; y: number; z: number }[] {
    return this.scraps.filter((p) => p.on).map(({ x, y, z }) => ({ x, y, z }));
  }
}
