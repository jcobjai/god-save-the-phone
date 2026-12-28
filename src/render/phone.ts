import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PED_MODEL } from '../config';
import { applyLook } from './look';

/**
 * GFX-MAP, step 177: a phone, of no maker: a slim slab with round corners, glass in front, three lenses in a pill on the back. Upright,
 * its middle at 0, its screen towards +z. What is on the screen is drawn pale, so the colour that says what it is worth (green, blue,
 * gold) still fills it.
 */
const { x: W, y: H } = PED_MODEL.phoneSize;
const DEEP = 0.0095;
const ROUND = 0.015;
/** What can be on: messages, a map, a feed, the camera. */
export const APPS = 4;
export const CAMERA_APP = 3;

function slab(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const [x, y] = [w / 2, h / 2];
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r);
  s.lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r);
  s.lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}
function shaded(g: THREE.BufferGeometry, v: number): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  out.setAttribute('color', new THREE.BufferAttribute(new Float32Array(out.getAttribute('position').count * 3).fill(v), 3));
  out.deleteAttribute('uv');
  return out;
}

export function phoneBody(): THREE.BufferGeometry {
  const b = 0.0018;
  const parts = [
    shaded(new THREE.ExtrudeGeometry(slab(W - b * 2, H - b * 2, ROUND - b), { depth: DEEP - b * 2, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, -DEEP / 2 + b), 1),
    shaded(new THREE.ShapeGeometry(slab(W - b * 2, H - b * 2, ROUND - b), 3).translate(0, 0, DEEP / 2 + 0.0002), 0.015),
    shaded(new THREE.ExtrudeGeometry(slab(W * 0.8, 0.026, 0.0125), { depth: 0.0018, bevelEnabled: false, curveSegments: 3 }).translate(0, H / 2 - 0.024, -DEEP / 2 - 0.0018), 0.75),
    shaded(new THREE.BoxGeometry(0.0012, 0.02, 0.004).translate(W / 2 + 0.0001, 0.03, 0), 0.6),
  ];
  for (const i of [-1, 0, 1]) parts.push(shaded(new THREE.CylinderGeometry(0.0082, 0.0088, 0.0018, 10, 1).rotateX(-Math.PI / 2).translate(i * 0.0225, H / 2 - 0.024, -DEEP / 2 - 0.0027), 0.03));
  return mergeGeometries(parts)!;
}

/** The lit part, its picture that of `app`. */
export function phoneScreen(app: number): THREE.BufferGeometry {
  const [w, h] = [W - 0.007, H - 0.007];
  const g = new THREE.ShapeGeometry(slab(w, h, ROUND - 0.003), 3).translate(0, 0, DEEP / 2 + 0.0005);
  const p = g.getAttribute('position');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < p.count; i++) uv.setXY(i, (app + p.getX(i) / w + 0.5) / APPS, p.getY(i) / h + 0.5);
  return g;
}

