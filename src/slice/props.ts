import { DROP_MODELS } from './drops';
import { HIRE_MODELS } from './hireBikes';
import { KERB_MODELS, paintBay, paintNo } from './kerbThings';
import { PEDICAB_MODELS } from './pedicab';
import { STAND_MODELS } from './stands';
import { BLINK_GLSL, coronaUniforms } from '../render/Effects';
import * as THREE from 'three';
import { BAKE, CUTS, DISSOLVE, EDGE, GFX, LIGHTS, PEOPLE_STREET, RIDE_SIGN } from '../config';
import { PARKED } from '../render/parked';
import { away } from '../map/putAway';
import { LENS_CLEAR, dissolvable } from '../render/dissolve';
import { lampLit } from '../render/lampMap';
import type { Cut } from '../map/cuts';
import type { NavProp } from '../map/types';
import { Kit, type V3 } from './kit';
import { panel } from './slice';
import { worksHeap, worksTent } from './works';
import { FINE_PROPS, fineBand, hideRadius, plantingOf } from './fineList';
import { FINGERS, PLANTER, fingerpost, planter, sack } from './furniture';
import { LOCKED, lockedBike } from './locked';
import { SAYS } from '../map/chalkBoards';
import { aBoard, bollard, cafeSet } from './street';
import { Rng } from '../core/rng';
import { LOW_STONE, railEnd, railPanel } from './railings';
import { tree, treeFoot, treeKind, treeRise, treeScale } from './tree';

/** The trees' model names, one a kind: the first is plain `tree`. */
const TREE = (kind: number): string => (kind ? `tree${kind}` : 'tree');

/**
 * Street furniture to the same standard as the buildings (Leo, 2 Dec: "the props on street ... are still low polygon").
 * Each kind is modelled once and drawn instanced for everything near the camera; the merged low models in Dressing are
 * hidden inside the same radius, so the two never show together. Models face -z (the road), as the low ones do.
 */

const NAV_KERB = BAKE.kerbHeight;
const CUT_WORDS = { through: 'CUT THROUGH', mews: 'QUIET MEWS' } as const;
const CUT_SIGNS = ['cut_sign_through', 'cut_sign_through_out', 'cut_sign_mews', 'cut_sign_mews_out'] as const;
const EDGE_SIDES = ['west', 'east', 'north', 'south'] as const;
const RED = 0xb3201b;
const BLACK = 0x15181a;
const GREY = 0x6f7478;

/** Cheap stable 0..1 hash: the same one Dressing turns props with, so a heading-less prop faces the same way in both. */
const hash = (i: number): number => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** A lit or painted face, made once per name. */
export function face(mats: Map<string, THREE.Material>, key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, glows = 0): string {
  if (mats.has(key)) return key;
  const map = panel(w, h, draw);
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.45, side: THREE.DoubleSide, envMapIntensity: 0.4, vertexColors: true });
  if (glows > 0) {
    mat.emissive.set(0xffffff);
    mat.emissiveMap = map;
    mat.emissiveIntensity = glows * 0.12;
    mat.userData.glows = glows;
  }
  mats.set(key, mat);
  return key;
}

const SANS = "'Gill Sans', 'Gill Sans MT', Futura, sans-serif";

/** The Deep Line's green. */
const DEEP = '#14603c';

function faces(m: Map<string, THREE.Material>): Record<string, string> {
  return {
    // The Deep Line: a green diamond, its name inside and an arrow down (D-050). Nothing round, and no bar across it.
    lozenge: face(m, 'pr:lozenge', 512, 512, (g, w, h) => {
      g.fillStyle = DEEP;
      g.fillRect(0, 0, w, h);
      const [cx, cy] = [w / 2, h / 2];
      g.strokeStyle = '#f4f1e4';
      g.lineWidth = w * 0.022;
      g.beginPath();
      for (const [x, y] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) g.lineTo(cx + x * w * 0.435, cy + y * h * 0.435);
      g.closePath();
      g.stroke();
      g.fillStyle = '#f4f1e4';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold ${Math.round(h * 0.17)}px ${SANS}`;
      g.fillText('DEEP', cx, cy - h * 0.085);
      g.fillText('LINE', cx, cy + h * 0.085);
      g.beginPath();
      for (const [x, y] of [[-0.07, 0.205], [0.07, 0.205], [0, 0.285]] as const) g.lineTo(cx + x * w, cy + y * h);
      g.closePath();
      g.fill();
    }, 0.6),
    frieze: face(m, 'pr:frieze', 512, 64, (g, w, h) => {
      g.fillStyle = DEEP;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#f4f1e4';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 40px ${SANS}`;
      g.fillText('DEEP LINE  ·  WAY IN', w / 2, h / 2 + 2);
    }, 0.4),
    telephone: face(m, 'pr:telephone', 256, 48, (g, w, h) => {
      g.fillStyle = '#f2efe4';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#17181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 30px ${SANS}`;
      g.fillText('TELEPHONE', w / 2, h / 2 + 2);
    }, 0.8),
    noCars: face(m, 'pr:nocars', 256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      g.fillStyle = '#c02a22';
      g.beginPath();
      g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#f4f2ea';
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.38, 0, Math.PI * 2);
      g.fill();
      // A small, sad car.
      g.fillStyle = '#17181a';
      g.fillRect(w * 0.27, h * 0.5, w * 0.46, h * 0.12);
      g.beginPath();
      g.moveTo(w * 0.34, h * 0.5);
      g.lineTo(w * 0.4, h * 0.38);
      g.lineTo(w * 0.6, h * 0.38);
      g.lineTo(w * 0.66, h * 0.5);
      g.fill();
      for (const x of [0.36, 0.64]) {
        g.beginPath();
        g.arc(w * x, h * 0.63, w * 0.05, 0, Math.PI * 2);
        g.fill();
      }
    }),
    // The finger post's four boards, top first: cream capitals on dark green.
    finger: face(m, 'pr:finger', 512, 384, (g, w, h) => {
      g.fillStyle = '#1d2a24';
      g.fillRect(0, 0, w, h);
      const row = h / FINGERS.length;
      FINGERS.forEach((f, i) => {
        g.strokeStyle = '#d8cfae';
        g.lineWidth = 3;
        g.strokeRect(8, i * row + 8, w - 16, row - 16);
        g.fillStyle = '#f0ead6';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `600 ${Math.round(row * 0.5)}px ${SANS}`;
        g.fillText(f.name, w / 2, i * row + row / 2 + 2, w - 40);
      });
    }),
    // Step 531: a board for each kind of shop, not LUNCH on them all.
    ...Object.fromEntries(SAYS.map((q, i) => [`chalk${i + 1}`, face(m, `pr:chalk${i + 1}`, 256, 384, (g, w, h) => {
      g.fillStyle = '#1d2220';
      g.fillRect(0, 0, w, h);
      // What was wiped off it before.
      g.strokeStyle = 'rgba(236,232,220,0.045)';
      g.lineWidth = 26;
      for (let n = 0; n < 7; n++) {
        g.beginPath();
        g.moveTo(20, 40 + n * 52);
        g.quadraticCurveTo(w / 2, 10 + n * 52 + hash(i * 9 + n) * 70, w - 20, 40 + n * 52 + hash(i * 9 + n + 4) * 30);
        g.stroke();
      }
      g.fillStyle = g.strokeStyle = q.color;
      g.textAlign = 'center';
      g.font = `bold 58px 'Marker Felt', 'Chalkboard', ${SANS}`;
      g.fillText(q.head, w / 2, 80, w - 30);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(40, 101);
      g.quadraticCurveTo(w / 2, 97, w - 40, 102);
      g.stroke();
      g.fillStyle = '#ece8dc';
      g.font = `30px 'Marker Felt', 'Chalkboard', ${SANS}`;
      q.lines.forEach((t, n) => g.fillText(t, w / 2, 158 + n * 54, w - 26));
    })])),
    bay: face(m, 'pr:bay', 256, 410, paintBay),
    noWait: face(m, 'pr:noWait', 256, 330, paintNo(false)),
    noStop: face(m, 'pr:noStop', 256, 330, paintNo(true)),
    busFlag: face(m, 'pr:busflag', 256, 320, (g, w, h) => {
      g.fillStyle = '#f2f0ea';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#b3201b';
      g.fillRect(0, 0, w, 110);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 52px ${SANS}`;
      g.fillText('BUS', w / 2, 58);
      g.fillStyle = '#17181a';
      g.font = `bold 40px ${SANS}`;
      g.fillText('STOP', w / 2, 160);
      g.font = `30px ${SANS}`;
      ['7  25  73', '98  390'].forEach((t, i) => g.fillText(t, w / 2, 226 + i * 44));
    }),
    // Keep left: the ordinary road sign (a white arrow on a blue disc), lit from inside.
    keepLeft: face(m, 'pr:keepleft', 256, 256, (g, w, h) => {
      g.fillStyle = '#f1f0ea';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d55b5';
      g.beginPath();
      g.arc(w / 2, h / 2, w * 0.45, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#ffffff';
      g.fillStyle = '#ffffff';
      g.lineWidth = w * 0.09;
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(w * 0.68, h * 0.3);
      g.lineTo(w * 0.4, h * 0.6);
      g.stroke();
      g.beginPath();
      g.moveTo(w * 0.27, h * 0.74);
      g.lineTo(w * 0.52, h * 0.66);
      g.lineTo(w * 0.34, h * 0.49);
      g.fill();
    }, 0.7),
    wellTile: face(m, 'pr:wellTile', 512, 256, (g, w, h) => {
      // Glazed cream tiles, a blue band at the top, a dark green dado: what is under most pavements.
      g.fillStyle = '#d9d3c1';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#1c3f94';
      g.fillRect(0, h * 0.1, w, h * 0.09);
      g.fillStyle = '#2f4a3c';
      g.fillRect(0, h * 0.62, w, h * 0.38);
      g.strokeStyle = 'rgba(60, 56, 48, 0.55)';
      g.lineWidth = 1.5;
      for (let y = 0; y <= h; y += 16) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(w, y);
        g.stroke();
        for (let x = (y / 16) % 2 ? 16 : 0; x <= w; x += 32) {
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x, y + 16);
          g.stroke();
        }
      }
      // Years of hands and wet coats.
      const grime = g.createLinearGradient(0, 0, 0, h);
      grime.addColorStop(0, 'rgba(20, 18, 14, 0)');
      grime.addColorStop(1, 'rgba(20, 18, 14, 0.5)');
      g.fillStyle = grime;
      g.fillRect(0, 0, w, h);
    }),
    wellGlow: face(m, 'pr:wellGlow', 128, 32, (g, w, h) => {
      g.fillStyle = '#ffe9bc';
      g.fillRect(0, 0, w, h);
    }, 6),
    // Step 155: the ways through a block (the bake's own wording), lit by night as they were.
    ...Object.fromEntries(
      (['through', 'mews'] as const).map((kind) => [
        `cut_${kind}`,
        face(m, `pr:cut_${kind}`, 768, 288, (g, w, h) => {
          g.fillStyle = '#0c4a33';
          g.fillRect(0, 0, w, h);
          g.strokeStyle = '#fff4d6';
          g.lineWidth = 5;
          g.strokeRect(18, 18, w - 36, h - 36);
          g.fillStyle = '#fff4d6';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = `bold 116px ${SANS}`;
          g.fillText(CUT_WORDS[kind], w / 2, h / 2 + 8, w - 84);
        }, 0.9),
      ]),
    ),
    cut_plate: face(m, 'pr:cut_plate', 768, 96, (g, w, h) => {
      g.fillStyle = '#fff4d6';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#14181a';
      g.lineWidth = 4;
      g.strokeRect(7, 7, w - 14, h - 14);
      g.fillStyle = '#14181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 40px ${SANS}`;
      g.fillText('BY ANCIENT RIGHT  ·  NO CARRIAGES', w / 2, h / 2 + 3, w - 50);
    }, 0.35),
    cut_rim: face(m, 'pr:cut_rim', 8, 8, (g, w, h) => {
      g.fillStyle = '#7dffb0';
      g.fillRect(0, 0, w, h);
    }, 1.3),
    // Step 156: a ride shop's, in gold on green, and the tags in its row outside.
    ride_board: face(m, 'pr:ride_board', 768, 384, (g, w, h) => {
      g.fillStyle = '#0c4a33';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#ffc62e';
      g.lineWidth = 12;
      g.strokeRect(20, 20, w - 40, h - 40);
      g.lineWidth = 3;
      g.strokeRect(36, 36, w - 72, h - 72);
      g.fillStyle = '#ffc62e';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 138px ${SANS}`;
      g.fillText('NEW RIDES', w / 2, 158, w - 110);
      g.fillStyle = '#fff4d6';
      g.font = `bold 50px ${SANS}`;
      g.fillText('PURVEYORS TO NOBODY', w / 2, 288, w - 110);
    }, 0.9),
    ride_ask: face(m, 'pr:ride_ask', 768, 192, (g, w, h) => {
      g.fillStyle = '#ffc62e';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#14181a';
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = '#14181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 112px ${SANS}`;
      g.fillText('ASK WITHIN', w / 2, h / 2 + 7, w - 80);
    }, 0.6),
    ride_tag: face(m, 'pr:ride_tag', 384, 192, (g, w, h) => {
      g.fillStyle = '#fff4d6';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c02a22';
      g.lineWidth = 6;
      g.strokeRect(10, 10, w - 20, h - 20);
      g.fillStyle = '#c02a22';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 74px ${SANS}`;
      g.fillText('FOR SALE', w / 2, h / 2 + 5, w - 50);
    }),
    // The closures round the map: the board everybody knows, and the one that says why (the bake's own wording).
    closed: face(m, 'pr:closed', 512, 108, (g, w, h) => {
      g.fillStyle = '#f4f1e6';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#bf2a22';
      g.fillRect(7, 7, w - 14, h - 14);
      g.fillStyle = '#fff6dc';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 62px ${SANS}`;
      g.fillText('ROAD CLOSED', w / 2, h / 2 + 4);
    }),
    edge_west: face(m, 'pr:edge_west', 512, 108, (g, w, h) => {
      g.fillStyle = '#17181a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#efc22f';
      g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#17181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 50px ${SANS}`;
      g.fillText('MAYFAIR', w / 2, 38);
      g.font = `bold 27px ${SANS}`;
      g.fillText('BY INVITATION ONLY', w / 2, 82);
    }),
    edge_east: face(m, 'pr:edge_east', 512, 108, (g, w, h) => {
      g.fillStyle = '#17181a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#efc22f';
      g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#17181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 50px ${SANS}`;
      g.fillText('COVENT GARDEN', w / 2, 38);
      g.font = `bold 27px ${SANS}`;
      g.fillText('FULL SINCE 1632', w / 2, 82);
    }),
    edge_north: face(m, 'pr:edge_north', 512, 108, (g, w, h) => {
      g.fillStyle = '#17181a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#efc22f';
      g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#17181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 50px ${SANS}`;
      g.fillText('FITZROVIA', w / 2, 38);
      g.font = `bold 27px ${SANS}`;
      g.fillText('IS RESTING', w / 2, 82);
    }),
    edge_south: face(m, 'pr:edge_south', 512, 108, (g, w, h) => {
      g.fillStyle = '#17181a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#efc22f';
      g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#17181a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `bold 50px ${SANS}`;
      g.fillText('PICCADILLY', w / 2, 38);
      g.font = `bold 27px ${SANS}`;
      g.fillText('AWAITING PROCESSION', w / 2, 82);
    }),
    poster: face(m, 'pr:poster', 256, 384, (g, w, h) => {
      const grad = g.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#2a3d6a');
      grad.addColorStop(1, '#a23a4a');
      g.fillStyle = grad;
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#ffffff';
      g.textAlign = 'center';
      g.font = `bold 40px ${SANS}`;
      g.fillText('THE MUSICAL', w / 2, 90);
      g.font = `bold 72px Didot, Georgia, serif`;
      g.fillText('PIGEON!', w / 2, 190);
      g.font = `24px ${SANS}`;
      g.fillText('"It is about a pigeon"', w / 2, 300);
      g.fillText('— nobody', w / 2, 334);
    }, 0.5),
  };
}

