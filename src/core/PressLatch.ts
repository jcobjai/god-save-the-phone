/**
 * Keeps a button press until a sim tick has used it. Frames and ticks do not line up: on a 120 Hz screen every
 * other frame runs no tick at all, and a press read on one of those would otherwise be lost.
 */
export class PressLatch {
  private held = false;

  /** Call once a frame. `enabled` false (menus, fly camera) forgets anything waiting. */
  read(pressed: boolean, enabled: boolean): void {
    this.held = enabled && (this.held || pressed);
  }

  /** Call once a tick: true on the one tick that gets the press. */
  take(): boolean {
    const was = this.held;
    this.held = false;
    return was;
  }
}
