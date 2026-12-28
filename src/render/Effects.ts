import * as THREE from 'three';
import { EFFECTS, GFX } from '../config';
import { applyLook, renderSettings } from './look';
import { SIGNAL_OFF, type SignalLit } from './signal';
import { beamLights, lampGain, softDisc } from './softDisc';

const C = EFFECTS.corona;

/** Soft dark ellipses under things that stand or drive on the ground. */
export class Shadows {
  readonly mesh: THREE.InstancedMesh;
  private n = 0;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly e = new THREE.Euler();
  private readonly p = new THREE.Vector3();
  private readonly s = new THREE.Vector3();

  constructor(private readonly capacity: number) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), shadowMaterial(), capacity);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = 'shadows';
  }
  begin(): void {
    this.n = 0;
  }
  /** Half width across, half length along the heading (metres). */
  add(x: number, y: number, z: number, heading: number, halfWidth: number, halfLength: number): void {
    if (this.n >= this.capacity) return;
    this.q.setFromEuler(this.e.set(0, -heading, 0));
    this.mesh.setMatrixAt(this.n++, this.m.compose(this.p.set(x, y + 0.03, z), this.q, this.s.set(halfWidth, 1, halfLength)));
  }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export function shadowMaterial(): THREE.MeshBasicMaterial {
  return applyLook(
    new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: softDisc(), transparent: true, opacity: EFFECTS.shadowOpacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
  );
}

