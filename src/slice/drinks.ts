import * as THREE from 'three';

/**
 * GFX-MAP, step 676: the cup and the pint in people's hands (held.ts). They were a paper cone with a ring on it, and two amber drums.
 * Now the cup has a foot, a belly and a thin lip, and what is in it is lighter at the edge; the pint has a thick foot of clear glass, the
 * bulge one holds it by, beer that is dark below and bright above, and a head that has been drunk from.
 */
type Ring = readonly [r: number, y: number, hex: number];
const N = 16;
/** Turned about y: `tone` lightens it by the angle. */
function turned(rings: readonly Ring[], tone: (t: number, i: number) => number): THREE.BufferGeometry {
  const [at, to]: number[][] = [[], []];
  const put = (j: number, i: number): void => {
    const [r, y, hex] = rings[j]!;
    const t = (i / N) * Math.PI * 2;
    const c = new THREE.Color(hex).multiplyScalar(tone(t, j));
    at!.push(Math.cos(t) * r, y, Math.sin(t) * r);
    to!.push(c.r, c.g, c.b);
  };
  for (let j = 1; j < rings.length; j++) for (let i = 0; i < N; i++) {
    if (rings[j - 1]![0] > 0) for (const [a, b] of [[j - 1, i], [j, i], [j - 1, i + 1]] as const) put(a, b);
    if (rings[j]![0] > 0) for (const [a, b] of [[j - 1, i + 1], [j, i], [j, i + 1]] as const) put(a, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at!, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(to!, 3));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((at!.length / 3) * 2), 2));
  return g;
}
const WHITE = 0xf6f3ec;

export function cup(): THREE.BufferGeometry[] {
  const body = turned([[0, -0.041, 0xd8d4ca], [0.0185, -0.0425, 0xe0dcd2], [0.0195, -0.038, WHITE], [0.027, -0.031, WHITE], [0.0345, -0.012, WHITE], [0.0375, 0.012, WHITE], [0.0395, 0.0425, 0xffffff], [0.0372, 0.0425, 0xffffff], [0.0345, 0.028, 0xc8c2b4]], () => 1);
  const coffee = turned([[0.0345, 0.0295, 0xb8804a], [0.029, 0.03, 0x8a5226], [0.012, 0.0302, 0x5c3014], [0, 0.0302, 0xd8b088]], () => 1);
  // An ear for a finger, taller than it is wide.
  const ear = new THREE.TorusGeometry(0.0155, 0.0032, 5, 12, Math.PI * 1.25).rotateZ(-Math.PI * 0.625).scale(1, 1.2, 1).rotateY(Math.PI / 2).translate(0, 0.005, -0.0375).toNonIndexed();
  const c = new THREE.Color(WHITE);
  ear.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: ear.getAttribute('position').count }, () => [c.r, c.g, c.b]).flat(), 3));
  return [body, coffee, ear];
}

export function pint(): THREE.BufferGeometry[] {
  // The light comes through on one side, and stands in the glass as a stripe on the other.
  const shine = (t: number): number => 0.82 + 0.3 * Math.max(0, Math.cos(t - 0.7)) + 0.75 * Math.max(0, Math.cos(t - 2.4)) ** 24;
  const glass = turned([
    [0, -0.0745, 0xb8c4c6], [0.0288, -0.0755, 0xc8d4d6], [0.0298, -0.064, 0xe4eef0], [0.0299, -0.0635, 0x7a3c0a], [0.0325, -0.034, 0xa85c12], [0.0355, 0, 0xcc7e1c],
    [0.0372, 0.016, 0xe09a2c], [0.0408, 0.026, 0xf0b040], [0.0396, 0.0365, 0xeaa838], [0.0397, 0.037, 0xf4ead2], [0.0408, 0.0555, 0xfff8e8], [0.041, 0.056, 0xd4e0e2], [0.0424, 0.0765, 0xeef6f8],
  ], shine);
  const head = turned([[0.0405, 0.0535, 0xe8dcc0], [0.03, 0.0575, 0xfff8e8], [0.012, 0.0595, 0xfffaf0], [0, 0.058, 0xf4e8d0]], () => 1);
  return [glass, head];
}
