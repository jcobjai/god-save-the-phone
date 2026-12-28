import { Howl, Howler } from 'howler';
import { AUDIO, BIKE, HELI, SHOUT, type VehicleId } from '../config';
import type { Settings } from '../ui/settings';
import type { Impact } from '../sim/impacts';
import { Takes, crashTakes } from './crash';
import { AUDIO_FILES, goesRound } from './files';
import { Mixer, priorityOf } from './mixer';
import { LOOPS, type SoundName, encodeWav, synthesize } from './synth';
import { type Sleeper, Wake } from './wake';

const ALL: readonly SoundName[] = ['engine', 'siren', 'snatch', 'combo', 'shout', 'fumble', 'hit', 'wanted', 'busted', 'escaped', 'bank', 'win', 'click', 'radio', 'heli', 'puff', 'cough', 'smash', 'kettle', 'air_horn'];

/** Which track a moment calls for. */
export type Track = 'm_title' | 'm_cruise' | 'm_chase' | 'm_frantic';
const TRACKS: readonly Track[] = ['m_title', 'm_cruise', 'm_chase', 'm_frantic'];
export function trackFor(title: boolean, stars: number): Track {
  if (title) return 'm_title';
  return stars >= AUDIO.franticStars ? 'm_frantic' : stars >= AUDIO.chaseStars ? 'm_chase' : 'm_cruise';
}

/** One step of a cross-fade. A track that is not wanted never gets louder, whatever the clock does. */
export function fadeTowards(was: number, target: number, dt: number): number {
  const most = Math.max(0, dt) / AUDIO.crossfade;
  return was + Math.max(-most, Math.min(most, target - was));
}

const ENGINE_FILE: Record<VehicleId, string> = { bicycle: 'bicycle', scooter: 'scooter', ebike: 'moped', motorbike: 'motorbike' };

/** Recordings with no synthesised twin, and what stands in for them. */
type Extra = 'dog' | 'spray' | 'wash' | 'can' | 'hit_person_a' | 'hit_person_b' | 'hit_pole_a' | 'hit_pole_b' | 'hit_wall_a' | 'hit_wall_b' | 'hit_car';
const FALLBACK: Record<string, SoundName> = { hit_person_a: 'hit', hit_person_b: 'hit', hit_pole_a: 'hit', hit_pole_b: 'hit', hit_wall_a: 'hit', hit_wall_b: 'hit', hit_car: 'hit', spray: 'hit', wash: 'bank', can: 'bank' };
/** Sung stings: they belong to the music, which dips for them. */
const STINGS: readonly string[] = ['busted', 'win', 'escaped'];
/** What can be hit, and the takes of hitting it. */
const TAKES = { hit_person: ['hit_person_a', 'hit_person_b'], hit_pole: ['hit_pole_a', 'hit_pole_b'], crash: ['hit_car', 'hit'] } as const satisfies Record<string, readonly (SoundName | Extra)[]>;

export interface AudioFrame {
  /** Loops only run while the game is actually being played. */
  playing: boolean;
  /** On the title screen (pausing or being busted keeps the ride's music). */
  title: boolean;
  speed: number;
  throttle: number;
  /** How loud the vehicle's synthesised engine is (a bicycle is not). */
  engine: number;
  vehicle: VehicleId;
  /** 0 by day, 1 at full night. */
  night: number;
  /** Away from the roads. */
  park: boolean;
  stars: number;
  /** Distance to the nearest chasing police unit, or Infinity. */
  nearestPolice: number;
  /** Distance to the helicopter, or Infinity. */
  heli: number;
  /** The programme is paused: the music goes next door. */
  paused: boolean;
  /** In an alley, an arcade or a tunnel. */
  inside: boolean;
  /** Grinding along a wall. */
  scraping: boolean;
}

/**
 * Howler-backed audio. Every sound is synthesised at start-up; recorded files (src/audio/files.ts) load in the background
 * and take over as they arrive, so a missing file only means the plainer sound. Howler unlocks on the first click or key.
 */
export class AudioSystem {
  private readonly synth = new Map<SoundName, Howl>();
  private readonly files = new Map<string, Howl>();
  private readonly ready = new Set<string>();
  private readonly loopIds = new Map<string, number>();
  private readonly levels = new Map<Track, number>();
  private readonly mixer = new Mixer();
  private readonly takes = new Takes();
  private readonly wake = new Wake(Howler as unknown as Sleeper);
  private focused = true;

