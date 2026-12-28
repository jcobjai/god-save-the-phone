/** What Howler keeps to itself about the browser's permission to make a sound. */
export interface Sleeper {
  /** Null when there is no Web Audio at all. */
  ctx: { state: string } | null;
  state: string;
  _autoResume(): void;
}

/**
 * A browser lets nothing be heard before the first key or click. Howler keeps every request to play made until then and
 * grants all of them at once, so a loop asked for on every frame of the opening screen came out as hundreds of copies, of
 * which it could stop only the last: the opening tune then played on over the ride (FB-1226). So a loop is asked for only
 * when it can be heard, and the browser is asked once.
 */
export class Wake {
  private asked = false;

  constructor(private readonly host: Sleeper) {}

  /** Whether a loop started now is heard now. If not, asks (once) for the sound to be let out. */
  awake(): boolean {
    const { ctx, state } = this.host;
    if (!ctx || (ctx.state === 'running' && state === 'running')) {
      this.asked = false;
      return true;
    }
    if (!this.asked) {
      this.asked = true;
      this.host._autoResume();
    }
    return false;
  }
}
