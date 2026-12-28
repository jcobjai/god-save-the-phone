import type * as THREE from 'three';

/** What the probe needs of the game: the same calls `scripts/bench.ts` makes for one frame. */
export interface Steppable {
  simStep(): void;
  updateView(dt: number): void;
  handleEvents(): void;
  updateHud(dt: number): void;
  view: { render(): void; renderer: THREE.WebGLRenderer; frameCalls: number; frameTriangles: number; triangles: number; shadowTriangles: number };
}

export interface Measure {
  avg: number;
  p95: number;
  calls: number;
  tris: number;
  mainTris: number;
  shadowTris: number;
}

/**
 * Time whole frames where the game stands (dev only). A one-pixel read-back makes the GPU finish, so the time is the frame's
 * and not just the time to queue it; that is how the bench does it.
 */
export function measure(game: unknown, frames = 120, warm = 30): Measure {
  const g = game as Steppable;
  const gl = g.view.renderer.getContext();
  const px = new Uint8Array(4);
  const t: number[] = [];
  for (let i = 0; i < frames + warm; i++) {
    const t0 = performance.now();
    g.simStep();
    g.updateView(1 / 60);
    g.handleEvents();
    g.updateHud(1 / 60);
    g.view.render();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    if (i >= warm) t.push(performance.now() - t0);
  }
  t.sort((a, b) => a - b);
  const r = (n: number): number => Math.round(n * 100) / 100;
  return { avg: r(t.reduce((a, b) => a + b, 0) / t.length), p95: r(t[Math.floor(t.length * 0.95)]!), calls: g.view.frameCalls, tris: g.view.frameTriangles, mainTris: g.view.triangles, shadowTris: g.view.shadowTriangles };
}
