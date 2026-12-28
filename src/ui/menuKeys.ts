import type { Input } from '../core/Input';
import { PAD } from '../sim/controls';
import type { Menus } from './Menus';

/** The menus with keys and a gamepad (a mouse and fingers they hear themselves). */
export class MenuKeys {
  private lastStickDir = 0;

  read(input: Input, menus: Menus, paused = false): void {
    const stick = input.getLeftStick();
    const stickDir = Math.abs(stick.y) > 0.6 ? (stick.y > 0 ? -1 : 1) : 0;
    const stickMoved = stickDir !== 0 && stickDir !== this.lastStickDir;
    this.lastStickDir = stickDir;
    if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW') || input.padPressed(PAD.up) || (stickMoved && stickDir < 0)) menus.move(-1);
    if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS') || input.padPressed(PAD.down) || (stickMoved && stickDir > 0)) menus.move(1);
    if (input.wasPressed('ArrowLeft') || input.wasPressed('KeyA') || input.padPressed(PAD.left)) menus.adjust(-1);
    if (input.wasPressed('ArrowRight') || input.wasPressed('KeyD') || input.padPressed(PAD.right)) menus.adjust(1);
    if (input.wasPressed('Enter') || input.wasPressed('Space') || input.padPressed(PAD.a)) menus.activate();
    if (input.wasPressed('Escape') || input.padPressed(PAD.b) || (paused && input.padPressed(PAD.start))) menus.back();
  }
}