/** Shared by every corona draw: additive camera-facing discs, sized in metres, faded by the haze. */
/** Facing (x, z) of a corona that is seen from all round and flashes. */
export const BLINK = [2, 0] as const;
const BL = EFFECTS.blink;
/** How lit a beacon at (x, z) is with the beat at `phase` (0 to 1): the shaders' `blinkLevel`. */
export function blinkLevel(phase: number, x: number, z: number): number {
  const s = (a: number, b: number, v: number): number => THREE.MathUtils.smoothstep(v, a, b);
  const f = THREE.MathUtils.euclideanModulo(phase + (x + z) / BL.apart, 1);
  return BL.low + (1 - BL.low) * s(0, 0.12, f) * (1 - s(0.5, 0.62, f));
}
export const BLINK_GLSL = /* glsl */ `
uniform float uBlink;
float blinkLevel(vec2 p) {
  float f = fract(uBlink + (p.x + p.y) / ${BL.apart.toFixed(1)});
  return mix(${BL.low.toFixed(2)}, 1.0, smoothstep(0.0, 0.12, f) * (1.0 - smoothstep(0.5, 0.62, f)));
}
`;
/** Once a frame. */
export function advanceBlink(dt: number): void {
  coronaUniforms.uBlink.value = (coronaUniforms.uBlink.value + dt / BL.period) % 1;
}
export const coronaUniforms = {
  /** Where the beat is, 0 to 1. */
  uBlink: { value: 0 },
  uDisc: { value: null as THREE.Texture | null },
  uPixels: { value: 500 },
  /** Night level. */
  uLamps: { value: 0 },
  uFogNear: { value: 100 },
  uFogFar: { value: 400 },
};
let coronaMat: THREE.ShaderMaterial | null = null;
function coronaMaterial(): THREE.ShaderMaterial {
  coronaUniforms.uDisc.value ??= softDisc();
  coronaMat ??= new THREE.ShaderMaterial({
    uniforms: coronaUniforms,
    vertexShader: /* glsl */ `
      attribute vec3 aColor;
      attribute float aSize;
      /** xy: facing (0 = all round, 2 = all round and flashing), z: level by day. */
      attribute vec3 aInfo;
      uniform float uPixels;
      uniform float uLamps;
      uniform float uFogNear;
      uniform float uFogFar;
      varying vec3 vColor;
      ${BLINK_GLSL}
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float d = length(mv.xyz);
        mv.xyz *= max(0.0, 1.0 - ${C.bias.toFixed(2)} / max(d, 0.01));
        gl_Position = projectionMatrix * mv;
        vec3 toCam = normalize(cameraPosition - position);
        float facing = length(aInfo.xy) > 1.5 ? blinkLevel(position.xz) : length(aInfo.xy) > 0.01 ? smoothstep(0.05, 0.75, dot(normalize(aInfo.xy), normalize(toCam.xz + 0.0001))) : 1.0;
        float level = max(uLamps, aInfo.z) * facing;
        level *= 1.0 - smoothstep(uFogNear, uFogFar * 1.1, d) * 0.85;
        // All of the map's are in one: past the haze there are none.
        level *= 1.0 - smoothstep(uFogFar, uFogFar * 1.25, d);
        // Very near, a full-size disc would whiten the frame.
        level *= smoothstep(0.6, 5.0, d);
        vColor = aColor * level * ${C.strength.toFixed(2)};
        gl_PointSize = level < 0.01 ? 0.0 : min(aSize * uPixels / max(d, 0.1), ${C.maxPixels.toFixed(1)});
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uDisc;
      varying vec3 vColor;
      void main() {
        float disc = texture2D(uDisc, gl_PointCoord).g;
        gl_FragColor = vec4(vColor * (disc * disc * 0.8 + pow(disc, 8.0) * 0.9), 1.0);
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  return coronaMat;
}

/** Growing list of fixed coronas. */
export class CoronaSoup {
  private readonly pos: number[] = [];
  private readonly color: number[] = [];
  private readonly size: number[] = [];
  private readonly info: number[] = [];
  private readonly c = new THREE.Color();
  get empty(): boolean {
    return this.size.length === 0;
  }
  add(x: number, y: number, z: number, color: number, size: number, dayLevel = 0, fx = 0, fz = 0): void {
    this.c.set(color);
    this.pos.push(x, y, z);
    this.color.push(this.c.r, this.c.g, this.c.b);
    this.size.push(size);
    this.info.push(fx, fz, dayLevel);
  }
  points(): THREE.Points {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(this.size, 1));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 3));
    g.computeBoundingSphere();
    const p = new THREE.Points(g, coronaMaterial());
    p.renderOrder = 5;
    return p;
  }
}

/**
 * GFX-MAP, step 65: how bright a vehicle's headlamps leave the road at `side` (-1 to 1 across the patch) and `t` of the way
 * out: dark under the bumper, brightest a few metres on, then falling off as it widens. Nothing at the edges.
 */
export function beamLight(side: number, t: number): number {
  if (t <= 0 || t >= 1) return 0;
  const width = 0.24 + 0.2 * t;
  const across = Math.exp(-0.5 * (side / width) ** 2 * 2.2) * Math.max(0, 1 - side ** 4);
  const near = Math.min(1, t / 0.16);
  return across * near * near * (3 - 2 * near) * ((1 - t) ** 2 / (1 + 2.5 * t * t));
}

let beam: THREE.DataTexture | null = null;
function beamPicture(): THREE.DataTexture {
  if (beam) return beam;
  const [w, h] = [32, 64];
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const v = Math.round(255 * beamLight((x / (w - 1)) * 2 - 1, y / (h - 1)));
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  beam = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  beam.magFilter = THREE.LinearFilter;
  beam.minFilter = THREE.LinearMipmapLinearFilter;
  beam.generateMipmaps = true;
  beam.needsUpdate = true;
  return beam;
}

/** The patch of road each moving vehicle's headlamps light, at night: one draw for all of them, as the lamps' own pools. */
export class Beams {
  readonly mesh: THREE.InstancedMesh;
  private readonly material: THREE.MeshBasicMaterial;
  private n = 0;
  private readonly m = new THREE.Matrix4();
  private readonly t = new THREE.Matrix4();
  private readonly color = new THREE.Color();

  constructor(private readonly capacity: number) {
    this.material = beamLights(beamPicture());
    // One metre by one, from the bumper (z 0) forward (-z); v runs outward.
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), this.material, capacity);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.name = 'beams';
    this.mesh.setColorAt(0, this.color.set(0xffffff));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
  }
  begin(): void {
    this.n = 0;
  }
  add(x: number, y: number, z: number, heading: number, length: number, width: number): void {
    const B = EFFECTS.beam;
    this.put(x, y, z, heading, length, width + B.spread, B.length, B.color, 1);
  }
  /** The rider's: longer, wider and much weaker, for the lamp itself lights the road as well (step 165). */
  rider(x: number, y: number, z: number, heading: number): void {
    const R = EFFECTS.beam.rider;
    this.put(x, y, z, heading, R.ahead * 2, R.wide, R.far, EFFECTS.beam.color, R.level);
  }
  /** Step 127: what the tail lamps of the same vehicle redden of the road behind it. */
  tail(x: number, y: number, z: number, heading: number, length: number, width: number, brake: boolean): void {
    const T = EFFECTS.beam.tail;
    this.put(x, y, z, heading + Math.PI, length, width + T.spread, T.length, EFFECTS.colors.tail, brake ? T.brake : T.level);
  }
  /** One patch, `wide` by `far` m, from the end of a vehicle `length` m long. */
  private put(x: number, y: number, z: number, heading: number, length: number, wide: number, far: number, color: number, level: number): void {
    if (this.n >= this.capacity) return;
    this.m.makeTranslation(x, y + 0.04, z).multiply(this.t.makeRotationY(-heading)).multiply(this.t.makeTranslation(0, 0, -length / 2)).multiply(this.t.makeScale(wide, 1, far));
    this.mesh.setMatrixAt(this.n, this.m);
    this.mesh.setColorAt(this.n++, this.color.set(color).multiplyScalar(level));
  }
  end(): void {
    const night = coronaUniforms.uLamps.value;
    this.material.opacity = lampGain(night, EFFECTS.beam.gain);
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0 && night > 0.02;
    if (!this.mesh.visible) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** Coronas that move: rewritten every frame. */
export class MovingCoronas {
  readonly points: THREE.Points;
  private readonly g = new THREE.BufferGeometry();
  private readonly attr: Record<'position' | 'aColor' | 'aSize' | 'aInfo', THREE.BufferAttribute>;
  private n = 0;
  private byDay = false;
  private readonly c = new THREE.Color();

  constructor(private readonly capacity: number, readonly beams: Beams | null = null) {
    const make = (k: number): THREE.BufferAttribute => new THREE.BufferAttribute(new Float32Array(capacity * k), k).setUsage(THREE.DynamicDrawUsage);
    this.attr = { position: make(3), aColor: make(3), aSize: make(1), aInfo: make(3) };
    for (const [k, a] of Object.entries(this.attr)) this.g.setAttribute(k, a);
    this.points = new THREE.Points(this.g, coronaMaterial());
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.points.name = 'moving_coronas';
  }
  begin(): void {
    this.n = 0;
    this.byDay = false;
    this.beams?.begin();
  }
  /** `day`: how much of it there is by day. */
  add(x: number, y: number, z: number, color: number, size: number, fx: number, fz: number, day = 0): void {
    if (this.n >= this.capacity) return;
    if (day > 0) this.byDay = true;
    const i = this.n++;
    this.c.set(color);
    this.attr.position.setXYZ(i, x, y, z);
    this.attr.aColor.setXYZ(i, this.c.r, this.c.g, this.c.b);
    this.attr.aSize.setX(i, size);
    this.attr.aInfo.setXYZ(i, fx, fz, day);
  }
  /** A tail lamp facing (fx, fz), wider while the brakes are on. */
  tail(x: number, y: number, z: number, fx: number, fz: number, brake: boolean, size = 1): void {
    this.add(x, y, z, EFFECTS.colors.tail, C.tail * size * (brake ? GFX.brake.glow : 1), fx, fz);
  }
  /** The player's lamp, at `head`: its glow, and what it lights of the road at `ground`. */
  rider(head: { x: number; y: number; z: number }, ground: number, heading: number, glow: number): void {
    this.add(head.x, head.y, head.z, EFFECTS.colors.head, C.head * glow, Math.sin(heading), -Math.cos(heading));
    this.beams?.rider(head.x, ground, head.z, heading);
  }
  /** Both ends of a road vehicle: white in front, red behind. */
  vehicle(x: number, y: number, z: number, heading: number, length: number, width: number, lampHeight: number, brake = false, signal: SignalLit = SIGNAL_OFF): void {
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    const E = EFFECTS.colors;
    this.beams?.add(x, y, z, heading, length, width);
    this.beams?.tail(x, y, z, heading, length, width, brake);
    for (const s of [-0.36, 0.36]) {
      const ox = Math.cos(heading) * s * width;
      const oz = Math.sin(heading) * s * width;
      this.add(x + (fx * length) / 2 + ox, y + lampHeight, z + (fz * length) / 2 + oz, E.head, C.head, fx, fz);
      this.tail(x - (fx * length) / 2 + ox, y + lampHeight, z - (fz * length) / 2 + oz, -fx, -fz, brake);
      if (!signal[s < 0 ? 0 : 1]) continue;
      // A little outside the white and the red.
      const S = GFX.signal;
      for (const end of [1, -1]) this.add(x + (fx * end * length) / 2 + ox * 1.25, y + lampHeight, z + (fz * end * length) / 2 + oz * 1.25, S.color, C.tail * S.glow, fx * end, fz * end);
    }
  }
  end(): void {
    this.beams?.end();
    this.g.setDrawRange(0, this.n);
    this.points.visible = this.n > 0 && (this.byDay || coronaUniforms.uLamps.value > 0.02);
    for (const a of Object.values(this.attr)) a.needsUpdate = true;
  }
}

/**
 * Optional light trails (debug toggle, off by default): a short additive ribbon behind each tracked lamp.
 * Never a full-frame blur.
 */
export class Trails {
  readonly mesh: THREE.Mesh;
  private readonly history: { x: number; y: number; z: number; age: number }[][];
  private readonly pos: THREE.BufferAttribute;
  private readonly col: THREE.BufferAttribute;
  private readonly tint: THREE.Color[];

  constructor(colors: readonly number[]) {
    const P = EFFECTS.trail.points;
    const verts = colors.length * (P - 1) * 6;
    this.pos = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.col = new THREE.BufferAttribute(new Float32Array(verts * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.pos);
    g.setAttribute('color', this.col);
    this.mesh = new THREE.Mesh(g, applyLook(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.name = 'trails';
    this.history = colors.map(() => []);
    this.tint = colors.map((c) => new THREE.Color(c));
  }

  /** `heads[i]` is where lamp i is now. */
  update(dt: number, heads: readonly { x: number; y: number; z: number }[], level: number): void {
    const on = renderSettings.trails && level > 0.02;
    this.mesh.visible = on;
    if (!on) {
      for (const h of this.history) h.length = 0;
      return;
    }
    const T = EFFECTS.trail;
    let v = 0;
    this.history.forEach((h, i) => {
      for (const p of h) p.age += dt;
      h.unshift({ ...heads[i]!, age: 0 });
      while (h.length > T.points || (h.length > 0 && h[h.length - 1]!.age > T.seconds)) h.pop();
      const c = this.tint[i]!;
      for (let k = 0; k + 1 < T.points; k++) {
        const a = h[k];
        const b = h[k + 1];
        const jump = a && b ? Math.hypot(a.x - b.x, a.z - b.z) : 0;
        const ka = a && b && jump < 6 ? (1 - a.age / T.seconds) * T.opacity * level : 0;
        const kb = a && b && jump < 6 ? (1 - b.age / T.seconds) * T.opacity * level : 0;
        const A = a ?? { x: 0, y: -9, z: 0 };
        const B = b ?? A;
        const w = T.width / 2;
        const quad = [[A, -w, ka], [A, w, ka], [B, w, kb], [A, -w, ka], [B, w, kb], [B, -w, kb]] as const;
        for (const [p, o, l] of quad) {
          this.pos.setXYZ(v, p.x, p.y + o, p.z);
          this.col.setXYZ(v, c.r * l, c.g * l, c.b * l);
          v++;
        }
      }
    });
    this.pos.needsUpdate = this.col.needsUpdate = true;
  }
}
