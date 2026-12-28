import { GFX } from '../config';
import { Rng } from '../core/rng';

/**
 * GFX-MAP, step 143: the paving as slabs, not as a picture. The picture is 3.6 m wide and was the same everywhere; both its
 * painter (`paving` in `src/slice/textures.ts`) and the ground's shader (`look.ts`) know from here where each slab in it lies,
 * so that each in the street has a shade of its own, and some are cracked, or are newer ones put in where a street was dug up.
 */
const S = GFX.slabs;
const T = GFX.setts;

/** Each row from the picture's top: where its slabs begin and how wide they are, as shares of its width. The last goes past its edge. */
export const SLABS: readonly (readonly { x: number; w: number }[])[] = Array.from({ length: S.rows }, (_, c) => {
  const r = new Rng(S.seed + c * 101);
  const row: { x: number; w: number }[] = [];
  const least = 1 / S.rows;
  const start = r.next() * 0.1;
  for (let x = start; x < start + 1 - 1e-6; ) {
    let w = least * (1 + r.next() * 0.75);
    if (start + 1 - (x + w) < least * 0.8) w = start + 1 - x;
    row.push({ x, w });
    x += w;
  }
  return row;
});
const MOST = Math.max(...SLABS.map((r) => r.length));

/** The slab at (x, z): which, how far along it (m) and how long it is (m). The shader's `slabAt`. */
export function slabAt(x: number, z: number): { id: string; a: number; w: number } {
  const [qx, qz] = [x / S.metres, z / S.metres];
  const row = Math.min(S.rows - 1, Math.floor((1 - (qz - Math.floor(qz))) * S.rows));
  let cell = Math.floor(qx);
  let along = qx - cell;
  if (along < SLABS[row]![0]!.x) {
    along++;
    cell--;
  }
  let i = 0;
  while (i + 1 < SLABS[row]!.length && along >= SLABS[row]![i + 1]!.x) i++;
  const q = SLABS[row]![i]!;
  return { id: `${cell},${Math.floor(qz)},${row},${i}`, a: (along - q.x) * S.metres, w: q.w * S.metres };
}

