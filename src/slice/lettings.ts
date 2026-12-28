import * as THREE from 'three';
import { LETTINGS } from '../config';
import type { Letting } from '../map/lettings';
import { Kit } from './kit';
import type { MergePlan } from './merge';
import { face } from './props';
import type { Piece } from './signature';

const L = LETTINGS;
const [WIDE, TALL] = L.board;

/** One board: a post held off the wall (z = 0) by two straps, and a panel standing out along z, `words` on both its faces. */
export function letBoard(k: Kit, words: string): void {
  const z = 0.16;
  k.box('timber', 0, -0.35, z, 0.07, TALL + 0.6, 0.07, 0xd8d2c2);
  for (const y of [-0.2, TALL + 0.02]) k.box('iron', 0, y, z / 2, 0.05, 0.05, z, 0x2b2d30);
  k.box('paint', 0, 0, z + 0.035 + WIDE / 2, 0.018, TALL, WIDE, 0xf1ede2);
  for (const s of [1, -1]) k.add(words, new THREE.PlaneGeometry(WIDE, TALL).rotateY((s * Math.PI) / 2).translate(s * 0.0105, TALL / 2, z + 0.035 + WIDE / 2));
}

function painted(mats: Map<string, THREE.Material>, i: number): string {
  const [head, say] = L.words[i]!;
  const [ground, ink] = L.colours[i % L.colours.length]!;
  return face(mats, `let:${i}`, 256, Math.round((256 * TALL) / WIDE), (g, W, H) => {
    g.fillStyle = '#f1ede2';
    g.fillRect(0, 0, W, H);
    g.fillStyle = ground!;
    g.fillRect(0, 0, W, H * 0.6);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const line = (text: string, y: number, font: (px: number) => string, px: number): void => {
      let size = px;
      do g.font = font(size);
      while (g.measureText(text).width > W * 0.88 && (size -= 2) > 8);
      g.fillText(text, W / 2, y);
    };
    g.fillStyle = ink!;
    const lines = head!.split('/');
    lines.forEach((t, j) => line(t, H * 0.6 * ((j + 0.75) / (lines.length + 0.5)), (px) => `bold ${px}px 'Gill Sans', 'Gill Sans MT', sans-serif`, 92));
    g.fillStyle = '#23262b';
    say!.split('/').forEach((t, j) => line(t, H * (0.665 + j * 0.085), (px) => `italic ${px}px Georgia, serif`, 31));
    g.fillStyle = ground!;
    g.fillRect(W * 0.1, H * 0.82, W * 0.8, 2);
    line(L.agent, H * 0.9, (px) => `bold ${px}px Georgia, serif`, 26);
  });
}

export function buildLettings(places: readonly Letting[], kerb: number, mats: Map<string, THREE.Material>, plan?: MergePlan): Piece[] {
  return places.map(({ x, z, nx, nz }, i) => {
    const k = new Kit();
    k.move(x, kerb + L.foot, z, () => letBoard(k, painted(mats, i % L.words.length)), Math.atan2(nx, nz));
    const group = k.build(mats, plan);
    group.name = `let_${i}`;
    return { id: `let${i}`, x, z, group, see: L.see };
  });
}
