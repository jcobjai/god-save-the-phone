import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EFFECTS, ITEMS, VERSUS } from '../config';
import { hash01 } from '../map/geom2d';
import type { ItemKind, Items } from '../sim/items';
import type { MovingCoronas } from './Effects';
import { lampLitAll } from './lampMap';
import { applyLook } from './look';

const L = ITEMS.look;
type V3 = readonly [number, number, number];

/** One colour all over, ready to be merged with the rest. */
function tinted(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = out.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(a, 3));
  out.deleteAttribute('uv');
  return out;
}
const box = (w: number, h: number, d: number, [x, y, z]: V3, color: number): THREE.BufferGeometry => tinted(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color);
const tube = (r0: number, r1: number, h: number, [x, y, z]: V3, color: number, sides = 14): THREE.BufferGeometry => tinted(new THREE.CylinderGeometry(r1, r0, h, sides, 1).translate(x, y + h / 2, z), color);
const ball = (rx: number, ry: number, rz: number, [x, y, z]: V3, color: number): THREE.BufferGeometry => tinted(new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz).translate(x, y, z), color);

/** A skin, put down the way they always are: its stalk up, four flaps out. */
function skin(): THREE.BufferGeometry {
  const parts = [tube(0.028, 0.018, 0.07, [0, 0.17, 0], 0x8a6a20, 8), tube(0.02, 0.022, 0.02, [0, 0.235, 0], 0x3a2a14, 8)];
  const steps = 9;
  const across = 4;
  for (let k = 0; k < 4; k++) {
    const pos: number[] = [];
    const col: number[] = [];
    const ripe = new THREE.Color(0xf3c51c);
    const edge = new THREE.Color(0xd9a514);
    const tip = new THREE.Color(0x4a3416);
    const long = 0.3 + 0.05 * ((k * 7) % 3);
    const at = (i: number, j: number): [V3, THREE.Color] => {
      const s = i / steps;
      const w = (0.012 + 0.062 * Math.sin(Math.min(1, s * 1.25 + 0.12) * Math.PI)) * (j / across - 0.5) * 2;
      // Down over the shoulder, out along the ground, and a little up again at the end.
      const y = 0.185 * Math.cos(Math.min(1, s * 1.5) * Math.PI * 0.5) ** 0.8 + 0.012 + 0.05 * Math.max(0, s - 0.72) + 0.018 * (1 - (2 * j / across - 1) ** 2) * Math.sin(s * Math.PI);
      const c = (s > 0.93 ? tip : ripe).clone().lerp(edge, Math.abs(j / across - 0.5) * 1.6);
      return [[w, y, -0.02 - s * long], c];
    };
    for (let i = 0; i < steps; i++)
      for (let j = 0; j < across; j++)
        for (const [a, b] of [[i, j], [i, j + 1], [i + 1, j + 1], [i, j], [i + 1, j + 1], [i + 1, j]] as const) {
          const [p, c] = at(a, b);
          pos.push(...p);
          col.push(c.r, c.g, c.b);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.rotateY((k / 4) * Math.PI * 2 + 0.3);
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeGeometries(parts)!;
}

const SCARLET = 0xa81c24;
const GILT = 0xd8a83c;
const GLOVE = 0xf2efe6;
/** A white glove and a gilt cuff, the wrist at 0, the fingers towards +y, open. The hands are in livery: it is that sort of theft. */
function glove(): THREE.BufferGeometry {
  const parts = [tube(0.075, 0.08, 0.07, [0, -0.1, 0], GILT, 12), tube(0.05, 0.055, 0.05, [0, -0.035, 0], GLOVE, 12), ball(0.075, 0.085, 0.036, [0, 0.075, 0], GLOVE)];
  for (let i = 0; i < 4; i++) {
    const x = -0.054 + i * 0.036;
    const f = new THREE.CapsuleGeometry(0.0175, 0.075 + (i === 1 || i === 2 ? 0.018 : 0), 3, 8).translate(0, 0.055, 0).rotateZ(-(x * 3.2)).rotateX(0.16).translate(x, 0.125, 0);
    parts.push(tinted(f, GLOVE));
  }
  parts.push(tinted(new THREE.CapsuleGeometry(0.02, 0.06, 3, 8).translate(0, 0.045, 0).rotateZ(0.95).translate(-0.06, 0.04, 0.012), GLOVE));
  return mergeGeometries(parts)!;
}
/** A fan of them on a cushion. */
function bouquet(): THREE.BufferGeometry {
  const parts = [ball(0.2, 0.065, 0.16, [0, 0.065, 0], 0x5a1a4a), ball(0.03, 0.03, 0.03, [0.19, 0.06, 0.08], GILT), ball(0.03, 0.03, 0.03, [-0.19, 0.06, 0.08], GILT)];
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.42;
    const arm = mergeGeometries([tube(0.05, 0.062, 0.22, [0, 0, 0], SCARLET, 10), glove().translate(0, 0.32, 0)])!;
    parts.push(arm.rotateZ(-a).translate(Math.sin(a) * 0.05, 0.1, i % 2 ? 0.03 : -0.02));
  }
  return mergeGeometries(parts)!;
}
/** What is seen of a notice on a post: the board's words are `notice`. */
const BOARD = { w: 0.62, h: 0.4, y: 1.12 };
function post(): THREE.BufferGeometry {
  return mergeGeometries([
    tube(0.2, 0.17, 0.05, [0, 0, 0], 0x2a2c30, 20),
    tube(0.024, 0.024, BOARD.y - BOARD.h / 2 - 0.05, [0, 0.04, 0], GILT, 12),
    box(BOARD.w + 0.04, BOARD.h + 0.04, 0.03, [0, BOARD.y, 0], 0x16181c),
    ball(0.035, 0.035, 0.035, [0, BOARD.y + BOARD.h / 2 + 0.05, 0], GILT),
  ])!;
}
/** A loudspeaker of the old sort, on its box. */
function horn(): THREE.BufferGeometry {
  const bell = new THREE.LatheGeometry([[0.022, 0], [0.026, 0.12], [0.045, 0.22], [0.09, 0.31], [0.17, 0.38], [0.205, 0.395], [0.2, 0.405], [0.155, 0.385], [0.08, 0.32], [0.03, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 22);
  return mergeGeometries([
    box(0.36, 0.2, 0.3, [0, 0.1, 0], 0x4a2a18),
    box(0.4, 0.03, 0.34, [0, 0.015, 0], 0x2c180e),
    box(0.4, 0.025, 0.34, [0, 0.21, 0], 0x6a3e22),
    box(0.1, 0.06, 0.01, [0, 0.11, -0.152], GILT),
    tube(0.03, 0.022, 0.1, [0, 0.22, 0.08], GILT, 10),
    tinted(bell.rotateX(-1.05).translate(0, 0.32, 0.08), GILT),
  ])!;
}
/** A paper bag, its top rolled down, and some of what is in it. */
function bag(): THREE.BufferGeometry {
  const parts = [box(0.27, 0.34, 0.17, [0, 0.17, 0], 0xb98f5c), box(0.29, 0.045, 0.19, [0, 0.345, 0], 0xa67d4c), ball(0.12, 0.05, 0.075, [0, 0.36, 0], 0xd8b75e)];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = 0.17 + 0.16 * hash01(i, 5);
    parts.push(tinted(new THREE.OctahedronGeometry(0.012).translate(Math.cos(a) * r, 0.012, Math.sin(a) * r), i % 3 ? 0xe2bd55 : 0x8a5a2a));
  }
  return mergeGeometries(parts)!;
}

function notice(lines: readonly string[], w: number, h: number, paper: string, ink: string, arrow = false): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = paper;
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = ink;
  g.lineWidth = 8;
  g.strokeRect(16, 16, c.width - 32, c.height - 32);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const size = (c.height - 60) / (lines.length + (arrow ? 0.8 : 0));
  lines.forEach((t, i) => {
    let px = size * 0.92;
    do g.font = `600 ${px}px "Gill Sans", "Gill Sans MT", Optima, sans-serif`;
    while (g.measureText(t).width > c.width - 76 && (px -= 4) > 20);
    g.fillText(t, c.width / 2, 34 + size * (i + 0.5));
  });
  if (arrow) {
    const y = c.height - 30 - size * 0.42;
    // Down: it is read from both sides, and either of the others would be wrong from one of them.
    g.beginPath();
    g.moveTo(c.width / 2 - 46, y - 26);
    g.lineTo(c.width / 2 + 46, y - 26);
    g.lineTo(c.width / 2, y + 26);
    g.fill();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return applyLook(new THREE.MeshStandardMaterial({ map, roughness: 0.6 }));
}

/** A pigeon, half as big again as they come, its feet at 0, facing -z; and one wing, hinged at 0, out to +x. */
function pigeon(): THREE.BufferGeometry {
  return mergeGeometries([
    ball(0.07, 0.07, 0.135, [0, 0.12, 0], 0x7d858f),
    ball(0.046, 0.075, 0.05, [0, 0.185, -0.105], 0x4d6a62),
    ball(0.04, 0.04, 0.044, [0, 0.255, -0.125], 0x59626e),
    tinted(new THREE.ConeGeometry(0.013, 0.05, 6).rotateX(-Math.PI / 2).translate(0, 0.25, -0.185), 0x2c2c30),
    box(0.075, 0.012, 0.13, [0, 0.125, 0.18], 0x4a5058),
    box(0.012, 0.06, 0.012, [0.025, 0.03, 0], 0xc0525a),
    box(0.012, 0.06, 0.012, [-0.025, 0.03, 0], 0xc0525a),
  ])!;
}
function wing(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  const p: V3[] = [[0, 0, -0.07], [0.17, 0.01, -0.09], [0.3, 0, -0.02], [0.19, 0, 0.07], [0, 0, 0.09]];
  g.setAttribute('position', new THREE.Float32BufferAttribute([[0, 1, 4], [1, 3, 4], [1, 2, 3]].flat().flatMap((i) => [...p[i]!]), 3));
  g.computeVertexNormals();
  return tinted(g, 0x9aa2ab);
}

/** VERSUS (D-045). Red leather, a proud white seam. */
function cricketBall(): THREE.BufferGeometry {
  const y = 0.1;
  const seam = (r: number): THREE.BufferGeometry => tinted(new THREE.TorusGeometry(r, 0.0035, 5, 28).rotateX(Math.PI / 2), 0xf2ead8);
  return mergeGeometries([ball(0.1, 0.1, 0.1, [0, y, 0], 0x9e1420), ...[-0.012, 0, 0.012].map((h) => seam(Math.sqrt(0.101 ** 2 - h * h)).translate(0, h, 0).rotateZ(0.5).translate(0, y, 0))])!;
}
/** A can with a trumpet on it. */
function airHorn(): THREE.BufferGeometry {
  const trumpet = new THREE.LatheGeometry([[0.018, 0], [0.022, 0.1], [0.04, 0.17], [0.085, 0.23], [0.092, 0.235], [0.03, 0.15]].map(([x, h]) => new THREE.Vector2(x, h)), 20);
  return mergeGeometries([
    tube(0.075, 0.075, 0.24, [0, 0, 0], 0xf4f4f0, 18),
    tube(0.076, 0.076, 0.08, [0, 0.07, 0], 0x1c3f94, 18),
    tube(0.075, 0.035, 0.035, [0, 0.24, 0], 0xb9bec4, 18),
    box(0.06, 0.06, 0.08, [0, 0.3, 0], 0xc22026),
    tinted(trumpet.rotateX(-Math.PI / 2).translate(0, 0.3, -0.03).rotateY(Math.PI), 0xc22026),
  ])!;
}
/** Hung as if somebody were in it: open at the front, two bands round and one over each shoulder. */
function waistcoat(): THREE.BufferGeometry {
  const [lime, band, dark] = [0xd6ff1f, 0xe8ecef, 0x7e9a10];
  const parts = [box(0.42, 0.5, 0.03, [0, 0.3, -0.11], lime), box(0.36, 0.02, 0.2, [0, 0.055, 0], dark)];
  for (const s of [-1, 1]) {
    parts.push(
      box(0.17, 0.5, 0.03, [s * 0.125, 0.3, 0.11], lime),
      box(0.03, 0.34, 0.22, [s * 0.21, 0.22, 0], lime),
      box(0.12, 0.03, 0.25, [s * 0.14, 0.555, 0], lime),
      box(0.05, 0.036, 0.256, [s * 0.14, 0.556, 0], band),
      box(0.05, 0.31, 0.006, [s * 0.14, 0.4, 0.128], band),
      box(0.05, 0.31, 0.006, [s * 0.14, 0.4, -0.128], band),
    );
    for (const y of [0.12, 0.24]) parts.push(box(0.174, 0.05, 0.036, [s * 0.125, y, 0.11], band), box(0.036, 0.05, 0.226, [s * 0.21, y, 0], band));
  }
  for (const y of [0.12, 0.24]) parts.push(box(0.426, 0.05, 0.036, [0, y, -0.11], band));
  return mergeGeometries(parts)!;
}
/** The usual pigeon, wings out, in a postman's cap and with a bag. */
function carrier(): THREE.BufferGeometry {
  const [left, right] = [wing().rotateY(Math.PI), wing()];
  return mergeGeometries([
    pigeon(),
    right.rotateZ(0.35).translate(0.05, 0.16, 0),
    left.rotateZ(-0.35).translate(-0.05, 0.16, 0),
    box(0.1, 0.08, 0.05, [0, 0.03, -0.02], 0x8a5a2a),
    box(0.104, 0.035, 0.054, [0, 0.06, -0.02], 0x6e4520),
    tube(0.046, 0.05, 0.03, [0, 0.285, -0.12], 0x16244a, 12),
    box(0.07, 0.008, 0.05, [0, 0.288, -0.165], 0x10131c),
  ])!;
}

interface Kind {
  meshes: THREE.InstancedMesh[];
  /** Larger than life, lying about and in use; how high it floats. */
  found: number;
  used: number;
}

const ARM_PARTS = 9;
const ARMS = ITEMS.hands.most + L.arms.least;
const ease = (k: number): number => k * k * (3 - 2 * k);

/** What of the items is to be seen lying about. */
export interface ItemsShown extends Pick<Items, 'spots' | 'skins' | 'line' | 'flock'> {
  /** VERSUS (D-045): on their way; `full`: with phones. And who is in a vest. */
  balls?: readonly { x: number; z: number; heading: number }[];
  birds?: readonly { x: number; z: number; heading: number; full: boolean }[];
  vests?: readonly { x: number; z: number }[];
}

/** ITEMS (D-036): what lies in the road, what has been put down, the arms, and the birds. View only. */
export class ItemView {
  readonly root = new THREE.Group();
  private readonly kinds: Record<ItemKind, Kind>;
  private readonly n: Record<ItemKind, number> = { banana: 0, hands: 0, queue: 0, stand: 0, feed: 0, ball: 0, horn: 0, vest: 0, bird: 0 };
  private readonly all: readonly ItemKind[];
  /** The sound of a horn going out over the road, and how long ago it was let off (-1: it was not). */
  private readonly wave: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private waveT = -1;
  private readonly sleeves: THREE.InstancedMesh;
  private readonly gloves: THREE.InstancedMesh;
  private readonly birds: THREE.InstancedMesh;
  private readonly wings: THREE.InstancedMesh;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();
  private readonly c = new THREE.Vector3();
  private readonly d = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private time = 0;
  /** Seconds since the arms went out (-1: they have not), and where to. */
  private armT = -1;
  private reach: readonly { x: number; z: number }[] = [];
  /** Seconds the birds have been here, and since they were told to go. */
  private flockT = 0;
  private flockAt = { x: 0, z: 0, y: 0 };
  /** How high the ground is where each of those eating has settled. */
  private readonly floor = new Float32Array(L.birds);
  private leaving = -1;

  constructor(
    most: number,
    private readonly coronas: MovingCoronas,
  ) {
    const plain = applyLook(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }));
    const make = (g: THREE.BufferGeometry, material: THREE.Material, count: number): THREE.InstancedMesh => {
      const m = new THREE.InstancedMesh(g, material, count);
      m.frustumCulled = false;
      m.castShadow = true;
      m.count = 0;
      this.root.add(m);
      return m;
    };
    const kind = (g: THREE.BufferGeometry, found: number, used: number, words?: [THREE.BufferGeometry, THREE.Material]): Kind => ({ meshes: [make(g, plain, most + 8), ...(words ? [make(words[0], words[1], most + 8)] : [])], found, used });
    const face = (w: number, h: number, y: number, z: number): THREE.BufferGeometry =>
      mergeGeometries([new THREE.PlaneGeometry(w, h).translate(0, y, z), new THREE.PlaneGeometry(w, h).rotateY(Math.PI).translate(0, y, -z)])!;
    this.kinds = {
      banana: kind(skin(), 2, 1.5),
      hands: kind(bouquet(), 1.35, 1),
      queue: kind(post(), 0.75, 1.35, [face(BOARD.w, BOARD.h, BOARD.y, 0.0165), notice(['QUEUE', 'HERE'], BOARD.w, BOARD.h, '#16244a', '#f2e6c4', true)]),
      stand: kind(horn(), 1.5, 1),
      feed: kind(bag(), 1.7, 1, [face(0.24, 0.2, 0.18, 0.0865), notice(['PIGEON', 'FEED'], 0.24, 0.2, '#efe3c6', '#5a2418')]),
      ball: kind(cricketBall(), 3.4, 2.4),
      horn: kind(airHorn(), 1.9, 1),
      vest: kind(waistcoat(), 1.25, 1),
      bird: kind(carrier(), 2, 2.2),
    };
    this.all = Object.keys(this.kinds) as ItemKind[];
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), applyLook(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    this.wave.visible = false;
    this.root.add(this.wave);
    this.sleeves = make(tinted(new THREE.CylinderGeometry(1, 1, 1, 10, 1), SCARLET), plain, ARMS * ARM_PARTS);
    this.gloves = make(glove(), plain, ARMS);
    this.birds = make(pigeon(), plain, L.birds);
    this.wings = make(wing(), plain, L.birds * 2);
    this.root.name = 'items';
    lampLitAll(this.root);
  }

  /** One of them on its own, for its picture. */
  model(kind: ItemKind): THREE.Group {
    const g = new THREE.Group();
    for (const m of this.kinds[kind].meshes) g.add(new THREE.Mesh(m.geometry, m.material));
    return g;
  }

  /** Out they come: one to each phone. */
  arms(at: readonly { x: number; z: number }[]): void {
    this.reach = at;
    this.armT = 0;
  }

  /** A horn has gone off here. */
  blast(x: number, z: number): void {
    this.wave.position.set(x, 0, z);
    this.waveT = 0;
  }

  private drawWave(dt: number, ground: (x: number, z: number) => number): void {
    if (this.waveT < 0) return;
    this.waveT += dt;
    const k = this.waveT / L.wave;
    this.wave.visible = k < 1;
    if (k >= 1) this.waveT = -1;
    this.wave.position.y = ground(this.wave.position.x, this.wave.position.z) + 0.25;
    this.wave.scale.setScalar(Math.max(0.01, VERSUS.items.horn.reach * (1 - (1 - k) ** 2)));
    this.wave.material.opacity = 0.85 * Math.max(0, 1 - k);
  }

  /** `x, y, z, heading`: the rider. `ground`: how high it is at a place. */
  update(items: ItemsShown, frameDt: number, x: number, y: number, z: number, heading: number, ground: (x: number, z: number) => number): void {
    this.time += frameDt;
    for (const k of this.all) this.n[k] = 0;
    for (const p of items.spots) {
      if (p.wait > 0 || (p.x - x) ** 2 + (p.z - z) ** 2 > L.range ** 2) continue;
      const k = this.kinds[p.kind];
      const rise = 0.28 + Math.sin(this.time * 2.4 + p.x) * 0.08;
      this.put(p.kind, p.x, rise, p.z, this.time * 1.5 + p.z, k.found);
      this.coronas.add(p.x, rise + 0.35, p.z, L.glow, EFFECTS.corona.tail * 1.25, 0, 0);
    }
    for (const p of items.skins) this.put('banana', p.x, ground(p.x, p.z), p.z, p.x * 7, this.kinds.banana.used);
    if (items.line) this.put('queue', items.line.x, ground(items.line.x, items.line.z), items.line.z, -items.line.heading, this.kinds.queue.used);
    for (const p of items.balls ?? []) {
      const y = ground(p.x, p.z);
      this.put('ball', p.x, y + 0.25 + Math.abs(Math.sin(this.time * 9)) * 0.35, p.z, this.time * 20, this.kinds.ball.used);
      this.coronas.add(p.x, y + 0.4, p.z, 0xff5a4a, EFFECTS.corona.tail * 1.2, 0, 0);
    }
    for (const p of items.birds ?? []) {
      const y = 3 + Math.sin(this.time * 11) * 0.25;
      this.put('bird', p.x, y, p.z, -p.heading, this.kinds.bird.used);
      this.coronas.add(p.x, y + 0.3, p.z, p.full ? L.glow : 0xffffff, EFFECTS.corona.tail * 1.6, 0, 0);
    }
    for (const p of items.vests ?? []) this.coronas.add(p.x, ground(p.x, p.z) + 1.1, p.z, VERSUS.items.vest.color, EFFECTS.corona.tail * (3.2 + 0.6 * Math.sin(this.time * 8)), 0, 0);
    this.drawWave(frameDt, ground);
    for (const k of this.all)
      for (const m of this.kinds[k].meshes) {
        this.shown(m, this.n[k]);
      }
    this.drawArms(frameDt, x, y, z, heading);
    this.drawBirds(items, frameDt, ground);
  }

  /** So many of them this frame; none at all costs nothing. */
  private shown(m: THREE.InstancedMesh, n: number): void {
    m.count = n;
    m.visible = n > 0;
    if (n > 0) m.instanceMatrix.needsUpdate = true;
  }

  private put(kind: ItemKind, x: number, y: number, z: number, turn: number, scale: number): void {
    const { meshes } = this.kinds[kind];
    if (this.n[kind] >= meshes[0]!.instanceMatrix.count) return;
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(0, turn, 0)), this.s.setScalar(scale));
    for (const m of meshes) m.setMatrixAt(this.n[kind], this.m);
    this.n[kind]++;
  }

  /** From between the shoulders, up and over, to each phone and back with it. Those with no phone to go to wave. */
  private drawArms(dt: number, x: number, y: number, z: number, heading: number): void {
    const A = L.arms;
    let n = 0;
    let parts = 0;
    if (this.armT >= 0) {
      this.armT += dt;
      const t = this.armT;
      if (t > A.out + A.hold + A.back) this.armT = -1;
      const k = ease(Math.min(1, t < A.out ? t / A.out : Math.max(0, 1 - Math.max(0, t - A.out - A.hold) / A.back)));
      const [fx, fz] = [Math.sin(heading), -Math.cos(heading)];
      const total = Math.max(A.least, this.reach.length);
      for (let i = 0; i < total && this.armT >= 0; i++) {
        const fan = ((i + 0.5) / total - 0.5) * Math.PI * 1.15;
        this.a.set(x - fx * 0.12 - fz * Math.sin(fan) * 0.12, y + 1.28 + Math.cos(fan) * 0.06, z - fz * 0.12 + fx * Math.sin(fan) * 0.12);
        const to = this.reach[i];
        if (to) this.c.set(to.x, y + 1.2, to.z);
        else this.c.set(x - fx * 0.35 - fz * Math.sin(fan) * 1.5, y + 1.4 + Math.cos(fan) * 1.35 + Math.sin(t * 16 + i) * 0.06, z - fz * 0.35 + fx * Math.sin(fan) * 1.5);
        this.c.lerpVectors(this.a, this.c, Math.max(0.02, k));
        const long = this.a.distanceTo(this.c);
        // Up out of the back first.
        this.b.lerpVectors(this.a, this.c, 0.4);
        this.b.x += -fx * 0.25 * k - fz * Math.sin(fan) * 0.5 * k;
        this.b.z += -fz * 0.25 * k + fx * Math.sin(fan) * 0.5 * k;
        this.b.y += (to ? 0.35 + long * 0.16 : 0.2) * k;
        this.v.copy(this.a);
        for (let j = 1; j <= ARM_PARTS; j++) {
          const u = j / ARM_PARTS;
          this.d.set(0, 0, 0).addScaledVector(this.a, (1 - u) ** 2).addScaledVector(this.b, 2 * u * (1 - u)).addScaledVector(this.c, u * u);
          const len = this.v.distanceTo(this.d);
          this.s.subVectors(this.d, this.v).normalize();
          this.q.setFromUnitVectors(this.up, this.s);
          const r = 0.062 - 0.012 * u;
          this.v.lerp(this.d, 0.5);
          this.sleeves.setMatrixAt(parts++, this.m.compose(this.v, this.q, this.s.set(r, len * 1.12, r)));
          this.v.copy(this.d);
        }
        this.gloves.setMatrixAt(n++, this.m.compose(this.c, this.q, this.s.setScalar(1.25)));
      }
    }
    this.shown(this.sleeves, parts);
    this.shown(this.gloves, n);
  }

  /** Down out of the sky, some to eat and most to argue; and off again. */
  private drawBirds(items: ItemsShown, dt: number, ground: (x: number, z: number) => number): void {
    const f = items.flock;
    if (f) {
      if (this.leaving >= 0 || this.flockT === 0 || f.x !== this.flockAt.x || f.z !== this.flockAt.z) {
        this.flockT = 0;
        this.flockAt = { x: f.x, z: f.z, y: ground(f.x, f.z) };
        for (let i = 0; i < L.birds; i += 4) {
          const a = hash01(i, 11) * Math.PI * 2;
          const far = ITEMS.feed.radius * (0.25 + hash01(i, 12) * 0.5);
          this.floor[i] = ground(f.x + Math.sin(a) * far, f.z - Math.cos(a) * far);
        }
      }
      this.flockT += dt;
      this.leaving = -1;
    } else if (this.flockT > 0) {
      this.leaving = Math.max(0, this.leaving) + dt;
      this.flockT += dt;
      if (this.leaving > 2) {
        this.flockT = 0;
        this.leaving = -1;
      }
    }
    const here = this.flockT > 0;
    for (let i = 0; here && i < L.birds; i++) {
      const [r0, r1, r2] = [hash01(i, 11), hash01(i, 12), hash01(i, 13)];
      const eats = i % 4 === 0;
      const turn = i % 3 === 0 ? -1 : 1;
      const a = r0 * Math.PI * 2 + (eats ? 0 : turn * this.flockT * (1.1 + r1 * 1.3));
      const wide = ITEMS.feed.radius * (eats ? 0.25 + r1 * 0.5 : 0.25 + r1 * 0.72);
      // In from all sides, each in its own time; and away.
      const come = 1 - ease(Math.min(1, this.flockT / (0.35 + r2 * 0.55)));
      const go = this.leaving >= 0 ? (Math.max(0, this.leaving - r2 * 0.4) / 1.6) ** 1.4 : 0;
      const off = come + go;
      const aloft = eats && off < 0.02 ? 0 : 1;
      const far = wide + off * 22;
      const high = (eats ? 0 : 0.4 + r2 * (L.high - 0.4) + Math.sin(this.flockT * (2 + r0 * 2) + i) * 0.3) + off * 11;
      this.v.set(this.flockAt.x + Math.sin(a) * far, (eats ? this.floor[i]! : this.flockAt.y) + high, this.flockAt.z - Math.cos(a) * far);
      // Nose along its way round, or down at the crumbs.
      const peck = aloft ? 0 : Math.max(0, Math.sin(this.flockT * (5 + r1 * 4) + i * 1.7)) * 0.6;
      const head = off > 0.02 ? (come > 0 ? a + Math.PI : a) : a + (turn * Math.PI) / 2;
      this.q.setFromEuler(this.e.set(aloft ? 0.12 : -peck, -head, aloft ? turn * -0.35 : 0, 'YXZ'));
      this.s.setScalar(1.35);
      this.birds.setMatrixAt(i, this.m.compose(this.v, this.q, this.s));
      const beat = aloft ? Math.sin(this.time * (26 + r0 * 10) + i) * 0.95 : null;
      for (const side of [0, 1]) {
        const w = this.a.set(side ? -0.045 : 0.045, 0.16, -0.01).multiplyScalar(1.35).applyQuaternion(this.q).add(this.v);
        this.wings.setMatrixAt(i * 2 + side, this.m.compose(w, this.wingTurn(side, beat), this.c.copy(this.s).multiplyScalar(aloft ? 1 : 0.72)));
      }
    }
    this.shown(this.birds, here ? L.birds : 0);
    this.shown(this.wings, here ? L.birds * 2 : 0);
  }

  private readonly w = new THREE.Quaternion();
  private readonly flip = new THREE.Quaternion();
  /** `beat`: how far up it is, or null when folded back along the body. */
  private wingTurn(side: number, beat: number | null): THREE.Quaternion {
    // The other wing is the same one turned about, beaten the same way.
    this.w.copy(this.q);
    if (side) this.w.multiply(this.flip.setFromAxisAngle(this.up, Math.PI));
    const back = side ? 1 : -1;
    return this.w.multiply(this.flip.setFromEuler(beat === null ? this.e.set(1.1 * back, 1.45 * back, 0, 'YXZ') : this.e.set(0, 0, beat, 'XYZ')));
  }
}