const n = (v: number): string => v.toFixed(4);
/** For a fragment shader: `slabWear(p, c, fine)`: the paving's colour `c` at `p` as its own slab has it; `fine`: how much ground a pixel covers. Needs `gfxNoise`. */
export const SLABS_GLSL = /* glsl */ `
const float SLAB_X[${S.rows * (MOST + 1)}] = float[](${SLABS.flatMap((row) => Array.from({ length: MOST + 1 }, (_, i) => n(row[i]?.x ?? row[0]!.x + 1))).join(', ')});
vec3 slabWear(vec2 p, vec3 c, vec2 fine) {
  vec2 q = p / ${n(S.metres)};
  vec2 cell = floor(q);
  float along = q.x - cell.x;
  float up = (1.0 - (q.y - cell.y)) * ${S.rows}.0;
  int row = min(${S.rows - 1}, int(up));
  int from = row * ${MOST + 1};
  if (along < SLAB_X[from]) { along += 1.0; cell.x -= 1.0; }
  int i = 0;
  for (int k = 1; k < ${MOST}; k++) if (along >= SLAB_X[from + k] && SLAB_X[from + k] < SLAB_X[from] + 0.9999) i = k;
  float wide = (SLAB_X[from + i + 1] - SLAB_X[from + i]) * ${n(S.metres)};
  vec2 at = vec2((along - SLAB_X[from + i]) * ${n(S.metres)}, fract(up) * ${n(S.metres / S.rows)});
  vec2 id = cell * vec2(7.0, 13.0) + vec2(float(i), float(row) * 1.7);
  float own = gfxHash(id);
  c *= ${n(1 - S.shade)} + ${n(S.shade * 2)} * own;
  // Put in later: another quarry's stone, and cleaner.
  float lately = gfxHash(id + 37.0);
  if (lately < ${n(S.newer)}) c = mix(c, vec3(dot(c, vec3(0.333))) * (lately < ${n(S.newer / 2)} ? vec3(1.24, 1.2, 1.12) : vec3(0.74, 0.77, 0.82)), 0.8);
  // Spilt and trodden in.
  float spilt = gfxNoise(p / 0.62 + 71.0) * 0.6 + gfxNoise(p / 0.17 + 3.0) * 0.25 + gfxNoise(p / 5.0) * 0.15;
  c *= 1.0 - ${n(S.stain)} * smoothstep(0.6, 0.74, spilt);
  float px = max(fine.x, fine.y);
  if (px < 0.05 && gfxHash(id + 11.0) < ${n(S.cracked)}) {
    float lean = (gfxHash(id + 23.0) - 0.5) * 1.6;
    float mid = wide * (0.3 + 0.4 * gfxHash(id + 5.0));
    float off = at.x - mid - lean * (at.y - ${n(S.metres / S.rows / 2)}) + (gfxNoise(p * 9.0) - 0.5) * 0.11 + (gfxNoise(p * 37.0) - 0.5) * 0.02;
    c *= 1.0 - 0.72 * (1.0 - smoothstep(0.0025, 0.0045 + px, abs(off))) * (1.0 - smoothstep(0.015, 0.05, px));
    // The two halves have settled apart.
    c *= off > 0.0 ? 1.03 : 0.95;
  }
  return c;
}
// Step 317: granite setts in courses across the street, each a colour of its own, higher in the middle than at its joints.
vec3 settsLaid(vec2 p, vec2 fine) {
  const vec3 STONE = vec3(${T.colour.map(n).join(', ')});
  float px = max(fine.x, fine.y);
  float course = floor(p.x / ${n(T.deep)});
  float along = p.y / ${n(T.wide)} + gfxHash(vec2(course, 3.0)) * 7.0;
  // No two quite of a length: each joint is out a little.
  float i = floor(along);
  float a = along - i;
  float left = (gfxHash(vec2(i, course)) - 0.5) * 0.36;
  float right = 1.0 + (gfxHash(vec2(i + 1.0, course)) - 0.5) * 0.36;
  if (a < left) { right = left; i -= 1.0; left = (gfxHash(vec2(i, course)) - 0.5) * 0.36 - 1.0; }
  else if (a > right) { left = right; i += 1.0; right = 2.0 + (gfxHash(vec2(i + 1.0, course)) - 0.5) * 0.36; }
  vec2 id = vec2(i, course);
  float x = fract(p.x / ${n(T.deep)}) * ${n(T.deep)};
  float edge = min(min(x, ${n(T.deep)} - x), min(a - left, right - a) * ${n(T.wide)});
  float own = gfxHash(id + 19.0);
  vec3 c = STONE * (1.0 + ${n(T.vary * 2)} * (own - 0.5));
  c *= gfxHash(id + 41.0) < 0.16 ? vec3(1.12, 0.98, 0.9) : gfxHash(id + 43.0) < 0.2 ? vec3(0.9, 0.97, 1.08) : vec3(1.0);
  c *= 0.86 + 0.28 * gfxNoise(p * 70.0);
  c *= 0.72 + 0.4 * smoothstep(0.0, 0.034, edge);
  c = mix(c, vec3(0.055, 0.052, 0.046), (1.0 - smoothstep(${n(T.joint)}, ${n(T.joint)} + 0.006 + px, edge)) * (1.0 - smoothstep(0.02, 0.1, px)));
  c = mix(c, STONE * (0.88 + 0.12 * (own - 0.5)), smoothstep(0.03, 0.12, px));
  return c * (0.86 + 0.28 * gfxNoise(p / 1.9 + 9.0));
}
// The slabs (c) as this street has them: 1 setts all over, 2 a band of them across it now and then.
vec3 stonesLaid(vec2 p, vec3 c, float kind, vec2 fine) {
  if (kind < 0.5) return c;
  if (kind < 1.5) return settsLaid(p, fine);
  const float WIDE = ${n(T.courses * T.deep)};
  // (A band starts on a course, or its first stones would be cut.)
  float at = mod(p.x, ${n(Math.round(T.every / T.deep) * T.deep)});
  float px = max(fine.x, fine.y);
  c *= 1.0 - 0.55 * (1.0 - smoothstep(0.008, 0.016 + px, min(abs(at), abs(at - WIDE)))) * (1.0 - smoothstep(0.02, 0.1, px));
  return mix(c, settsLaid(p, fine), 1.0 - smoothstep(WIDE - px * 0.5, WIDE + px * 0.5 + 0.0001, at));
}
`;