  /** `light` (MOBILE): the ride's music is unpacked when it is wanted and dropped when it is not (a minute of it is 25 MB). */
  constructor(private readonly settings: Settings, private readonly light = false) {
    for (const name of ALL) {
      const url = URL.createObjectURL(new Blob([encodeWav(synthesize(name)) as BlobPart], { type: 'audio/wav' }));
      this.synth.set(name, new Howl({ src: [url], format: ['wav'], loop: LOOPS.includes(name), volume: 0, preload: true }));
    }
    for (const [name, spec] of Object.entries(AUDIO_FILES)) {
      const howl = new Howl({ src: ['webm', 'mp3'].map((kind) => `${import.meta.env.BASE_URL}assets/audio/${name}.${kind}`), loop: goesRound(spec.kind), volume: 0, preload: !(light && (this.spoken(name) || (this.passing(name) && name !== 'm_title'))), onload: () => this.ready.add(name) });
      this.files.set(name, howl);
    }
    if (light) this.asked.add('m_title');
    // Mute when the window is not in front.
    window.addEventListener('blur', () => {
      this.focused = false;
      this.applySettings();
    });
    window.addEventListener('focus', () => {
      this.focused = true;
      this.applySettings();
    });
    this.applySettings();
  }

  /** (The title's own is there from the start, and given back like the others once the ride has begun.) */
  private passing(name: string): boolean {
    return (TRACKS as readonly string[]).includes(name);
  }
  /** What is said and sung: 210 clips, 75 MB unpacked, of which one or two are heard at a time. */
  private spoken(name: string): boolean {
    const kind = AUDIO_FILES[name]?.kind;
    return kind === 'voice' || kind === 'sting';
  }

  /** `go` with a clip: now if it is here; on a phone once it has been fetched, unless that takes so long that the moment has gone. */
  private when(name: string, go: (howl: Howl) => void): void {
    const howl = this.files.get(name);
    if (!howl) return;
    if (this.ready.has(name)) return go(howl);
    if (!this.light || this.asked.has(name)) return;
    this.asked.add(name);
    const since = performance.now();
    const drop = (): void => {
      if (howl.playing()) return;
      howl.off('end', drop).off('stop', drop);
      howl.unload();
      this.ready.delete(name);
      this.asked.delete(name);
    };
    howl.once('load', () => {
      if (performance.now() - since > AUDIO.tooLate * 1000) return drop();
      howl.on('end', drop).on('stop', drop);
      go(howl);
    });
    howl.once('loaderror', () => this.asked.delete(name));
    howl.load();
  }

  private readonly asked = new Set<string>();
  private fetchOrDrop(t: Track, wanted: boolean, level: number): void {
    if (!this.light || !this.passing(t)) return;
    if (wanted && !this.asked.has(t)) {
      this.asked.add(t);
      this.files.get(t)?.load();
    } else if (!wanted && level === 0 && this.ready.has(t) && !this.files.get(t)?.playing()) {
      this.files.get(t)?.unload();
      this.ready.delete(t);
      this.asked.delete(t);
      this.loopIds.delete(t);
    }
  }

  /** Call after changing volume / mute settings. */
  applySettings(): void {
    Howler.volume(this.settings.master);
    Howler.mute(this.settings.muted || !this.focused);
  }

  /** One-shot effect. `rate` shifts the pitch (used for rising combo notes). */
  play(name: SoundName | Extra, rate = 1, volume = 1): void {
    const howl = this.ready.has(name) ? this.files.get(name) : this.synth.get(FALLBACK[name] ?? (name as SoundName));
    if (!howl) return;
    if (this.ready.has(name) && STINGS.includes(name)) this.hush = howl.duration();
    const id = howl.play();
    howl.volume(Math.min(1, (STINGS.includes(name) ? this.settings.music * 1.2 : this.settings.sfx) * volume), id);
    howl.rate(rate, id);
    this.mixer.route(howl, id, STINGS.includes(name) ? 'music' : 'world');
    this.mixer.claim(howl, id, priorityOf(name));
  }

  /** A crash, by what was hit and how hard. */
  impact(i: Impact, volume = 1): void {
    const t = this.takes.next(`${i.surface}:${i.intensity}`, crashTakes(i.surface, i.intensity));
    const ready = this.ready.has(t.name);
    this.play(ready ? (t.name as Extra) : 'hit', t.rate * (i.surface === 'bus' && !ready ? 0.7 : 1), t.volume * volume * (i.intensity === 'heavy' ? 1 : 0.6));
  }