/** The Deep Line's stair head, in the model's own space: how wide, and from where to where behind the sign. */
const WELL = { width: 2.1, z0: 0.62, z1: 3.2, mouth: 0.012 } as const;

/**
 * GFX-MAP: a way down through the pavement without cutting the pavement. What is below the pavement is drawn only where
 * the line from the lens to it passes through the stair head's mouth, and at the mouth's own depth (a hair above the
 * ground, its own depths squeezed into a few centimetres there), so the ground never hides it and anything standing in
 * front still does. Instanced meshes only (the mouth is in each instance's own space).
 */
function below(material: THREE.Material): void {
  material.userData.below = true;
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWellAt;\nvarying vec3 vWellEye;\nvarying float vWellFar;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vWellAt = position;
        #ifdef USE_INSTANCING
        vWellEye = (inverse(modelMatrix * instanceMatrix) * vec4(cameraPosition, 1.0)).xyz;
        #else
        vWellEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        #endif
        vWellFar = -mvPosition.z;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWellAt;\nvarying vec3 vWellEye;\nvarying float vWellFar;\nuniform mat4 projectionMatrix;')
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float wellDepth = gl_FragCoord.z;
        if (vWellAt.y < ${WELL.mouth.toFixed(3)}) {
          // Looked at from below the pavement, or not through the mouth: not there.
          if (vWellEye.y <= ${WELL.mouth.toFixed(3)}) discard;
          float wt = (vWellEye.y - ${WELL.mouth.toFixed(3)}) / (vWellEye.y - vWellAt.y);
          vec3 wh = mix(vWellEye, vWellAt, wt);
          if (abs(wh.x) > ${(WELL.width / 2).toFixed(3)} || wh.z < ${WELL.z0.toFixed(3)} || wh.z > ${WELL.z1.toFixed(3)}) discard;
          float wz = wt * vWellFar - 0.006 - 0.04 * (1.0 - clamp((vWellFar - wt * vWellFar) / 4.0, 0.0, 1.0));
          wellDepth = 0.5 + 0.5 * (projectionMatrix[2][2] * -wz + projectionMatrix[3][2]) / wz;
        }`,
      )
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragDepth = wellDepth;');
  };
  material.customProgramCacheKey = () => `${key}|below`;
  material.needsUpdate = true;
}

function wellMaterials(m: Map<string, THREE.Material>): void {
  if (m.has('pr:wellStone')) return;
  for (const [name, from] of [['pr:wellStone', 'granite'], ['pr:wellIron', 'chrome'], ['pr:wellDark', 'trim']] as const) m.set(name, m.get(from)!.clone());
  // Step 492: stone that lies as low as the lamps' patch on the pavement: lit as a wall's foot is.
  m.set(LOW_STONE, lampLit(m.get('granite')!.clone(), 'wall'));
  for (const name of ['pr:wellStone', 'pr:wellIron', 'pr:wellDark', 'pr:wellTile', 'pr:wellGlow']) below(m.get(name)!);
}

/** Lights of the props' own (step 60), which come up with the night by `glows` as the lit faces do (`slice.ts`). */
export function propLights(m: Map<string, THREE.Material>): void {
  if (m.has('pr:beacon')) return;
  const L = GFX.furniture.lights;
  const beacon = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xff9a1e, emissiveIntensity: L.beacon * 0.12, roughness: 0.2 });
  beacon.userData.glows = L.beacon;
  // Step 70: it flashes, with its glow.
  beacon.onBeforeCompile = (shader) => {
    shader.uniforms.uBlink = coronaUniforms.uBlink;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${BLINK_GLSL}varying float vBlink;`).replace('#include <project_vertex>', `#include <project_vertex>
vec4 blinkAt = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
blinkAt = instanceMatrix * blinkAt;
#endif
vBlink = blinkLevel((modelMatrix * blinkAt).xz);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBlink;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vBlink;');
  };
  beacon.customProgramCacheKey = () => 'beacon';
  // The light inside a phone box, seen on its panes: added to what shows through them, so nothing by day hides the inside.
  const kiosk = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xf2ecd6, emissiveIntensity: L.kiosk * 0.12, roughness: 1, envMapIntensity: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  kiosk.userData.glows = L.kiosk;
  m.set('pr:beacon', beacon);
  m.set('pr:kiosk', kiosk);
}

type Model = (k: Kit, f: Record<string, string>) => void;

/** A round post by a lathe profile of (radius, height) pairs. */
const lathe = (k: Kit, mat: string, p: readonly (readonly [number, number])[], color: number, n = 24, x = 0, y = 0, z = 0): void =>
  k.add(mat, new THREE.LatheGeometry(p.map(([a, b]) => new THREE.Vector2(a, b)), n).translate(x, y, z), color);

/** A curved iron bar along points. */
const bar = (k: Kit, pts: readonly V3[], r: number, color = BLACK, mat = 'iron'): void =>
  k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), pts.length * 6, r, 8), color);

function rack(k: Kit): void {
  bar(k, [[-0.35, 0, 0], [-0.35, 0.6, 0], [-0.3, 0.76, 0], [0, 0.8, 0], [0.3, 0.76, 0], [0.35, 0.6, 0], [0.35, 0, 0]], 0.026, 0x3a3f42, 'chrome');
  k.tube('paint', -0.35, 0.3, 0, 0.03, 0.03, 0.05, 0xe6e2d6, 12);
  k.tube('paint', 0.35, 0.3, 0, 0.03, 0.03, 0.05, 0xe6e2d6, 12);
}

export const MODELS: Record<string, Model> = {
  rail: railPanel,
  rail_end: railEnd,
  phone_box: (k, f) => {
    k.box('gloss', 0, 0, 0, 1.04, 0.12, 1.04, RED, 0.012);
    for (const x of [-0.44, 0.44]) for (const z of [-0.44, 0.44]) k.box('gloss', x, 0.12, z, 0.12, 2.1, 0.12, RED, 0.015);
    for (let side = 0; side < 4; side++)
      k.move(0, 0, 0, () => {
        const z = -0.44;
        // Kick panel, glazing bars over the glass, a lit header and the cornice.
        k.box('gloss', 0, 0.12, z, 0.78, 0.26, 0.05, RED, 0.008);
        k.box('glass', 0, 0.38, z + 0.01, 0.74, 1.66, 0.01, 0xffffff);
        k.add('pr:kiosk', new THREE.PlaneGeometry(0.74, 1.66).rotateY(Math.PI).translate(0, 1.21, z + 0.03));
        for (const x of [-0.37, -0.12, 0.12, 0.37]) k.box('gloss', x, 0.38, z - 0.01, x === -0.37 || x === 0.37 ? 0.05 : 0.025, 1.66, 0.05, RED, 0.006);
        for (let r = 0; r <= 8; r++) k.box('gloss', 0, 0.38 + (r * 1.64) / 8, z - 0.01, 0.76, r === 0 || r === 8 ? 0.05 : 0.022, 0.05, RED, 0.006);
        if (side === 0) for (const q of [-0.1, 0.1]) k.box('chrome', 0.3, 1.05 + q, z - 0.05, 0.03, 0.12, 0.03, 0xb8b2a4, 0.01);
        k.box('gloss', 0, 2.06, z - 0.02, 0.86, 0.04, 0.08, RED, 0.008);
        k.box('gloss', 0, 2.1, z, 0.78, 0.2, 0.04, RED, 0.008);
        k.add(f.telephone!, new THREE.PlaneGeometry(0.62, 0.13).rotateY(Math.PI).translate(0, 2.2, z - 0.025));
        k.box('gloss', 0, 2.3, z - 0.04, 0.98, 0.07, 0.1, RED, 0.012);
        // A curved pediment over each face.
        const arc = new THREE.Shape();
        arc.moveTo(-0.5, 0);
        for (let i = 0; i <= 16; i++) {
          const t = -0.5 + i / 16;
          arc.lineTo(t, 0.2 * (1 - (t / 0.5) ** 2));
        }
        arc.lineTo(0.5, 0);
        k.add('gloss', new THREE.ExtrudeGeometry(arc, { depth: 0.06, bevelEnabled: false, curveSegments: 8 }).translate(0, 2.37, z - 0.06), RED);
      }, (side * Math.PI) / 2);
    // Shallow dome to close the top.
    k.add('gloss', new THREE.SphereGeometry(0.5, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2.6).scale(1, 0.45, 1).translate(0, 2.37, 0), RED);
    // Inside: the light in the roof, a shelf and the handset nobody uses.
    k.box('lamp', 0, 2.0, 0, 0.34, 0.05, 0.34, 0xfff1d6, 0.01);
    k.box('trim', 0, 1.1, 0.25, 0.5, 0.03, 0.3, 0x2a2a2a);
    k.box('plastic', 0, 1.13, 0.3, 0.22, 0.28, 0.14, 0x1a1c1e, 0.02);
  },

  station: (k, f) => {
    // GFX-MAP: a real way down. Stairs through the pavement between a stone plinth with railings, a lamp and the sign on the
    // posts either side of the top step, and a lit header across them.
    const { width: W, z0, z1 } = WELL;
    const mid = (z0 + z1) / 2;
    const post = W / 2 + 0.2;
    const STEPS = 9;
    const RISE = 0.17;
    const GOING = (z1 - z0 - 0.06) / STEPS;
    const deep = (STEPS + 1) * RISE;

    // Below the pavement.
    for (let i = 0; i < STEPS; i++) {
      const top = -(i + 1) * RISE;
      const z = z0 + (i + 0.5) * GOING;
      k.box('pr:wellStone', 0, -deep, z, W, deep + top, GOING, i % 2 ? 0x8f8b82 : 0x9a968c);
      // A worn nosing, and the strip that is meant to stop you slipping.
      k.box('pr:wellDark', 0, top, z + GOING / 2 - 0.035, W, 0.03, 0.05, 0xc9a524);
    }
    for (const x of [-1, 1]) k.box('pr:wellTile', x * (W / 2 + 0.03), -deep, mid, 0.06, deep, z1 - z0, 0xffffff);
    k.box('pr:wellTile', 0, -deep, z1 + 0.03, W + 0.12, deep, 0.06, 0xffffff);
    // Under the top step, for anybody looking back up from the far end.
    k.box('pr:wellDark', 0, -deep, z0 - 0.03, W + 0.12, deep, 0.06, 0x3a3936);
    // The passage at the bottom: dark, with a strip light over the way in.
    k.box('pr:wellDark', 0, -deep, z1 - 0.06, W - 0.5, deep - 0.42, 0.06, 0x050506);
    k.box('pr:wellGlow', 0, -0.4, z1 - 0.09, W - 0.6, 0.07, 0.06, 0xffffff);
    // A rail down the middle, for those coming up against the flow.
    k.rod('pr:wellIron', [0, 0.92 - RISE, z0 + 0.12], [0, 0.92 - deep + RISE, z1 - 0.25], 0.022, 0xb9bcc0, 10);
    for (const t of [0, 0.5, 1]) {
      const z = z0 + 0.12 + (z1 - 0.37 - z0) * t;
      const y = -RISE - (deep - 2 * RISE) * t;
      k.rod('pr:wellIron', [0, y, z], [0, y + 0.92, z], 0.018, 0xb9bcc0, 8);
    }

    // The plinth: three sides in granite with a weathered coping, the corners held by squat piers.
    const wall = 0.42;
    for (const x of [-1, 1]) {
      k.box('granite', x * (W / 2 + 0.11), 0, mid + 0.06, 0.22, wall, z1 - z0 + 0.12, 0xa9a59c, 0.012);
      k.box('granite', x * (W / 2 + 0.11), wall, mid + 0.06, 0.3, 0.07, z1 - z0 + 0.2, 0xbab6ad, 0.02);
    }
    k.box('granite', 0, 0, z1 + 0.11, W + 0.44, wall, 0.22, 0xa9a59c, 0.012);
    k.box('granite', 0, wall, z1 + 0.11, W + 0.52, 0.07, 0.3, 0xbab6ad, 0.02);
    for (const x of [-1, 1]) {
      k.box('granite', x * (W / 2 + 0.11), 0, z1 + 0.11, 0.34, wall + 0.16, 0.34, 0xb2aea5, 0.02);
      k.box('granite', x * (W / 2 + 0.11), wall + 0.16, z1 + 0.11, 0.4, 0.05, 0.4, 0xc2beb5, 0.015);
    }
    const rail = (a: V3, b: V3): void => {
      const n = Math.max(2, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.13));
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[2] + (b[2] - a[2]) * t;
        k.rod('iron', [x, a[1], z], [x, 1.12, z], i % 6 === 0 ? 0.02 : 0.01, BLACK, 6);
        if (i % 6 === 0) k.ball('iron', x, 1.16, z, 0.032, BLACK, 1.5, 8);
        else k.fine(() => k.add('iron', new THREE.ConeGeometry(0.016, 0.06, 5).translate(x, 1.15, z), BLACK));
      }
      k.rod('iron', [a[0], 1.1, a[2]], [b[0], 1.1, b[2]], 0.02, BLACK, 8);
      k.rod('iron', [a[0], a[1] + 0.1, a[2]], [b[0], a[1] + 0.1, b[2]], 0.014, BLACK, 6);
    };
    const top = wall + 0.07;
    rail([-W / 2 - 0.11, top, z0 + 0.1], [-W / 2 - 0.11, top, z1 - 0.08]);
    rail([W / 2 + 0.11, top, z0 + 0.1], [W / 2 + 0.11, top, z1 - 0.08]);
    rail([-W / 2 + 0.1, top, z1 + 0.11], [W / 2 - 0.1, top, z1 + 0.11]);

    // Either side of the top step: a fluted post. One carries the sign, the other a globe.
    for (const x of [-post, post]) {
      const h = x < 0 ? 2.95 : 2.75;
      lathe(k, 'iron', [[0.16, 0], [0.16, 0.14], [0.12, 0.2], [0.1, 0.62], [0.12, 0.66], [0.085, 0.74], [0.07, h - 0.12], [0.09, h - 0.08], [0.06, h], [0, h + 0.02]], BLACK, 20, x, 0, z0 - 0.06);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        k.fine(() => k.rod('iron', [x + Math.cos(a) * 0.088, 0.76, z0 - 0.06 + Math.sin(a) * 0.088], [x + Math.cos(a) * 0.074, h - 0.16, z0 - 0.06 + Math.sin(a) * 0.074], 0.008, BLACK, 5));
      }
    }
    // The header: enamel, lit, read from both ways.
    const hy = 2.28;
    k.box('paint', 0, hy, z0 - 0.06, post * 2 - 0.1, 0.36, 0.14, 0x14603c, 0.02);
    k.box('iron', 0, hy - 0.03, z0 - 0.06, post * 2 - 0.06, 0.03, 0.18, BLACK, 0.008);
    k.box('iron', 0, hy + 0.36, z0 - 0.06, post * 2 - 0.06, 0.03, 0.18, BLACK, 0.008);
    for (const s of [-1, 1]) k.add(f.frieze!, new THREE.PlaneGeometry(post * 2 - 0.2, 0.3).rotateY(s > 0 ? Math.PI : 0).translate(0, hy + 0.18, z0 - 0.06 + s * -0.072));
    // The sign, on the left post, clear of the header.
    const cy = 3.8;
    k.move(-post, 0, z0 - 0.06, () => {
      // Four sides: a diamond standing on its point.
      k.add('paint', new THREE.CylinderGeometry(0.89, 0.89, 0.16, 4, 1, true).rotateX(Math.PI / 2).translate(0, cy, 0), 0x0d4229);
      for (const s of [-1, 1]) k.add(f.lozenge!, new THREE.CircleGeometry(0.88, 4).rotateY(s > 0 ? 0 : Math.PI).translate(0, cy, s * 0.081));
    });
    // The globe on the right.
    k.tube('iron', post, 2.75, z0 - 0.06, 0.07, 0.12, 0.08, BLACK, 14);
    k.ball('lamp', post, 3.02, z0 - 0.06, 0.2, 0xfff1d6, 1.05, 18);
    k.tube('iron', post, 3.2, z0 - 0.06, 0.09, 0.02, 0.08, BLACK, 12);
  },

  // GFX-MAP: the nose of a traffic island: a granite kerb round a paved top, and a lit keep-left bollard on a rubber foot.
  keepleft: (k, f) => {
    const drop = -NAV_KERB;
    const outline = (inset: number): THREE.Shape => {
      const r = 0.65 - inset;
      const sh = new THREE.Shape();
      // In the shape's plane y is towards the road (-z in the model): a round nose there, square at the back.
      sh.moveTo(-r, -1.95 + inset);
      sh.lineTo(-r, -0.5);
      sh.absarc(0, -0.5, r, Math.PI, 0, true);
      sh.lineTo(r, -1.95 + inset);
      sh.closePath();
      return sh;
    };
    const slab = (inset: number, h: number, bevel: number): THREE.BufferGeometry =>
      new THREE.ExtrudeGeometry(outline(inset), { depth: h - bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 14 }).rotateX(-Math.PI / 2);
    k.add('granite', slab(0.03, 0.15, 0.025).translate(0, drop, 0), 0xb0aca3);
    k.add('trim', slab(0.17, 0.158, 0).translate(0, drop, 0), 0x8d887c);
    // Blister paving where people wait to cross.
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) k.fine(() => k.tube('trim', -0.27 + i * 0.18, drop + 0.158, 0.95 + j * 0.18, 0.035, 0.028, 0.008, 0xb7a98a, 8));
    // The bollard.
    const y = drop + 0.158;
    k.box('plastic', 0, y, 0.5 - 0.5, 0.5, 0.11, 0.36, 0x17181a, 0.03);
    k.box('plastic', 0, y + 0.11, 0, 0.4, 0.86, 0.26, 0xf1f0ea, 0.06);
    k.box('plastic', 0, y + 0.13, 0, 0.41, 0.1, 0.27, 0xe0b92c, 0.02);
    k.add(f.keepLeft!, new THREE.PlaneGeometry(0.34, 0.34).rotateY(Math.PI).translate(0, y + 0.68, -0.132));
    k.add(f.keepLeft!, new THREE.PlaneGeometry(0.34, 0.34).translate(0, y + 0.68, 0.132));
    k.box('plastic', 0, y + 0.3, -0.131, 0.3, 0.12, 0.004, 0xd9c23a);
  },

  ...Object.fromEntries(
    EDGE_SIDES.map((side): [string, Model] => [
      `edge_sign_${side}`,
      (k, f) => {
        // GFX-MAP: a closure board as the works department leaves one: two boards on a pair of galvanised posts, the feet
        // weighted with sandbags, a lamp on each post.
        const { width: W, foot, height: H } = EDGE.sign;
        const top = foot + H * 2 + 0.03;
        for (const x of [-W / 2 + 0.2, W / 2 - 0.2]) {
          // The feet run back from the boards, clear of the barriers in front.
          k.box('plastic', x, 0, 0.4, 0.2, 0.09, 0.78, 0x1b1c1e, 0.025);
          k.rod('iron', [x, 0.09, 0.06], [x, top + 0.12, 0.06], 0.03, GREY, 10);
          k.rod('iron', [x, 0.12, 0.7], [x, 0.95, 0.08], 0.016, GREY, 6);
          for (const [dz, turn] of [[0.2, 0.3], [0.58, -0.5]] as const)
            k.move(x, 0.09, 0.06 + dz, () => k.ball('sack', 0, 0.07, 0, 0.2, 0xb39f76, 0.42, 10), turn);
          k.tube('plastic', x, top + 0.12, 0.06, 0.05, 0.05, 0.07, 0x1b1c1e, 10);
          k.ball('amber', x, top + 0.25, 0.06, 0.07, 0xffa52e, 1.1, 12);
        }
        for (const [i, name] of [`edge_${side}`, 'closed'].entries()) {
          const y = foot + i * (H + 0.03);
          k.box('plastic', 0, y, 0.01, W, H, 0.03, 0x9a9fa3, 0.008);
          k.add(f[name]!, new THREE.PlaneGeometry(W - 0.03, H - 0.03).rotateY(Math.PI).translate(0, y + H / 2, -0.008));
          // The channel the clamps grip, across the back.
          k.box('iron', 0, y + H / 2 - 0.03, 0.035, W - 0.1, 0.06, 0.02, GREY, 0.004);
        }
      },
    ]),
  ),

  // Step 155: the post at a cut-through: a cast one with a collar and a lamp, the board an arrow in a lit rim held by two straps.
  ...Object.fromEntries(
    (['through', 'mews'] as const).flatMap((kind) =>
      [false, true].map((out): [string, Model] => [
        `cut_sign_${kind}${out ? '_out' : ''}`,
        (k, f) => {
          const { length: L, height: H, at } = CUTS.sign;
          const tip = H * 0.55;
          const from = out ? L + tip - 0.1 : -0.12;
          const top = at + H + 0.12;
          lathe(k, 'iron', [[0.16, 0], [0.16, 0.07], [0.125, 0.12], [0.115, 0.42], [0.135, 0.46], [0.135, 0.52], [0.075, 0.6], [0.068, at - 0.55], [0.09, at - 0.52], [0.09, at - 0.47], [0.066, at - 0.44], [0.064, top - 0.04], [0.105, top - 0.02], [0.105, top + 0.02], [0, top + 0.03]], 0x14181a, 20);
          lathe(k, f.cut_rim!, [[0.085, top + 0.02], [0.095, top + 0.08], [0.06, top + 0.17], [0, top + 0.22]], 0xffffff, 14);
          // The arrow, 6 cm thick.
          const arrow = new THREE.Shape([[from, at - 0.02], [from - L, at - 0.02], [from - L, at - H * 0.14], [from - L - tip, at + H / 2], [from - L, at + H * 1.14], [from - L, at + H + 0.02], [from, at + H + 0.02]].map(([z, y]) => new THREE.Vector2(z, y)));
          k.add(f.cut_rim!, new THREE.ExtrudeGeometry(arrow, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03).rotateY(-Math.PI / 2), 0xffffff);
          for (const s of [-1, 1]) {
            const turn = (Math.PI / 2) * s;
            k.add(f[`cut_${kind}`]!, new THREE.PlaneGeometry(L - 0.03, H - 0.03).rotateY(turn).translate(s * 0.036, at + H / 2, from - L / 2));
            k.add(f.cut_plate!, new THREE.PlaneGeometry(L - 0.03, 0.27).rotateY(turn).translate(s * 0.021, at - 0.22, from - L / 2));
          }
          k.box('iron', 0, at - 0.365, from - L / 2, 0.036, 0.29, L, 0x14181a, 0.006);
          // Straps round the post, out along the head of the board and its foot.
          for (const y of [at + 0.1, at + H - 0.16]) k.box('iron', 0, y, out ? 0.1 : -0.1, 0.17, 0.06, 0.34, 0x14181a, 0.01);
        },
      ]),
    ),
  ),

  // Step 156: over a ride shop's door, two boards on chains from an iron arm with a scroll; and a stand with a tag by each ride.
  ride_sign: (k, f) => {
    const { wall, tag } = RIDE_SIGN;
    const BLACK = 0x14181a;
    k.box('iron', 0, 4.45, wall, 0.2, 1.0, 0.05, BLACK, 0.01);
    k.rod('iron', [0, 4.84, wall], [0, 4.84, -1.55], 0.028, BLACK, 10);
    k.rod('iron', [0, 5.4, wall], [0, 4.86, -0.5], 0.014, BLACK, 6);
    k.ball('brass', 0, 4.84, -1.57, 0.05, 0xc9a552, 1, 12);
    k.add('iron', new THREE.TorusGeometry(0.17, 0.014, 6, 20, Math.PI * 1.5).rotateY(Math.PI / 2).translate(0, 4.64, wall - 0.2), BLACK);
    for (const z of [0.75, -1.35]) {
      k.rod('iron', [0, 4.84, z], [0, 4.69, z], 0.012, BLACK, 6);
      k.rod('iron', [0, 3.5, z], [0, 3.44, z], 0.012, BLACK, 6);
    }
    for (const [y, h, name] of [[3.5, 1.2, 'ride_board'], [2.86, 0.58, 'ride_ask']] as const) {
      k.box('iron', 0, y, -0.3, 0.07, h, 2.4, BLACK, 0.012);
      for (const s of [-1, 1]) k.add(f[name]!, new THREE.PlaneGeometry(2.34, h - 0.05).rotateY((Math.PI / 2) * s).translate(s * 0.039, y + h / 2, -0.3));
    }
    for (const { off } of PARKED) {
      lathe(k, 'iron', [[0.17, 0], [0.17, 0.02], [0.05, 0.045], [0.014, 0.07], [0.014, 1.27], [0, 1.28]], BLACK, 16, off, 0, tag + 0.03);
      k.box('iron', off, 1.25, tag + 0.012, 0.72, 0.36, 0.018, BLACK, 0.004);
      k.add(f.ride_tag!, new THREE.PlaneGeometry(0.69, 0.33).rotateY(Math.PI).translate(off, 1.43, tag));
    }
  },

  street_board: (k, f) => {
    const W = PEOPLE_STREET.board.width;
    for (const x of [-W / 2 + 0.15, W / 2 - 0.15]) {
      // Feet: a rubber block and a splayed frame.
      k.box('plastic', x, 0, 0, 0.14, 0.08, 0.72, 0x1d1f21, 0.02);
      k.rod('iron', [x, 0.08, -0.3], [x, 1.0, 0], 0.02, GREY, 8);
      k.rod('iron', [x, 0.08, 0.3], [x, 1.0, 0], 0.02, GREY, 8);
      k.box('iron', x, 0.05, 0, 0.05, 1.0, 0.05, GREY, 0.01);
    }
    for (const y of [0.3, 0.7])
      k.move(0, y, -0.05, () => {
        k.box('plastic', 0, 0, 0, W, 0.22, 0.045, 0xf2efe6, 0.012);
        for (let i = 0; i < 6; i += 2) k.box('plastic', -W / 2 + (W / 6) * (i + 0.5), 0.005, 0, W / 6, 0.21, 0.05, 0xc03020, 0.008);
      });
    // A warning lamp on the end, and the sign: no cars, on a round board.
    k.tube('plastic', W / 2 - 0.15, 0.92, -0.05, 0.05, 0.05, 0.05, 0x1d1f21, 12);
    k.ball('amber', W / 2 - 0.15, 1.02, -0.05, 0.065, 0xffa52e, 1.1, 14);
    k.rod('iron', [0, 0.92, -0.02], [0, 1.75, -0.02], 0.025, GREY, 10);
    k.add('paint', new THREE.CylinderGeometry(0.5, 0.5, 0.025, 40).rotateX(Math.PI / 2).translate(0, 1.75, -0.06), 0xd8d6d0);
    for (const s of [-1, 1]) k.add(f.noCars!, new THREE.CircleGeometry(0.49, 40).rotateY(s > 0 ? Math.PI : 0).translate(0, 1.75, -0.06 + s * -0.014));
  },

  lamp: (k) => {
    lathe(k, 'iron', [[0.2, 0], [0.2, 0.1], [0.16, 0.14], [0.15, 0.5], [0.17, 0.54], [0.13, 0.62], [0.11, 1.0], [0.125, 1.04], [0.085, 1.12], [0.07, 2.4], [0.085, 2.44], [0.06, 2.5], [0.055, 4.9], [0.07, 4.95], [0.05, 5.1]], BLACK, 22);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      k.rod('iron', [Math.cos(a) * 0.1, 0.64, Math.sin(a) * 0.1], [Math.cos(a) * 0.072, 2.36, Math.sin(a) * 0.072], 0.009, BLACK, 5);
    }
    // The arm over the road, a scroll under it, and the lantern on a hook.
    bar(k, [[0, 5.0, 0], [0, 5.55, -0.12], [0, 5.85, -0.5], [0, 5.86, -1.0], [0, 5.72, -1.3]], 0.04);
    bar(k, [[0, 4.5, 0], [0, 4.62, -0.2], [0, 4.98, -0.42], [0, 5.3, -0.48], [0, 5.42, -0.36], [0, 5.36, -0.28]], 0.016);
    k.rod('iron', [0, 5.72, -1.3], [0, 5.62, -1.3], 0.012, BLACK, 6);
    k.move(0, 5.15, -1.3, () => {
      k.add('iron', new THREE.CylinderGeometry(0.15, 0.08, 0.06, 4).rotateY(Math.PI / 4), BLACK);
      k.add('lanternGlass', new THREE.CylinderGeometry(0.24, 0.14, 0.4, 4, 1, true).rotateY(Math.PI / 4).translate(0, 0.23, 0), 0xffffff);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
        k.rod('iron', [Math.cos(a) * 0.14, 0.03, Math.sin(a) * 0.14], [Math.cos(a) * 0.24, 0.43, Math.sin(a) * 0.24], 0.011, BLACK, 5);
      }
      k.ball('lamp', 0, 0.22, 0, 0.06, 0xffd9a0, 1.5, 10);
      k.add('iron', new THREE.CylinderGeometry(0.07, 0.27, 0.16, 4).rotateY(Math.PI / 4).translate(0, 0.51, 0), BLACK);
      k.ball('iron', 0, 0.62, 0, 0.04, BLACK, 1.5, 8);
    });
  },

  lamp1: (k) => {
    lathe(k, 'iron', [[0.21, 0], [0.21, 0.12], [0.17, 0.16], [0.15, 1.0], [0.17, 1.05], [0.12, 1.15], [0.1, 1.2], [0.075, 6.6], [0.09, 6.65], [0.06, 6.75], [0.05, 7.2], [0, 7.24]], 0x2a2e31, 22);
    bar(k, [[-0.85, 6.55, 0], [-0.4, 6.72, 0], [0, 6.78, 0], [0.4, 6.72, 0], [0.85, 6.55, 0]], 0.035, 0x2a2e31);
    for (const x of [-0.85, 0.85]) {
      k.tube('iron', x, 6.18, 0, 0.1, 0.27, 0.14, 0x2a2e31, 16);
      k.ball('lamp', x, 6.52, 0, 0.21, 0xf2f5ff, 1.1, 16);
      k.tube('iron', x, 6.72, 0, 0.18, 0.04, 0.1, 0x2a2e31, 16);
    }
  },

  bollard: (k) => bollard(k, 0, 0, 0),

  ...Object.fromEntries(PLANTER.plantings.map((_, i) => [i ? `planter${i}` : 'planter', (k: Kit) => planter(k, i)])),

  fingerpost: (k, f) => fingerpost(k, f.finger!),

  ...Object.fromEntries(GFX.tree.kinds.map((_, i) => [TREE(i), (k: Kit) => tree(k, i)])),
  tree_grille: (k) => treeFoot(k, false),
  tree_earth: (k) => treeFoot(k, true),

  bench: (k) => {
    for (const x of [-0.72, 0.72]) {
      // Cast iron ends: a foot, a curved leg, an armrest.
      k.box('iron', x, 0, -0.1, 0.06, 0.05, 0.56, BLACK, 0.01);
      bar(k, [[x, 0.04, -0.3], [x, 0.25, -0.22], [x, 0.42, -0.2]], 0.03);
      bar(k, [[x, 0.04, 0.12], [x, 0.3, 0.16], [x, 0.44, 0.2], [x, 0.85, 0.27]], 0.03);
      bar(k, [[x, 0.44, 0.2], [x, 0.62, 0.05], [x, 0.66, -0.2], [x, 0.6, -0.28]], 0.025);
    }
    for (let i = 0; i < 5; i++) k.box('timber', 0, 0.42, -0.2 + i * 0.1, 1.7, 0.035, 0.075, 0x8a5a34, 0.008);
    for (let i = 0; i < 3; i++) k.move(0, 0.55 + i * 0.11, 0.22 + i * 0.02, () => k.box('timber', 0, 0, 0, 1.7, 0.08, 0.03, 0x8a5a34, 0.008), 0, -0.2);
  },

  bin: (k) => {
    lathe(k, 'paint', [[0.24, 0], [0.27, 0.02], [0.27, 0.06], [0.24, 0.08], [0.25, 0.85], [0.28, 0.88], [0.28, 0.92], [0, 0.92]], 0x1e3328, 24);
    for (const y of [0.2, 0.55]) k.tube('brass', 0, y, 0, 0.252, 0.252, 0.03, 0xb08a3a, 24, true);
    // Domed lid with the slot under it.
    k.tube('trim', 0, 0.92, 0, 0.26, 0.26, 0.14, 0x0c0d0e, 24, true);
    k.add('paint', new THREE.SphereGeometry(0.29, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).translate(0, 1.06, 0), 0x1e3328);
    k.box('trim', 0, 0.96, -0.24, 0.3, 0.08, 0.06, 0x050505);
  },

  aboard: (k, f) => aBoard(k, 0, 0, 0, 0, f.chalk1!),
  // Step 540: the frame is one for all of them, as a tree's grille is.
  aboard_frame: (k) => aBoard(k, 0, 0, 0, 0, '', 'frame'),
  ...Object.fromEntries(SAYS.map((_, i) => [`aboard${i + 1}`, (k: Kit, f: Record<string, string>) => aBoard(k, 0, 0, 0, 0, f[`chalk${i + 1}`]!, 'face')])),

  // GFX-MAP, step 111 (src/map/tables.ts): a marble top for two, and a barrel to stand round.
  table: (k) => cafeSet(k, 0, 0, 0, 0, new Rng(5)),
  ...STAND_MODELS,
  ...DROP_MODELS,
  ...PEDICAB_MODELS,
  ...KERB_MODELS,
  ...HIRE_MODELS,
  barrel: (k) => {
    lathe(k, 'timber', [[0.25, 0], [0.29, 0.2], [0.315, 0.45], [0.29, 0.7], [0.25, 0.9]], 0x6e4a2a, 20);
    for (const [y, r] of [[0.05, 0.264], [0.24, 0.302], [0.63, 0.306], [0.82, 0.272]] as const) k.tube('iron', 0, y, 0, r, r, 0.045, 0x2a2c2e, 20, true);
    k.tube('timber', 0, 0.9, 0, 0.35, 0.35, 0.045, 0x4a2f1a, 28);
    // What was left on it: two pints, one of them nearly finished, a beer mat and an ashtray.
    for (const [x, z, h] of [[0.12, 0.1, 0.12], [-0.15, -0.04, 0.03]] as const) {
      // (Step 616: the beer up against the glass and the glass only above it: seen through both its sides it was cocoa.)
      const r = (y: number): number => 0.032 + (0.01 * y) / 0.15;
      const froth = h > 0.1 ? 0.018 : 0.004;
      k.tube('gloss', x, 0.947, z, r(0), r(h), h, 0xc07a1e, 14);
      k.tube('card', x, 0.947 + h, z, r(h), r(h + froth), froth, 0xf4ecd8, 14);
      k.tube('glassware', x, 0.947 + h + froth, z, r(h + froth), r(0.15), 0.15 - h - froth, 0xe6eef0, 14, true);
    }
    k.box('card', 0.02, 0.946, -0.2, 0.1, 0.004, 0.1, 0xc8402a);
    k.tube('chrome', -0.02, 0.946, 0.22, 0.05, 0.06, 0.022, 0x9a9da0, 14);
  },

  // GFX-MAP, step 34: two wheeled bins against the wall (src/map/backStreets.ts), lids not quite shut. Faces -z, back at +z.
  wheelie: (k) => {
    for (const [x, body, lid, tip] of [[-0.33, 0x1f4a32, 0x1a3d2a, 0], [0.31, 0x3a3f44, 0x2c3034, 0.16]] as const) {
      k.box('plastic', x, 0.06, 0, 0.5, 0.9, 0.58, body, 0.05);
      // The rim, the lid on its hinge, the handle behind.
      k.box('plastic', x, 0.93, 0, 0.56, 0.045, 0.64, body, 0.015);
      k.move(x, 0.975, 0.32, () => k.box('plastic', 0, 0, -0.33, 0.57, 0.04, 0.66, lid, 0.015), 0, tip);
      k.rod('plastic', [x - 0.2, 0.93, 0.36], [x + 0.2, 0.93, 0.36], 0.018, lid);
      for (const e of [-0.24, 0.24]) k.add('trim', new THREE.CylinderGeometry(0.1, 0.1, 0.045, 12).rotateZ(Math.PI / 2).translate(x + e, 0.1, 0.27), 0x101112);
      // The number painted on by whoever it belongs to.
      k.box('trim', x, 0.55, -0.292, 0.16, 0.12, 0.004, 0xe9e6dc);
    }
  },

  // A heap of sacks out for the morning, and flattened boxes under one.
  sacks: (k) => {
    k.box('timber', 0.34, 0, 0.02, 0.62, 0.025, 0.46, 0xb08a5a);
    k.box('timber', 0.3, 0.025, 0.04, 0.56, 0.025, 0.5, 0xa37d50);
    ([[-0.3, 0.08, 0.3, 0.78, 0x141516], [0.12, 0.12, 0.27, 0.85, 0x1b1c1e], [-0.08, -0.18, 0.24, 0.7, 0x141516], [0.42, 0.02, 0.22, 0.8, 0xc8651f]] as const).forEach(([x, z, r, sy, c], i) => sack(k, x, x === 0.42 ? 0.05 : 0, z, r, sy, c, i));
  },

  // Step 409: a kitchen's boxes: a bundle of flat ones tied against the wall, whole ones with their flaps up, and what was in them.
  cartons: (k) => {
    const CARD = [0xb08a5a, 0xa37d50, 0xbd9868, 0x98744a] as const;
    for (let i = 0; i < 7; i++) k.move(-0.3 + i * 0.006, 0, 0.12 + i * 0.026, () => k.box('canvas', 0, 0, 0, 0.62 - (i % 3) * 0.05, 0.86 - (i % 4) * 0.07, 0.014, CARD[i % 4]!), 0, 0.12);
    k.move(-0.3, 0, 0.1, () => {
      k.box('plastic', 0, 0.4, 0.09, 0.64, 0.012, 0.215, 0xdfe4e8);
      k.box('plastic', 0.05, 0.004, 0.09, 0.012, 0.87, 0.215, 0xdfe4e8);
    }, 0, 0.12);
    const carton = (w: number, h: number, d: number, c: number, open: boolean): void => {
      k.box('canvas', 0, 0, 0, w, h, d, c, 0.004);
      // The tape down its middle, and a label.
      k.box('plastic', 0, h * 0.55, -d / 2 - 0.001, 0.05, h * 0.45, 0.003, 0xd9c49a);
      k.box('plastic', w * 0.27, h * 0.2, -d / 2 - 0.001, w * 0.28, h * 0.26, 0.003, 0xeeeae0);
      if (!open) return k.box('plastic', 0, h, 0, 0.05, 0.003, d, 0xd9c49a);
      k.box('trim', 0, h, 0, w - 0.03, 0.002, d - 0.03, 0x2a1f14);
      for (const s of [-1, 1]) {
        k.move((s * w) / 2, h, 0, () => k.box('canvas', s * 0.06, 0, 0, 0.12, 0.006, d - 0.01, c), 0, 0, s * 0.55);
        k.move(0, h, (s * d) / 2, () => k.box('canvas', 0, 0, s * 0.06, w - 0.01, 0.006, 0.12, c), 0, -s * 0.7);
      }
    };
    k.move(0.28, 0, 0.1, () => carton(0.5, 0.36, 0.4, CARD[0], false), 0.08);
    k.move(0.3, 0.363, 0.12, () => carton(0.36, 0.26, 0.3, CARD[2], true), -0.22);
    k.move(-0.12, 0, -0.14, () => carton(0.34, 0.24, 0.28, CARD[1], true), 0.35);
    // A sack for glass and tins, that one can see into.
    sack(k, 0.5, 0, -0.16, 0.17, 0.85, 0x8fb0b8, 5);
  },

  // Step 409: what somebody no longer wants: a mattress stood against the wall, a kitchen chair with a television on it, a lamp gone over sideways.
  castoff: (k) => {
    k.move(-0.2, 0, 0.1, () => {
      const [W, H, D] = [0.88, 1.82, 0.17];
      k.box('canvas', 0, 0.01, 0, W, H, D, 0xd9d2c0, 0.045);
      for (const z of [-1, 1]) for (const [x, y, w, h] of [[0, 0.03, W - 0.05, 0.022], [0, H - 0.03, W - 0.05, 0.022], [-W / 2 + 0.025, 0.04, 0.022, H - 0.06], [W / 2 - 0.025, 0.04, 0.022, H - 0.06]] as const) k.box('canvas', x, y, (z * D) / 2, w, h, 0.018, 0x5f7690, 0.006);
      // The ticking, the buttons that hold it, and what was once tea.
      for (let i = -3; i <= 3; i++) k.box('canvas', i * 0.115, 0.07, -D / 2 - 0.001, 0.02, H - 0.13, 0.004, 0x8a9cae);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) k.ball('canvas', (i - 1) * 0.26, 0.24 + j * 0.34, -D / 2 - 0.002, 0.018, 0x5f7690, 0.5, 8);
      k.move(0.17, 1.2, -D / 2 - 0.004, () => k.add('canvas', new THREE.CylinderGeometry(0.13, 0.13, 0.002, 14).rotateX(Math.PI / 2).scale(1, 0.8, 1), 0xb39a6c));
    }, 0.03, 0.12);
    k.move(0.36, 0, -0.06, () => {
      const WOOD = 0x8a5c34;
      for (const x of [-0.17, 0.17]) {
        k.rod('timber', [x, 0, -0.16], [x * 0.95, 0.44, -0.15], 0.017, WOOD, 7);
        k.rod('timber', [x, 0, 0.18], [x, 0.9, 0.22], 0.017, WOOD, 7);
      }
      k.box('timber', 0, 0.43, 0, 0.4, 0.03, 0.38, WOOD, 0.01);
      for (const y of [0.62, 0.8]) k.box('timber', 0, y, 0.205, 0.36, 0.06, 0.02, WOOD, 0.008);
      // The set: its glass to the street, two knobs, a grille, its aerial at an angle.
      k.move(0, 0.46, -0.02, () => {
        k.box('timber', 0, 0, 0, 0.46, 0.35, 0.3, 0x4a3020, 0.02);
        k.box('plastic', -0.05, 0.045, -0.152, 0.31, 0.26, 0.012, 0xb9b2a0, 0.02);
        k.box('gloss', -0.05, 0.065, -0.16, 0.265, 0.22, 0.012, 0x1c2624, 0.03);
        for (const y of [0.25, 0.18]) k.add('chrome', new THREE.CylinderGeometry(0.02, 0.022, 0.024, 12).rotateX(Math.PI / 2).translate(0.17, y, -0.16), 0xc4c8ca);
        for (let i = 0; i < 5; i++) k.box('trim', 0.17, 0.05 + i * 0.018, -0.152, 0.07, 0.006, 0.006, 0x14100c);
        for (const [x, y] of [[-0.2, 0.3], [0.13, 0.33]] as const) k.rod('chrome', [0, 0.35, 0.04], [x, 0.35 + y, 0.06], 0.004, 0xc4c8ca, 5);
      }, 0.12);
    }, -0.18);
    // The lamp, against the mattress.
    k.rod('brass', [-0.48, 0.02, -0.2], [-0.56, 1.24, 0.06], 0.012, 0x9a7a3c, 7);
    k.tube('brass', -0.48, 0, -0.2, 0.12, 0.1, 0.025, 0x9a7a3c, 16);
    k.move(-0.565, 1.17, 0.065, () => k.tube('canvas', 0, 0, 0, 0.17, 0.1, 0.22, 0xc77f5a, 16, true), 0, 0.2, 0.24);
  },

  post_box: (k) => {
    lathe(k, 'gloss', [[0.28, 0], [0.3, 0.02], [0.3, 0.2], [0.26, 0.24], [0.255, 1.2], [0.3, 1.24], [0.33, 1.3], [0.33, 1.36], [0.28, 1.4], [0.22, 1.5], [0.1, 1.56], [0, 1.58]], RED, 28);
    k.tube('trim', 0, 0, 0, 0.3, 0.3, 0.2, 0x141414, 28, true);
    // The slot, its hood, and a plate with the collection times.
    k.box('gloss', 0, 1.06, -0.24, 0.26, 0.04, 0.06, RED, 0.01);
    k.box('trim', 0, 1.02, -0.245, 0.22, 0.03, 0.04, 0x050505);
    k.box('plastic', 0, 0.62, -0.255, 0.18, 0.22, 0.01, 0xeeeae0, 0.004);
  },

  // Step 319: in a garden: a fluted post no taller than two people, leaves at its neck, a globe with a crown on it.
  garden_lamp: (k) => {
    const T = GFX.gardenLamp.tall;
    lathe(k, 'iron', [[0.16, 0], [0.16, 0.08], [0.12, 0.13], [0.1, 0.5], [0.12, 0.54], [0.07, 0.66], [0.055, 0.7], [0.045, T - 0.5], [0.065, T - 0.46], [0.045, T - 0.4], [0.06, T - 0.28], [0.11, T - 0.2], [0.1, T - 0.17]], BLACK, 20);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      k.rod('iron', [Math.cos(a) * 0.055, 0.7, Math.sin(a) * 0.055], [Math.cos(a) * 0.046, T - 0.5, Math.sin(a) * 0.046], 0.007, BLACK, 5);
    }
    // The bar a ladder leans on.
    k.rod('iron', [-0.26, T - 0.6, 0], [0.26, T - 0.6, 0], 0.012, BLACK, 6);
    for (const s of [-1, 1]) k.ball('iron', s * 0.27, T - 0.6, 0, 0.022, BLACK, 1, 8);
    k.ball('lamp', 0, T, 0, 0.19, 0xffe0ae, 1, 18);
    lathe(k, 'iron', [[0.1, T + 0.165], [0.11, T + 0.19], [0.05, T + 0.22], [0.02, T + 0.28], [0, T + 0.31]], BLACK, 14);
  },

  // Step 296: on the ceiling of a passage: a round plate, a dome of thick glass in a cage, and the pipe its wire comes along in. `y` 0 is the ceiling.
  passage_lamp: (k) => {
    k.tube('iron', 0, -0.05, 0, 0.17, 0.17, 0.05, 0x26292b, 18);
    k.ball('lamp', 0, -0.07, 0, 0.125, 0xfff2dc, 0.95, 16);
    k.tube('iron', 0, -0.13, 0, 0.142, 0.142, 0.014, 0x26292b, 18, true);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI;
      const at = (t: number): [number, number, number] => [Math.cos(a) * Math.cos(t) * 0.142, -0.06 - Math.sin(t) * 0.138, Math.sin(a) * Math.cos(t) * 0.142];
      bar(k, Array.from({ length: 5 }, (_, q) => at((q / 4) * Math.PI)), 0.006, 0x26292b, 'iron');
    }
    k.rod('iron', [0, -0.022, 0.16], [0, -0.022, 1.6], 0.014, 0x3a3d3f, 8);
    k.rod('iron', [0, -0.022, -0.16], [0, -0.022, -1.6], 0.014, 0x3a3d3f, 8);
  },

  // Step 361: on the wall of a court or a lane: a plate, a bracket with a scroll under it, a square lantern hung from it. `y` 0 is the middle of the lantern, +z the wall.
  wall_lamp: (k) => {
    const L = -0.42;
    k.box('iron', 0, 0.02, -0.012, 0.09, 0.4, 0.024, BLACK, 0.008);
    for (const y of [0.06, 0.38]) k.ball('iron', 0, y, -0.028, 0.014, BLACK, 0.6, 8);
    k.rod('iron', [0, 0.36, 0], [0, 0.36, L - 0.03], 0.013, BLACK, 8);
    bar(k, Array.from({ length: 9 }, (_, i) => { const t = (i / 8) * Math.PI * 0.5; return [0, 0.06 + Math.sin(t) * 0.28, -0.02 - (1 - Math.cos(t)) * 0.27]; }), 0.009, BLACK, 'iron');
    k.ball('iron', 0, 0.36, L - 0.04, 0.022, BLACK, 1, 8);
    k.rod('iron', [0, 0.36, L], [0, 0.29, L], 0.009, BLACK, 6);
    // Four panes, wider at the top, between their bars; a roof with a vent; the light in it.
    const [lo, hi, y0, y1] = [0.075, 0.125, -0.17, 0.13];
    for (let i = 0; i < 4; i++) {
      const c = (r: number, y: number, q: number): [number, number, number] => { const a = ((i + q) / 4) * Math.PI * 2 + Math.PI / 4; return [Math.cos(a) * r * Math.SQRT2, y, L + Math.sin(a) * r * Math.SQRT2]; };
      k.rod('iron', c(lo, y0, 0), c(hi, y1, 0), 0.008, BLACK, 5);
      k.rod('iron', c(hi, y1, 0), c(hi, y1, 1), 0.01, BLACK, 5);
      k.rod('iron', c(lo, y0, 0), c(lo, y0, 1), 0.009, BLACK, 5);
      k.poly('lanternGlass', [c(lo, y0, 0), c(lo, y0, 1), c(hi, y1, 1), c(hi, y1, 0)], 0xffe2b0);
    }
    k.move(0, 0, L, () => {
      k.move(0, 0, 0, () => k.tube('iron', 0, y1, 0, 0.2, 0.05, 0.11, BLACK, 4), Math.PI / 4);
      k.tube('iron', 0, y1 + 0.11, 0, 0.045, 0.045, 0.035, BLACK, 10);
      k.tube('iron', 0, y1 + 0.145, 0, 0.06, 0.01, 0.03, BLACK, 10);
      k.tube('iron', 0, y0 - 0.03, 0, 0.03, 0.08, 0.03, BLACK, 8);
      k.ball('lamp', 0, -0.03, 0, 0.055, 0xffe0ae, 1.4, 12);
    });
  },

  belisha: (k) => {
    for (let i = 0; i < 8; i++) k.tube('paint', 0, i * 0.3, 0, 0.065, 0.065, 0.3, i % 2 ? 0xf2f0ea : 0x17181a, 16);
    k.tube('iron', 0, 0, 0, 0.1, 0.08, 0.12, 0x17181a, 16);
    k.tube('iron', 0, 2.4, 0, 0.06, 0.1, 0.1, 0x17181a, 16);
    k.ball('pr:beacon', 0, 2.72, 0, 0.26, 0xffa52e, 1, 20);
  },

  signal: (k) => {
    lathe(k, 'iron', [[0.11, 0], [0.11, 0.08], [0.08, 0.12], [0.07, 3.6], [0, 3.62]], 0x17191b, 16);
    k.box('paint', 0, 2.5, -0.06, 0.52, 1.24, 0.03, 0xe9e6dc, 0.02);
    // Step 228: black behind, with what holds it to the pole, and a cable down into it. It was a blank white board.
    k.box('paint', 0, 2.51, -0.036, 0.5, 1.22, 0.026, 0x17191b, 0.01);
    for (const y of [2.72, 3.4]) k.box('iron', 0, y, 0.005, 0.24, 0.06, 0.17, 0x232629, 0.01);
    k.box('paint', 0.12, 2.86, 0.03, 0.12, 0.34, 0.1, 0x1d2022, 0.02);
    bar(k, [[0.12, 2.86, 0.04], [0.12, 2.72, 0.05], [0.05, 2.62, 0.05], [0.04, 2.5, 0.04]], 0.012, 0x0f1011, 'plastic');
    // For people crossing: over the road, which is on this side of the post (`SignalView` lights the men).
    k.box('paint', -0.165, 1.98, 0, 0.17, 0.52, 0.26, 0x17191b, 0.02);
    k.box('iron', -0.08, 2.18, 0, 0.1, 0.05, 0.1, 0x232629, 0.008);
    for (const y of [LIGHTS.man.red, LIGHTS.man.green]) {
      k.add('gloss', new THREE.CircleGeometry(0.095, 20).rotateY(-Math.PI / 2).translate(-0.2525, y, 0), 0x08090a);
      k.box('paint', -0.31, y + 0.1, 0, 0.13, 0.012, 0.23, 0x121315, 0.004);
      for (const s of [-1, 1]) k.box('paint', -0.29, y - 0.02, s * 0.11, 0.09, 0.13, 0.012, 0x121315, 0.004);
    }
    k.box('paint', 0, 2.53, -0.08, 0.46, 1.18, 0.03, 0x121315, 0.02);
    k.box('paint', 0, 2.58, -0.22, 0.3, 1.1, 0.22, 0x17191b, 0.03);
    for (const [y, mat, c] of [[3.4, 'gloss', 0x3a0f0c], [3.05, 'gloss', 0x3a2a10], [2.7, 'gloss', 0x0f2c1a]] as const) {
      // Dark: the lit one is laid over it (step 217, `SignalView`).
      k.add(mat, new THREE.CircleGeometry(0.1, 20).rotateY(Math.PI).translate(0, y + 0.1, -0.335), c);
      k.add('paint', new THREE.CylinderGeometry(0.13, 0.13, 0.16, 20, 1, true, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, y + 0.12, -0.41), 0x121315);
    }
    // A push button box at hand height.
    k.box('plastic', 0, 1.05, -0.09, 0.16, 0.26, 0.1, 0xd8cf3a, 0.02);
    k.box('plastic', 0, 1.15, -0.142, 0.12, 0.13, 0.008, 0x15171a, 0.004);
    k.add('chrome', new THREE.CylinderGeometry(0.022, 0.026, 0.016, 16).rotateX(Math.PI / 2).translate(0, 1.1, -0.146), 0xc9c9c4);
  },

  // Step 332: a rack with a bicycle locked to it.
  ...Object.fromEntries(LOCKED.map((_, i) => [`bike_rack${i + 1}`, ((k) => (rack(k), lockedBike(k, i + 1))) as Model])),
  works_tent: worksTent,
  works_heap: worksHeap,

  bike_rack: rack,

  bus_stop: (k, f) => {
    // The flag on its pole.
    lathe(k, 'iron', [[0.07, 0], [0.065, 0.1], [0.05, 2.95], [0, 2.97]], 0x2a2e31, 14);
    k.box('plastic', 0.33, 2.1, 0, 0.6, 0.76, 0.04, 0xeeece6, 0.01);
    for (const s of [-1, 1]) k.add(f.busFlag!, new THREE.PlaneGeometry(0.56, 0.72).rotateY(s > 0 ? 0 : Math.PI).translate(0.33, 2.48, s * 0.022));
    // Shelter: a steel frame, glass back and end, a roof, a perch and a lit advert.
    for (const x of [0.5, 3.3]) for (const z of [0.35, 1.5]) k.box('iron', x, 0, z, 0.08, 2.3, 0.08, 0x3a3f42, 0.01);
    k.box('iron', 1.9, 2.3, 0.92, 3.0, 0.12, 1.4, 0x2a2e31, 0.02);
    k.box('glass', 1.9, 2.42, 0.92, 2.9, 0.02, 1.3, 0xffffff);
    k.box('glass', 1.9, 0.12, 1.5, 2.7, 2.1, 0.02, 0xffffff);
    for (const y of [0.12, 1.2, 2.22]) k.box('iron', 1.9, y, 1.5, 2.8, 0.04, 0.05, 0x3a3f42);
    k.box('iron', 3.3, 0.12, 0.92, 0.1, 2.1, 1.1, 0x3a3f42, 0.01);
    for (const s of [-1, 1]) k.add(f.poster!, new THREE.PlaneGeometry(1.0, 1.7).rotateY(Math.PI / 2 * s).translate(3.3 + s * 0.052, 1.17, 0.92));
    k.box('iron', 1.6, 0.62, 1.35, 2.0, 0.05, 0.18, 0xa3221c, 0.02);
    for (const x of [0.8, 2.4]) k.box('iron', x, 0, 1.4, 0.05, 0.62, 0.05, 0x3a3f42);
  },
};

/** The planters' model names, one a planting: the first is plain `planter`. */
const PLANTERS = PLANTER.plantings.map((_, i) => (i ? `planter${i}` : 'planter'));

export const fineKey = (p: NavProp): string => (p.type === 'lamp' && p.s === 1 ? 'lamp1' : p.type === 'edge_sign' ? `edge_sign_${EDGE_SIDES[p.s ?? 0]}` : p.type === 'cut_sign' ? CUT_SIGNS[p.s ?? 0]! : p.type === 'planter' ? PLANTERS[plantingOf(p.x, p.z, PLANTERS.length)]! : p.type === 'bike_rack' && p.s ? `bike_rack${p.s}` : p.type === 'aboard' && p.s ? `aboard${p.s}` : p.type);

/** Step 155: the posts at the cut-throughs the same way (`s`: which of `CUT_SIGNS`). */
export const cutSignProps = (cuts: readonly Cut[]): NavProp[] =>
  cuts.flatMap((c) => c.signs.map((q) => ({ type: 'cut_sign', x: q.x, z: q.z, h: q.h, s: (c.kind === 'mews' ? 2 : 0) + (q.out ? 1 : 0) })));

/** Step 156: and a ride shop's signs. */
export const rideSignProps = (venues: readonly { kind: string; x: number; z: number; h: number }[]): NavProp[] =>
  venues.filter((v) => v.kind === 'bikes').map(({ x, z, h }) => ({ type: 'ride_sign', x, z, h }));

/** Step 259: and what stands beyond them. */
export const edgeWorkProps = (works: readonly { x: number; z: number; h: number; y: number; kind: 'tent' | 'heap' }[]): NavProp[] =>
  works.map(({ x, z, h, y, kind }) => ({ type: `works_${kind}`, x, z, h, y }));

/** The closure boards round the map as props (`s`: which side's wording), so they get a fine model like the rest. */
export const edgeSignProps = (signs: readonly { x: number; z: number; h: number; y: number; side: string }[]): NavProp[] =>
  signs.map((q) => ({ type: 'edge_sign', x: q.x, z: q.z, y: q.y, h: q.h, s: Math.max(0, EDGE_SIDES.indexOf(q.side as (typeof EDGE_SIDES)[number])) }));

const REACH = GFX.props.reach;
const STEP = GFX.props.step;

interface Kind {
  meshes: THREE.InstancedMesh[];
  /** Indices into props. */
  all: number[];
  /** Some of them are taken in at night (step 539). */
  day: boolean;
}

/** Everything in FINE_PROPS near the camera, instanced, one model per kind. */
export class FineProps {
  readonly root = new THREE.Group();
  private readonly kinds = new Map<string, Kind>();
  private readonly grid = new Map<string, number[]>();
  private readonly mats: THREE.Matrix4[] = [];
  private readonly key: string[] = [];
  private readonly band = fineBand(GFX.props);
  private readonly props: NavProp[];
  private lastX = Infinity;
  private lastY = 0;
  private lastZ = Infinity;
  /** Step 539 (`away`): not known yet; since when; and whether they are all in, or out. */
  private shut: boolean | null = null;
  private since = 0;
  private settled = true;

  constructor(
    props: readonly NavProp[],
    kerb: number,
    materials: Map<string, THREE.Material>,
    /** Hide the low models inside this circle. */
    private readonly hide: (x: number, z: number, r: number, from?: number, to?: number) => void,
  ) {
    this.root.name = 'fineProps';
    const f = faces(materials);
    wellMaterials(materials);
    propLights(materials);
    const band = this.band;
    const count = new Map<string, number>();
    const day = new Set<string>();
    props.forEach((p, i) => {
      const key = p.type === 'tree' ? TREE(treeKind(i)) : fineKey(p);
      this.key.push(key);
      const m = new THREE.Matrix4().makeRotationY(-(p.h ?? hash(i) * Math.PI * 2));
      if (p.wide) m.scale(new THREE.Vector3(p.wide, 1, 1));
      // A tree is as big as the far one it takes over from.
      if (p.type === 'tree') m.scale(new THREE.Vector3(treeScale(i, p.room), treeRise(i, p.room), treeScale(i, p.room)));
      this.mats.push(m.setPosition(p.x, p.type === 'tree' ? kerb : p.y ?? kerb, p.z));
      if (!FINE_PROPS.has(p.type)) return;
      count.set(key, (count.get(key) ?? 0) + 1);
      if (p.day) day.add(key);
      const g = `${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`;
      const l = this.grid.get(g);
      if (l) l.push(i);
      else this.grid.set(g, [i]);
    });
    // Step 287: what each tree stands in is a model of its own, one for all the kinds of tree.
    this.props = [...props];
    props.forEach((p, i) => {
      if (p.type !== 'tree') return;
      const key = p.soft ? 'tree_earth' : 'tree_grille';
      const n = this.props.push(p) - 1;
      this.key[n] = key;
      const wide = treeScale(i, p.room);
      this.mats[n] = new THREE.Matrix4().makeRotationY(-(p.along ?? 0)).scale(new THREE.Vector3(wide, 1, wide)).setPosition(p.x, kerb, p.z);
      count.set(key, (count.get(key) ?? 0) + 1);
      this.grid.get(`${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`)!.push(n);
    });
    props.forEach((p, i) => {
      if (p.type !== 'aboard' || !p.s) return;
      const n = this.props.push(p) - 1;
      this.key[n] = 'aboard_frame';
      this.mats[n] = this.mats[i]!;
      count.set('aboard_frame', (count.get('aboard_frame') ?? 0) + 1);
      if (p.day) day.add('aboard_frame');
      this.grid.get(`${Math.floor(p.x / 16)},${Math.floor(p.z / 16)}`)!.push(n);
    });
    for (const [key, n] of count) {
      const model = MODELS[key];
      if (!model) continue;
      const k = new Kit();
      model(k, f);
      const group = k.build(materials);
      const meshes: THREE.InstancedMesh[] = [];
      for (const o of group.children) {
        const m = o as THREE.Mesh;
        const im = new THREE.InstancedMesh(m.geometry, m.material, n);
        im.name = `prop_${key}_${m.name}`;
        im.count = 0;
        im.visible = false;
        // Step 124: by the sphere round those of its kind that are near by (set in `update`), for each camera there is.
        im.boundingSphere = new THREE.Sphere();
        // What is under the pavement throws no shadow (see `below`).
        im.castShadow = m.castShadow && (m.material as THREE.Material).userData.below !== true && !/^aboard\d/.test(key);
        im.receiveShadow = true;
        // It gives way to the far model a pixel at a time, by distance: the same band for every one of them.
        dissolvable(im.material as THREE.Material);
        // Step 130: and the street lamps light it, unless it is glass, a lamp or under the pavement.
        const mat = im.material as THREE.Material;
        if (mat.type === 'MeshStandardMaterial' && !mat.transparent && mat.userData.below !== true) lampLit(mat, 'prop');
        const fade = new Float32Array(n * 4);
        for (let q = 0; q < n; q++) fade.set([LENS_CLEAR, 0, band.from, band.to], q * 4);
        im.geometry.setAttribute('aDissolve', new THREE.InstancedBufferAttribute(fade, 4));
        meshes.push(im);
        this.root.add(im);
      }
      this.kinds.set(key, { meshes, all: [], day: day.has(key) });
    }
  }

  /** Step 539: whether the shops that shut have, and the time (`dissolveTime`): what they had out goes in over a moment, and comes back. */
  away(shut: boolean, now: number): void {
    if (this.shut === null) [this.shut, this.since] = [shut, -Infinity];
    else if (shut !== this.shut) {
      [this.shut, this.since, this.settled] = [shut, now, false];
      this.lastX = Infinity;
    }
    const part = Math.min(1, Math.max(0, (now - this.since) / DISSOLVE.town));
    away.value = shut ? part : 1 - part;
    if (part < 1 || this.settled) return;
    this.settled = true;
    this.lastX = Infinity;
  }

  update(at: THREE.Vector3): void {
    if (Math.hypot(at.x - this.lastX, at.z - this.lastZ, at.y - this.lastY) < STEP) return;
    this.lastY = at.y;
    this.lastX = at.x;
    this.lastZ = at.z;
    for (const k of this.kinds.values()) k.all.length = 0;
    const r = Math.ceil(REACH / 16);
    const gx = Math.floor(at.x / 16);
    const gz = Math.floor(at.z / 16);
    for (let i = gx - r; i <= gx + r; i++)
      for (let j = gz - r; j <= gz + r; j++)
        for (const n of this.grid.get(`${i},${j}`) ?? []) {
          const p = this.props[n]!;
          if (p.day && this.shut && this.settled) continue;
          if (Math.hypot(p.x - at.x, p.z - at.z) < REACH) this.kinds.get(this.key[n]!)?.all.push(n);
        }
    for (const k of this.kinds.values())
      for (const m of k.meshes) {
        k.all.forEach((n, i) => m.setMatrixAt(i, this.mats[n]!));
        if (k.day) {
          const fade = m.geometry.getAttribute('aDissolve') as THREE.InstancedBufferAttribute;
          k.all.forEach((n, i) => (this.props[n]!.day && !this.settled ? fade.setXY(i, this.since, this.shut ? -1 : 1) : fade.setXY(i, LENS_CLEAR, 0)));
          fade.needsUpdate = true;
        }
        m.count = k.all.length;
        // One with nobody home is still sorted, bound and set up, three times a frame.
        m.visible = m.count > 0;
        if (m.visible) m.computeBoundingSphere();
        m.instanceMatrix.needsUpdate = true;
      }
    this.hide(at.x, at.z, hideRadius(this.band.hide, at.y), this.band.from, this.band.to);
  }
}

/**
 * One water-filled barrier panel to the slice standard: a moulded body, interlocking lugs, reflective bands, a filler cap.
 * There are 638 of them and a street end shows a hundred: kept light (GFX-MAP; it was 3,924 triangles each).
 */
export function barrierPanel(length: number): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  const k = new Kit();
  const L = length;
  // The section: a wide splayed foot, a near-upright body, a rounded top; run along x.
  const s = new THREE.Shape();
  s.moveTo(-0.23, 0);
  s.lineTo(0.23, 0);
  s.lineTo(0.22, 0.08);
  s.lineTo(0.13, 0.36);
  s.lineTo(0.115, 0.9);
  s.quadraticCurveTo(0.11, 1.0, 0, 1.0);
  s.quadraticCurveTo(-0.11, 1.0, -0.115, 0.9);
  s.lineTo(-0.13, 0.36);
  s.lineTo(-0.22, 0.08);
  s.closePath();
  const body = new THREE.ExtrudeGeometry(s, { depth: L * 0.96, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.012, bevelSegments: 1, curveSegments: 3 });
  k.add('plastic', body.rotateY(Math.PI / 2).translate(-L * 0.48, 0, 0), 0xe06a28);
  // Reflective bands on both faces, a fork pocket under each end, a lug to lock to the next.
  for (const side of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = -L * 0.36 + i * L * 0.24;
      k.box('plastic', x, 0.46, side * 0.146, L * 0.2, 0.26, 0.012, i % 2 ? 0xc03020 : 0xf2efe6);
    }
  for (const x of [-L * 0.28, L * 0.28]) k.box('plastic', x, 0.0, 0, 0.32, 0.09, 0.47, 0x7a3414);
  for (const x of [-L * 0.5, L * 0.5]) for (const y of [0.25, 0.75]) k.box('plastic', x, y, 0, 0.08, 0.12, 0.12, 0xc85a22);
  k.tube('plastic', 0, 0.98, 0, 0.07, 0.07, 0.05, 0xd8d0c0, 8);
  // A hand hold through the top.
  k.box('plastic', -L * 0.3, 0.86, 0, 0.3, 0.06, 0.26, 0x2a1408);
  const m = new Map<string, THREE.Material>([['plastic', new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, envMapIntensity: 0.4 })]]);
  const g = k.build(m).children[0] as THREE.Mesh;
  return { geometry: g.geometry, material: g.material as THREE.Material };
}
