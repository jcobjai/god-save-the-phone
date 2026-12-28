import * as THREE from 'three';
import { panel } from './slice';

/**
 * Leaded glass, a picture 0.8 m square laid by the metre: small panes in lead, diamonds or squares, no two quite of a green;
 * by night (`lit`) the light inside shows through them. Made once a name.
 */
export function leaded(mats: Map<string, THREE.Material>, square: boolean, lit: boolean): string {
  const key = `lmk:lead${square ? 'Sq' : ''}${lit ? 'Lit' : ''}`;
  if (mats.has(key)) return key;
  const N = 256;
  const draw = (glows: boolean) => (g: CanvasRenderingContext2D): void => {
    g.fillStyle = glows ? '#1a1206' : '#171b1b';
    g.fillRect(0, 0, N, N);
    const n = 4;
    const p = N / n;
    const pane = (x: number, y: number, i: number, j: number): void => {
      const a = Math.sin(((i + n) % n) * 12.9 + ((j + n * 2) % (n * 2)) * 78.2) * 43758.5;
      const v = a - Math.floor(a);
      g.fillStyle = glows ? `rgb(${215 + 40 * v}, ${160 + 45 * v}, ${84 + 50 * v})` : `rgb(${52 + 30 * v}, ${66 + 30 * v}, ${64 + 26 * v})`;
      const r = p / 2 - 2.5;
      g.beginPath();
      if (square) g.rect(x - r, y - r, r * 2, r * 2);
      else for (const [q, [dx, dy]] of ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const).entries()) g[q ? 'lineTo' : 'moveTo'](x + dx * r, y + dy * r);
      g.fill();
    };
    for (let j = -1; j <= n; j++)
      for (let i = -1; i <= n; i++) {
        pane((i + 0.5) * p, (j + 0.5) * p, i, j * 2);
        if (!square) pane(i * p, j * p, i, j * 2 + 1);
      }
  };
  const map = panel(N, N, draw(false), true);
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.18, side: THREE.DoubleSide, envMapIntensity: 0.9, vertexColors: true });
  map.repeat.set(1.25, 1.25);
  if (lit) {
    mat.emissive.set(0xffffff);
    mat.emissiveMap = panel(N, N, draw(true), true);
    mat.emissiveMap.repeat.set(1.25, 1.25);
    mat.userData.glows = 0.7;
    mat.emissiveIntensity = 0.7 * 0.12;
  }
  mats.set(key, mat);
  return key;
}
