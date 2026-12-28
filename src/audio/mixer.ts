import { type Howl, Howler } from 'howler';
import { AUDIO } from '../config';

export type Bus = 'music' | 'stings' | 'world' | 'voice';

/** What gives way first when too much is going on. Higher stays. */
export function priorityOf(name: string): number {
  if (name.startsWith('x_') || name.startsWith('hit')) return name.includes('light') ? 1 : 3;
  return 2;
}

/** Filters Howler does not have: the music goes next door while paused, and the world sounds smaller in an alley. */
export class Mixer {
  private nodes: Record<Bus, AudioNode> | null = null;
  private music: BiquadFilterNode | null = null;
  private world: BiquadFilterNode | null = null;
  private was = '';
  private readonly playing: { howl: Howl; id: number; priority: number }[] = [];

  private build(): Record<Bus, AudioNode> | null {
    const ctx = Howler.ctx as AudioContext | null;
    const master = (Howler as unknown as { masterGain?: AudioNode }).masterGain;
    if (!ctx || !master) return null;
    const filter = (): BiquadFilterNode => {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = AUDIO.muffle.open;
      f.Q.value = 0.5;
      f.connect(master);
      return f;
    };
    this.music = filter();
    this.world = filter();
    return { music: this.music, world: this.world, stings: master, voice: master };
  }

  /** Send one playing sound through a bus. Howler (pinned) keeps each sound's gain node; without it the sound plays plainly. */
  route(howl: Howl, id: number, bus: Bus): void {
    try {
      this.nodes ??= this.build();
      const sound = (howl as unknown as { _soundById?: (i: number) => { _node?: AudioNode & { connect: AudioNode['connect'] } } | null })._soundById?.(id);
      if (!this.nodes || !sound?._node || !('disconnect' in sound._node)) return;
      sound._node.disconnect();
      sound._node.connect(this.nodes[bus]);
    } catch {
      // An HTML5 sound, or a newer Howler: leave it be.
    }
  }

  muffle(paused: boolean, inside: boolean): void {
    const key = `${paused}${inside}`;
    if (key === this.was || !this.music || !this.world) return;
    this.was = key;
    const M = AUDIO.muffle;
    const now = this.music.context.currentTime;
    this.music.frequency.setTargetAtTime(paused ? M.pause : M.open, now, M.time);
    this.world.frequency.setTargetAtTime(inside ? M.inside : M.open, now, M.time);
  }

  /** A one-shot takes a voice; when there are none left the least important, then the oldest, gives its up. */
  claim(howl: Howl, id: number, priority: number): void {
    for (let i = this.playing.length - 1; i >= 0; i--) if (!this.playing[i]!.howl.playing(this.playing[i]!.id)) this.playing.splice(i, 1);
    if (this.playing.length >= AUDIO.voices) {
      const i = steal(this.playing.map((p) => p.priority), priority);
      if (i < 0) {
        howl.stop(id);
        return;
      }
      const out = this.playing.splice(i, 1)[0]!;
      out.howl.stop(out.id);
    }
    this.playing.push({ howl, id, priority });
  }
}

/** Index of the voice to give up (oldest first), or -1 if the newcomer matters less than all of them. */
export function steal(priorities: readonly number[], newcomer: number): number {
  let best = -1;
  for (let i = 0; i < priorities.length; i++) if (priorities[i]! <= newcomer && (best < 0 || priorities[i]! < priorities[best]!)) best = i;
  return best;
}
