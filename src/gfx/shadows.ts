type V3 = readonly [number, number, number];

/**
 * Where the sun's shadow box should be centred for a camera at `cam`: the point itself, moved onto the shadow map's own
 * grid (whole texels along the light's two sideways axes), so a shadow edge does not crawl as the camera moves.
 * `dir` points at the sun; the axes are the ones a light looking down it with +Y up has.
 */
export function fitShadow(cam: { x: number; z: number }, dir: V3, radius: number, size: number): { x: number; y: number; z: number } {
  const n = Math.hypot(dir[0], dir[1], dir[2]);
  const d: V3 = [dir[0] / n, dir[1] / n, dir[2] / n];
  const l = Math.hypot(d[0], d[2]) || 1;
  const right: V3 = [d[2] / l, 0, -d[0] / l];
  // up = d x right
  const up: V3 = [d[1] * right[2] - d[2] * right[1], d[2] * right[0] - d[0] * right[2], d[0] * right[1] - d[1] * right[0]];
  const texel = (radius * 2) / size;
  const u = cam.x * right[0] + cam.z * right[2];
  const v = cam.x * up[0] + cam.z * up[2];
  const du = Math.round(u / texel) * texel - u;
  const dv = Math.round(v / texel) * texel - v;
  return { x: cam.x + du * right[0] + dv * up[0], y: dv * up[1], z: cam.z + du * right[2] + dv * up[2] };
}
