import { INPUT } from '../config';

export interface MoveAxes {
  /** -1 (left) .. +1 (right) */
  x: number;
  /** -1 (back) .. +1 (forward) */
  y: number;
}

/** Radial deadzone with rescale so output ramps from 0 at the deadzone edge. Pure. */
export function applyDeadzone(x: number, y: number, deadzone: number): MoveAxes {
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const scaled = Math.min((mag - deadzone) / (1 - deadzone), 1);
  return { x: (x / mag) * scaled, y: (y / mag) * scaled };
}

/** Merge keyboard and stick input; whichever is pushed harder wins per axis, clamped to the unit circle. Pure. */
export function combineAxes(keys: MoveAxes, stick: MoveAxes): MoveAxes {
  let x = Math.abs(stick.x) > Math.abs(keys.x) ? stick.x : keys.x;
  let y = Math.abs(stick.y) > Math.abs(keys.y) ? stick.y : keys.y;
  const mag = Math.hypot(x, y);
  if (mag > 1) {
    x /= mag;
    y /= mag;
  }
  return { x, y };
}

/**
 * Keyboard + gamepad input: raw device state. What the buttons mean lives with the consumer
 * (`sim/controls.ts` for the bike, `FlyCamera` for the debug camera).
 */
export class Input {
  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  private gamepadName: string | null = null;
  /** Called when the active gamepad goes away (the game pauses). */
  onGamepadLost: () => void = () => undefined;
  private mouseDx = 0;
  private mouseDy = 0;
  private dragging = false;
  private readonly padWasDown = new Set<number>();

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (/^(F[3-9]|Space|Escape|Arrow(Up|Down|Left|Right))$/.test(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.down.add(e.code);
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    // Do not leave keys stuck when the tab loses focus.
    target.addEventListener('blur', () => {
      this.down.clear();
      this.dragging = false;
    });
    target.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.dragging = true;
    });
    target.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.dragging = false;
    });
    target.addEventListener('mousemove', (e) => {
      // Look while the pointer is locked, or while dragging if lock is unavailable / released.
      if (target.document.pointerLockElement || this.dragging) {
        this.mouseDx += e.movementX;
        this.mouseDy += e.movementY;
      }
    });
    target.addEventListener('gamepadconnected', (e) => {
      this.gamepadName = e.gamepad.id;
      console.info(`[input] gamepad connected: ${e.gamepad.id}`);
    });
    target.addEventListener('gamepaddisconnected', () => {
      this.gamepadName = null;
      console.info('[input] gamepad disconnected');
      this.onGamepadLost();
    });
  }

  isDown(code: string): boolean {
    return this.down.has(code);
  }

  /** MOBILE: the finger that steers, -1..1 each way (y: on), or null with none down. Only on a touch screen (`byHand`). */
  thumb: MoveAxes | null = null;
  /** MOBILE: ridden with the thumbs, so the bike goes by itself. `waits`: there is something to use here; `still`: and it has stopped. */
  byHand = false;
  waits = false;
  still = false;

  /** MOBILE: a button on the screen, as the key it stands for. */
  press(code: string): void {
    this.pressed.add(code);
    this.down.add(code);
  }

  release(code: string): void {
    this.down.delete(code);
  }

  releaseAll(): void {
    this.down.clear();
  }

  /** True once per physical key press. Consumes the press. */
  wasPressed(code: string): boolean {
    return this.pressed.delete(code);
  }

  /** Call at the end of each rendered frame to drop unconsumed presses. */
  endFrame(): void {
    this.pressed.clear();
    this.padWasDown.clear();
    const pad = this.firstPad();
    if (pad) pad.buttons.forEach((b, i) => b.pressed && this.padWasDown.add(i));
  }

  /** True on the frame a gamepad button goes down (standard mapping index). */
  padPressed(index: number): boolean {
    return (this.firstPad()?.buttons[index]?.pressed ?? false) && !this.padWasDown.has(index);
  }

  /** Left stick with deadzone: x = right, y = forward. */
  getLeftStick(): MoveAxes {
    return this.readStick();
  }

  get activeGamepad(): string | null {
    return this.gamepadName;
  }

  /** Mouse travel in pixels since the last call. */
  consumeMouseDelta(): { dx: number; dy: number } {
    const d = { dx: this.mouseDx, dy: this.mouseDy };
    this.mouseDx = 0;
    this.mouseDy = 0;
    return d;
  }

  /** Right stick: x = look right, y = look up. */
  getLook(): MoveAxes {
    const pad = this.firstPad();
    return pad ? applyDeadzone(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0), INPUT.stickDeadzone) : { x: 0, y: 0 };
  }

  /** Analogue value (0..1) of a standard-mapping gamepad button. */
  padButton(index: number): number {
    return this.firstPad()?.buttons[index]?.value ?? 0;
  }

  getMove(): MoveAxes {
    const keys: MoveAxes = {
      x: (this.isDown('KeyD') || this.isDown('ArrowRight') ? 1 : 0) - (this.isDown('KeyA') || this.isDown('ArrowLeft') ? 1 : 0),
      y: (this.isDown('KeyW') || this.isDown('ArrowUp') ? 1 : 0) - (this.isDown('KeyS') || this.isDown('ArrowDown') ? 1 : 0),
    };
    return combineAxes(keys, this.readStick());
  }

  private readStick(): MoveAxes {
    const pad = this.firstPad();
    // Stick Y is negative when pushed forward; flip so forward is +1.
    return pad ? applyDeadzone(pad.axes[0] ?? 0, -(pad.axes[1] ?? 0), INPUT.stickDeadzone) : { x: 0, y: 0 };
  }

  private firstPad(): Gamepad | null {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return null;
    for (const pad of navigator.getGamepads()) {
      if (pad && pad.connected) return pad;
    }
    return null;
  }
}