let sheet: THREE.Texture | null = null;
function screens(): THREE.Texture | null {
  if (sheet || typeof document === 'undefined') return sheet;
  const [w, h] = [256, 480];
  const c = document.createElement('canvas');
  c.width = w * APPS;
  c.height = h;
  const g = c.getContext('2d')!;
  const bar = (x: number, y: number, bw: number, bh: number, tone: string, r = 8): void => {
    g.fillStyle = tone;
    g.beginPath();
    g.roundRect(x, y, bw, bh, r);
    g.fill();
  };
  const on = (app: number, draw: () => void): void => {
    g.save();
    g.beginPath();
    g.rect(app * w, 0, w, h);
    g.clip();
    g.translate(app * w, 0);
    draw();
    // The clock, the charge, the hole its other eye looks through.
    const ink = app === CAMERA_APP ? '#ffffff' : '#30343a';
    g.fillStyle = ink;
    g.font = 'bold 17px sans-serif';
    g.textBaseline = 'middle';
    g.fillText('12:07', 26, 24);
    bar(202, 17, 26, 13, ink, 4);
    bar(96, 13, 64, 21, '#05070a', 11);
    bar(84, h - 13, 88, 5, ink, 3);
    g.restore();
  };
  on(0, () => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    bar(0, 0, w, 88, '#d4d8dc', 0);
    bar(106, 44, 34, 34, '#7d858d', 17);
    let y = 104;
    for (const [mine, bw, lines] of [[0, 150, 2], [1, 120, 1], [0, 176, 3], [1, 164, 2], [1, 84, 1], [0, 130, 1]] as const) {
      const bh = 18 + lines * 15;
      bar(mine ? w - 14 - bw : 14, y, bw, bh, mine ? '#5f6870' : '#c9ced3', 15);
      for (let i = 0; i < lines; i++) bar((mine ? w - 14 - bw : 14) + 13, y + 13 + i * 15, (bw - 26) * (i === lines - 1 ? 0.6 : 1), 6, mine ? '#ffffff' : '#747c84', 3);
      y += bh + 10;
    }
    bar(14, h - 58, w - 28, 32, '#dfe3e6', 16);
  });
  on(1, () => {
    g.fillStyle = '#e6e9ea';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff';
    for (const [a, lw] of [[[-20, 130, 280, 190], 20], [[60, 0, 120, 480], 16], [[-20, 330, 280, 270], 12], [[190, 0, 210, 480], 10], [[0, 240, 256, 226], 9]] as const) {
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(a[0], a[1]);
      g.lineTo(a[2], a[3]);
      g.stroke();
    }
    bar(130, 60, 48, 60, '#b9c6b9', 6);
    g.strokeStyle = '#4b545c';
    g.lineWidth = 9;
    g.lineJoin = 'round';
    g.beginPath();
    for (const [x, y] of [[106, 372], [94, 300], [86, 232], [78, 158], [168, 175]] as const) g.lineTo(x, y);
    g.stroke();
    bar(92, 358, 28, 28, '#1f252b', 14);
    bar(12, 46, w - 24, 44, '#ffffff', 14);
    bar(28, 64, 120, 8, '#747c84', 4);
    bar(0, 404, w, 90, '#ffffff', 18);
    bar(22, 424, 96, 13, '#3a4148', 5);
    bar(168, 420, 66, 30, '#5f6870', 15);
  });
  on(2, () => {
    g.fillStyle = '#f6f7f8';
    g.fillRect(0, 0, w, h);
    for (const [y, a, b] of [[54, '#aeb8c0', '#6b757d'], [282, '#c2b8a8', '#7d7468']] as const) {
      bar(14, y, 30, 30, '#8a939b', 15);
      bar(52, y + 10, 92, 9, '#565e66', 4);
      const sky = g.createLinearGradient(0, y + 38, 0, y + 184);
      sky.addColorStop(0, '#f2f4f6');
      sky.addColorStop(0.55, a);
      sky.addColorStop(1, b);
      g.fillStyle = sky;
      g.fillRect(0, y + 38, w, 150);
      // A palace, or a dinner, from here.
      for (let i = 0; i < 7; i++) bar(18 + i * 32, y + 118 - (i % 3) * 14, 26, 70 + (i % 3) * 14, '#4c545c', 2);
      for (let i = 0; i < 3; i++) bar(14 + i * 30, y + 198, 18, 16, '#70787f', 8);
    }
  });
  on(CAMERA_APP, () => {
    const sky = g.createLinearGradient(0, 0, w, 0);
    sky.addColorStop(0, '#565d63');
    sky.addColorStop(0.45, '#99a2a8');
    sky.addColorStop(1, '#dfe6ea');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) bar(70, 20 + i * 52, 90 + (i % 4) * 18, 44, i % 2 ? '#6d747a' : '#838b91', 2);
    bar(60, 206, 60, 26, '#2c3136', 12);
    bar(0, 0, 44, h, '#0b0d10', 0);
    bar(10, h / 2 - 13, 26, 26, '#ffffff', 13);
    bar(15, h / 2 - 8, 16, 16, '#d02020', 4);
  });
  sheet = new THREE.CanvasTexture(c);
  sheet.colorSpace = THREE.SRGBColorSpace;
  sheet.anisotropy = 4;
  return sheet;
}

export const phoneCase = (color = 0xffffff): THREE.MeshStandardMaterial => applyLook(new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: 0.32, metalness: 0.15 }));

/** The light of a screen. `many`: each of an instanced mesh shows what its `aApp` says. */
export function phoneGlow(color: number, many = false): THREE.MeshBasicMaterial {
  const m = applyLook(new THREE.MeshBasicMaterial({ color, map: screens() }));
  if (!many) return m;
  const before = m.onBeforeCompile;
  const key = m.customProgramCacheKey();
  m.onBeforeCompile = (shader, renderer) => {
    before.call(m, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aApp;').replace('#include <uv_vertex>', `#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv.x += aApp / ${APPS.toFixed(1)};\n#endif`);
  };
  m.customProgramCacheKey = () => `${key}-app`;
  return m;
}

/** What phones are cased in. */
export const CASES: readonly number[] = [0x14161a, 0x23272d, 0xd9dcde, 0x2c3f5e, 0x9a2f3c, 0xc9a9a0, 0x37553f, 0x14161a, 0x8d7fb0, 0xe0c060];

/** One by itself, its screen in `glow`. */
export function onePhone(glow: THREE.Material, color = CASES[0]!): THREE.Mesh {
  const body = new THREE.Mesh(phoneBody(), phoneCase(color));
  body.add(new THREE.Mesh(phoneScreen(0), glow));
  return body;
}
