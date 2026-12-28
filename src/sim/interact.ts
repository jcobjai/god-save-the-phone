import { INTERACT } from '../config';

/** Something the player could hold the use key for, right here. */
export interface Offer {
  /** Stable identity, so that moving to another offer restarts the hold. */
  id: string;
  /** Prompt, e.g. "STASH 3 PHONES". */
  label: string;
  /** Why it cannot be done just now (shown instead of doing it). */
  blocked?: string;
  hold: number;
  run: () => void;
  /** What sort of place it is, for a picture beside the prompt (a kitchen's kind). */
  kind?: string;
}

/** Hold-to-use: one offer at a time, with a progress bar. */
export class Interaction {
  offer: Offer | null = null;
  progress = 0;
  /** A finished hold must be let go before the next one starts. */
  private spent = false;

  reset(): void {
    this.offer = null;
    this.progress = 0;
    this.spent = false;
  }

  step(dt: number, offer: Offer | null, held: boolean): void {
    if (!held) this.spent = false;
    if (offer?.id !== this.offer?.id) this.progress = 0;
    this.offer = offer;
    if (!offer || offer.blocked || !held || this.spent) {
      this.progress = Math.max(0, this.progress - dt * INTERACT.decay);
      return;
    }
    this.progress += dt / offer.hold;
    if (this.progress < 1) return;
    this.progress = 0;
    this.spent = true;
    offer.run();
  }
}
