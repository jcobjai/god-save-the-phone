/**
 * The wanted music of AUDIO_DIRECTION.md section 3.2, as a draft: four stems, one tempo, locked together. The game does not play it
 * (Leo kept the choir); playtest/pomp.html does.
 */
export const WANTED = { bpm: 128, bars: 16, seconds: 30, stems: ['L1', 'L2', 'L3', 'L4'] } as const;
export const BAR = (60 / WANTED.bpm) * 4;

/** Which layers sound at each number of stars. */
export function layersFor(stars: number): readonly boolean[] {
  return [stars >= 1, stars >= 4, stars >= 4, stars >= 5];
}

/** The next bar line, as a context time, for music that started at `t0`. Exactly on one counts as that one. */
export function nextBar(now: number, t0: number): number {
  const bars = Math.ceil((now - t0) / BAR - 1e-6);
  return t0 + Math.max(0, bars) * BAR;
}

/** When a layer starts changing and how long it takes: a bar to come in, two to go. */
export function layerFade(now: number, t0: number, on: boolean): { at: number; seconds: number } {
  return { at: nextBar(now, t0), seconds: on ? BAR : BAR * 2 };
}

/** All four start at one instant on one clock, and never stop: only their levels move, so they cannot drift apart. */
export class WantedLayers {
  private readonly gains: GainNode[] = [];
  private t0 = 0;
  private state: boolean[] = [false, false, false, false];

  constructor(
    private readonly ctx: AudioContext,
    out: AudioNode,
    buffers: readonly AudioBuffer[],
  ) {
    this.t0 = ctx.currentTime + 0.1;
    for (const buffer of buffers) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = 0;
      src.loopEnd = WANTED.seconds;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain).connect(out);
      src.start(this.t0);
      this.gains.push(gain);
    }
  }

  setStars(stars: number): void {
    layersFor(stars).forEach((on, i) => {
      if (on === this.state[i]) return;
      this.state[i] = on;
      const g = this.gains[i]!.gain;
      const { at, seconds } = layerFade(this.ctx.currentTime, this.t0, on);
      g.cancelScheduledValues(at);
      g.setValueAtTime(on ? 0 : 1, at);
      g.linearRampToValueAtTime(on ? 1 : 0, at + seconds);
    });
  }
}
