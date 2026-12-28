import { DEBUG } from '../config';

/** Text debug overlay (F3 or `). Tracks fps / frame time and prints lines supplied by the game. */
export class DebugOverlay {
  private frames = 0;
  private elapsed = 0;
  private worstFrameMs = 0;
  fps = 0;
  frameMs = 0;

  constructor(private readonly el: HTMLElement) {}

  get visible(): boolean {
    return !this.el.hidden;
  }

  toggle(): void {
    this.el.hidden = !this.el.hidden;
  }

  /** Call once per rendered frame. `lines` is only evaluated when the overlay refreshes. */
  update(frameDt: number, lines: () => string[]): void {
    this.frames++;
    this.elapsed += frameDt;
    this.worstFrameMs = Math.max(this.worstFrameMs, frameDt * 1000);
    if (this.elapsed < DEBUG.overlayInterval) return;

    this.fps = this.frames / this.elapsed;
    this.frameMs = (this.elapsed / this.frames) * 1000;
    const worst = this.worstFrameMs;
    this.frames = 0;
    this.elapsed = 0;
    this.worstFrameMs = 0;

    if (!this.visible) return;
    this.el.textContent = [
      `fps ${this.fps.toFixed(0)}  frame ${this.frameMs.toFixed(1)} ms  worst ${worst.toFixed(1)} ms`,
      ...lines(),
    ].join('\n');
  }
}
