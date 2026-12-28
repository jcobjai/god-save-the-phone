import { TOUCH_PAD } from '../config';
import type { Input } from '../core/Input';

/** Where a finger has gone from where it came down: -1..1 each way, up being on. Pure. */
export function thumb(dx: number, dy: number, reach: number = TOUCH_PAD.reach): { x: number; y: number } {
  const far = (v: number): number => Math.max(-1, Math.min(1, v / reach));
  const x = far(dx);
  // (A thumb swings round its own root, so it comes down a little as it goes across: that is not braking.)
  const y = Math.abs(dy) < Math.abs(dx) * TOUCH_PAD.upright ? 0 : far(-dy);
  const [dead, bend] = [TOUCH_PAD.dead, TOUCH_PAD.bend];
  const past = Math.max(0, Math.abs(x) - dead) / (1 - dead);
  return { x: Math.sign(x) * past ** bend, y };
}

/** What the buttons need to know, each frame. */
export interface TouchView {
  /** Out on the bike, with nothing over it. */
  riding: boolean;
  /** Boost in the tank, 0..1; on; and enough of it to start. */
  charge: number;
  boosting: boolean;
  boostReady: boolean;
  /** Someone in reach. */
  inReach: boolean;
  /** Wedged against something. */
  stuck: boolean;
  /** An Anadroid that could be thrown, and vapes. */
  canThrow: boolean;
  vapes: number;
  /** Caught, and watching the others. */
  watching: boolean;
}

const el = (id: string): HTMLElement => {
  const e = document.getElementById(id);
  if (!e) throw new Error(`Missing #${id}`);
  return e;
};

/**
 * MOBILE (D-053, D-055): the fingers. The bike goes by itself; a finger anywhere there is no button steers by how far it has slid
 * and brakes when pulled back, and nothing is drawn for it. The buttons (what the rider does on one side, what the rider holds on
 * the other) press the same keys as a keyboard would, so the rules know nothing of it.
 */
export class TouchPad {
  private readonly root = el('touch');
  private readonly zone = el('touch-steer');
  private readonly take = el('touch-take');
  private readonly boost = el('touch-boost');
  private readonly stuck = el('touch-stuck');
  private readonly toss = el('touch-throw');
  private readonly vape = el('touch-vape');
  private readonly result = el('touch-result');
  private finger: number | null = null;
  private from = { x: 0, y: 0 };
  private riding = false;

  constructor(private readonly input: Input) {
    document.body.classList.add('touch');
    this.root.hidden = false;
    // No zooming, no long-press menus, no page sliding about under the thumbs.
    for (const kind of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(kind, (e) => e.preventDefault(), { passive: false });
    this.root.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this.zone.addEventListener('pointerdown', (e) => {
      // The last one down has it: a hand that changes places need not lift the other first.
      this.finger = e.pointerId;
      this.from = { x: e.clientX, y: e.clientY };
      this.hold(this.zone, e);
      this.lean(e);
    });
    this.zone.addEventListener('pointermove', (e) => e.pointerId === this.finger && this.lean(e));
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) this.zone.addEventListener(kind, (e) => e.pointerId === this.finger && this.letGo());
    for (const b of document.querySelectorAll<HTMLElement>('[data-key]')) this.button(b, b.dataset.key!);
  }

  private hold(e: HTMLElement, p: PointerEvent): void {
    try {
      e.setPointerCapture(p.pointerId);
    } catch {
      // Gone already: the lift comes to whatever is under it.
    }
  }

  private lean(e: PointerEvent): void {
    // A thumb that slides on takes its middle with it, so coming back the other way answers at once.
    const reach = TOUCH_PAD.reach;
    this.from.x = Math.max(e.clientX - reach, Math.min(e.clientX + reach, this.from.x));
    this.from.y = Math.max(e.clientY - reach, Math.min(e.clientY + reach, this.from.y));
    this.input.thumb = thumb(e.clientX - this.from.x, e.clientY - this.from.y);
  }

  private letGo(): void {
    this.finger = null;
    this.input.thumb = null;
  }

  private button(b: HTMLElement, key: string): void {
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.hold(b, e);
      b.classList.add('down');
      this.input.press(key);
    });
    for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(kind, () => {
      b.classList.remove('down');
      this.input.release(key);
    });
  }

  update(v: TouchView): void {
    if (v.riding !== this.riding) {
      this.riding = v.riding;
      this.root.classList.toggle('on', v.riding);
      // Whatever was held is let go of when a menu comes up.
      if (!v.riding) {
        this.letGo();
        this.input.releaseAll();
        for (const b of document.querySelectorAll('.down')) b.classList.remove('down');
      }
    }
    if (!v.riding) return;
    this.take.classList.toggle('reach', v.inReach);
    this.boost.style.setProperty('--charge', `${Math.round(Math.min(1, v.charge) * 100)}`);
    this.boost.classList.toggle('on', v.boosting);
    this.boost.classList.toggle('empty', !v.boostReady && !v.boosting);
    this.stuck.hidden = !v.stuck || v.watching;
    this.toss.hidden = !v.canThrow;
    this.vape.hidden = v.vapes === 0;
    this.result.hidden = !v.watching;
    this.root.classList.toggle('watching', v.watching);
  }
}