  /** A cue written as notes: it sits with the music, and the music leaves it room. Silent if it has not loaded. */
  sting(name: string, volume = 1, rate = 1): void {
    this.when(name, (howl) => {
      const id = howl.play();
      howl.volume(Math.min(1, Math.max(this.settings.music, this.settings.sfx * 0.6) * AUDIO.sting * volume), id);
      howl.rate(rate, id);
      this.mixer.route(howl, id, 'stings');
      this.talk = Math.max(this.talk, Math.min(2.5, howl.duration()));
    });
  }

  /** The opening of a sting, faded out after `seconds`; a new one cuts off the last (FB-1211-12). */
  snippet(name: string, seconds: number, fade: number, volume = 1): void {
    this.when(name, (howl) => {
      howl.stop();
      const id = howl.play();
      const level = Math.min(1, Math.max(this.settings.music, this.settings.sfx * 0.6) * AUDIO.sting * volume);
      howl.volume(level, id);
      this.mixer.route(howl, id, 'stings');
      howl.fade(level, level, seconds * 1000, id);
      howl.once('fade', () => howl.fade(level, 0, fade * 1000, id), id);
      this.talk = Math.max(this.talk, seconds);
    });
  }

  /** ITEMS: the choir strikes up, from the top, and whatever else was playing gives way to it. */
  anthem(seconds: number, fade: number): void {
    if (!this.light && !this.ready.has('m_title')) return;
    this.snippet('m_title', seconds, fade);
    this.hush = seconds + fade;
  }

  /**
   * A new scene (title, a run): whatever was playing for the last one stops dead, and rewinds, instead of fading out over
   * the top of the new one. There is no stand-in tune: until a recording has loaded, there is no music.
   */
  cut(track: Track): void {
    for (const t of TRACKS) {
      if (t === track) continue;
      const id = this.loopIds.get(t);
      if (id !== undefined) this.files.get(t)?.stop(id);
      this.loopIds.delete(t);
      this.levels.set(t, 0);
    }
    // Nor does a tune from the last scene carry on into this one.
    for (const name of Object.keys(AUDIO_FILES)) if (AUDIO_FILES[name]!.kind === 'sting') this.files.get(name)?.stop();
    this.hush = 0;
  }

  /** One of several takes of the same thing, never the same pitch twice running. */
  vary(kind: keyof typeof TAKES, volume = 1): void {
    const list = TAKES[kind];
    this.turn++;
    this.play(list[this.turn % list.length]!, 0.94 + (this.turn % 4) * 0.04, volume);
  }
  private turn = 0;
  /** Seconds the music stays out of the way of a sung sting. */
  private hush = 0;
  private hushLevel = 1;

  /** Somebody talks: one voice at a time, with a squelch before the Patrol's. The music leans back while they do. */
  speak(clip: string, radio: boolean, distance: number): void {
    if (radio) this.play('radio', 1, 0.45);
    this.when(clip, (howl) => {
      if (this.voice) this.voice.howl.stop(this.voice.id);
      const near = Math.max(0.15, 1 - distance / AUDIO.voiceRange);
      const id = howl.play();
      howl.volume(Math.min(1, this.settings.voice * AUDIO.voice * near), id);
      this.mixer.route(howl, id, 'voice');
      this.voice = { howl, id };
      this.talk = howl.duration() + 0.2;
    });
  }
  /** Out in the street: its own voice, over there. */
  shout(clip: string, distance: number, pan: number): void {
    const near = Math.max(0.2, 1 - distance / SHOUT.range);
    if (!this.light && !this.ready.has(clip)) return this.play('shout', 1, near);
    this.when(clip, (howl) => {
      const id = howl.play();
      howl.volume(Math.min(1, this.settings.voice * AUDIO.voice * near), id);
      this.mixer.route(howl, id, 'voice');
      this.talk = Math.max(this.talk, howl.duration() * 0.7);
      howl.stereo(Math.max(-0.9, Math.min(0.9, pan)), id);
    });
  }

  private voice: { howl: Howl; id: number } | null = null;
  private talk = 0;
  private talkLevel = 1;
  private nightLevel = 0;
  private parkLevel = 0;

  private loop(key: string, howl: Howl | undefined, volume: number, rate = 1): void {
    if (!howl) return;
    let id = this.loopIds.get(key);
    if (volume <= 0.001) {
      if (id !== undefined && howl.playing(id)) howl.pause(id);
      return;
    }
    // Not before it can be heard: see Wake.
    if (!this.wake.awake()) return;
    if (id === undefined) {
      id = howl.play();
      this.loopIds.set(key, id);
      this.mixer.route(howl, id, key.startsWith('m_') ? 'music' : 'world');
    } else if (!howl.playing(id)) {
      howl.play(id);
      this.mixer.route(howl, id, key.startsWith('m_') ? 'music' : 'world');
    }
    howl.volume(Math.min(1, volume), id);
    howl.rate(rate, id);
  }

  /** The recorded loop if it has arrived, otherwise the synthesised one (and never both). */
  private either(file: string, synth: SoundName, volume: number, rate: number, synthVolume: number, synthRate: number): void {
    const real = this.ready.has(file);
    this.loop(file, this.files.get(file), real ? volume : 0, rate);
    this.loop(`synth:${synth}`, this.synth.get(synth), real ? 0 : synthVolume, synthRate);
  }

  /** Per-frame mix: engine pitch from speed, siren from police distance, music by star level. */
  update(dt: number, f: AudioFrame): void {
    const { settings } = this;
    const speedFrac = Math.min(1.35, Math.abs(f.speed) / BIKE.maxSpeed);
    const load = Math.max(speedFrac, f.throttle * 0.35);
    const engineRate = AUDIO.engineRate.idle + (AUDIO.engineRate.top - AUDIO.engineRate.idle) * load;
    const engineVol = AUDIO.engineVolume.idle + (AUDIO.engineVolume.top - AUDIO.engineVolume.idle) * Math.min(1, load);
    const mine = ENGINE_FILE[f.vehicle];
    const R = AUDIO.rides[f.vehicle];
    for (const file of Object.values(ENGINE_FILE)) if (file !== mine) this.loop(file, this.files.get(file), 0);
    // A bicycle only ticks while it coasts.
    const moving = Math.min(1, Math.abs(f.speed) / 3);
    const ride = f.vehicle === 'bicycle' ? moving * (f.throttle > 0 ? 0.35 : 1) : R.idle + (1 - R.idle) * Math.min(1, load);
    this.either(mine, 'engine', f.playing ? ride * R.volume * settings.sfx : 0, R.rate[0] + (R.rate[1] - R.rate[0]) * speedFrac, f.playing ? engineVol * f.engine * settings.sfx : 0, engineRate);

    const near = Math.max(0, 1 - f.nearestPolice / AUDIO.sirenRange);
    const siren = f.playing && f.stars > 0 ? near * AUDIO.sirenVolume * settings.sfx : 0;
    this.either('siren', 'siren', siren * AUDIO.fileGain, 1, siren, 1);
    const heli = f.playing ? Math.max(0, 1 - f.heli / HELI.soundRange) * HELI.soundVolume * settings.sfx : 0;
    this.either('heli', 'heli', heli * AUDIO.fileGain, 1, heli, 1);
    // Street by day, street by night, or the birds.
    this.nightLevel += (f.night - this.nightLevel) * Math.min(1, dt);
    this.parkLevel += ((f.park ? 1 : 0) - this.parkLevel) * Math.min(1, dt * 1.2);
    const open = f.playing ? AUDIO.ambience * settings.ambience : 0;
    const street = 1 - this.parkLevel * 0.75;
    for (const [name, k] of [['street_day', street * (1 - this.nightLevel)], ['street_night', street * this.nightLevel], ['park', this.parkLevel * (1 - this.nightLevel * 0.8)]] as const) this.loop(name, this.files.get(name), this.ready.has(name) ? open * k : 0);

    this.loop('scrape', this.files.get('scrape'), this.ready.has('scrape') && f.playing && f.scraping ? 0.5 * settings.sfx : 0, 0.8 + speedFrac * 0.5);
    this.mixer.muffle(f.paused, f.inside);
    // Music keeps playing under the menus. Tracks cross-fade as the stars change.
    const want = trackFor(f.title, f.stars);
    const recorded = this.ready.has(want);
    this.talk = Math.max(0, this.talk - dt);
    this.talkLevel += ((this.talk > 0 ? AUDIO.talkDuck : 1) - this.talkLevel) * Math.min(1, dt / (this.talk > 0 ? AUDIO.duckTime.attack : AUDIO.duckTime.release));
    this.hush = Math.max(0, this.hush - dt);
    this.hushLevel += ((this.hush > 0 ? AUDIO.hush : 1) - this.hushLevel) * Math.min(1, dt * 4);
    for (const t of TRACKS) {
      const target = recorded && t === want ? 1 : 0;
      const was = this.levels.get(t) ?? 0;
      const level = fadeTowards(was, target, dt);
      this.levels.set(t, level);
      this.fetchOrDrop(t, t === want, level);
      // Equal power, so the middle of a fade is not a hole.
      this.loop(t, this.files.get(t), this.ready.has(t) ? Math.sin((level * Math.PI) / 2) * settings.music * AUDIO.musicGain * this.hushLevel * this.talkLevel : 0);
    }
  }
}
