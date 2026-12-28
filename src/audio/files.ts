import { BARKS, type BarkPool, SPEAKER } from '../sim/barks';

/** Recorded sounds shipped with the game (see ATTRIBUTION.md). Anything missing falls back to the synthesised version. */
export interface AudioFile {
  kind: 'music' | 'loop' | 'ambience' | 'shot' | 'voice' | 'sting';
  /** Spoken over the Patrol's radio: thin and crackly. */
  radio?: boolean;
  /** Target level of loops (dB rms). */
  rms?: number;
  /** Where in the recording a one-shot starts (s), when it is not simply the first loud thing. */
  at?: number;
  /** A sung piece that is played through and started again, rather than cut to a loop. */
  whole?: boolean;
  /** Already cut to whole bars (the spare choir, scripts/audio/sing.py): taken as it is. */
  exact?: boolean;
  /** Earliest a loop may end, as a share of the recording. */
  loopFrom?: number;
  /** Longest a one-shot may be (s). */
  max?: number;
}

export const AUDIO_FILES: Record<string, AudioFile> = {
  m_title: { kind: 'music', rms: -19, whole: true },
  m_cruise: { kind: 'music', rms: -20, loopFrom: 0.75 },
  m_chase: { kind: 'music', rms: -19, loopFrom: 0.75 },
  m_frantic: { kind: 'music', rms: -18.5, loopFrom: 0.75 },
  moped: { kind: 'loop', rms: -20 },
  motorbike: { kind: 'loop', rms: -19 },
  scooter: { kind: 'loop', rms: -22 },
  bicycle: { kind: 'loop', rms: -23 },
  siren: { kind: 'loop', rms: -20 },
  heli: { kind: 'loop', rms: -19 },
  street_day: { kind: 'ambience', rms: -26 },
  street_night: { kind: 'ambience', rms: -28 },
  park: { kind: 'ambience', rms: -28 },
  wanted: { kind: 'shot', max: 1.6 },
  fumble: { kind: 'shot', max: 0.7 },
  smash: { kind: 'shot', max: 1.2 },
  spray: { kind: 'shot', max: 1.6 },
  wash: { kind: 'shot', max: 2 },
  cough: { kind: 'shot', max: 0.6 },
  can: { kind: 'shot', max: 1.3 },
  snatch: { kind: 'shot', at: 1.38, max: 0.6 },
  hit: { kind: 'shot', max: 1.1 },
  hit_person_a: { kind: 'shot', max: 1.2 },
  hit_person_b: { kind: 'shot', at: 0.12, max: 0.85 },
  hit_pole_a: { kind: 'shot', max: 2.2 },
  hit_pole_b: { kind: 'shot', max: 1.5 },
  hit_wall_a: { kind: 'shot', at: 0.3, max: 0.8 },
  hit_wall_b: { kind: 'shot', at: 1.28, max: 0.75 },
  hit_car: { kind: 'shot', at: 0.35, max: 2.2 },
  x_car_light_a: { kind: 'shot', max: 0.8 },
  x_car_light_b: { kind: 'shot', max: 0.8 },
  x_car_heavy_a: { kind: 'shot', max: 2.2 },
  x_bus_heavy_a: { kind: 'shot', max: 2.4 },
  x_lamp_light_a: { kind: 'shot', max: 1.2 },
  x_wall_light_a: { kind: 'shot', max: 0.9 },
  x_glass_light_a: { kind: 'shot', max: 1 },
  x_glass_heavy_a: { kind: 'shot', max: 2.2 },
  x_bin_light_a: { kind: 'shot', max: 0.8 },
  x_bin_heavy_a: { kind: 'shot', max: 2.4 },
  x_bin_heavy_b: { kind: 'shot', max: 2.2 },
  x_bollard_light_a: { kind: 'shot', max: 0.8 },
  x_bollard_heavy_a: { kind: 'shot', max: 1.4 },
  x_bollard_heavy_b: { kind: 'shot', max: 1.4 },
  x_phonebox_heavy_a: { kind: 'shot', max: 2.2 },
  x_kerb_light_a: { kind: 'shot', max: 0.7 },
  x_kerb_light_b: { kind: 'shot', max: 0.7 },
  x_stall_heavy_a: { kind: 'shot', max: 2 },
  x_tree_heavy_a: { kind: 'shot', max: 1.4 },
  x_barrier_heavy_a: { kind: 'shot', max: 1.5 },
  x_barrier_light_a: { kind: 'shot', max: 1 },
  x_board_light_a: { kind: 'shot', max: 1.2 },
  x_rack_heavy_a: { kind: 'shot', max: 1.6 },
  scrape: { kind: 'loop', rms: -22 },
  stg_pause: { kind: 'sting', max: 6.5 },
  stg_packed: { kind: 'sting', max: 3 },
  stg_stash: { kind: 'sting', max: 5 },
  stg_clock: { kind: 'sting', max: 8 },
  stg_shop: { kind: 'sting', max: 1.9 },
  stg_ring: { kind: 'sting', max: 3.6 },
  stg_ring_cheap: { kind: 'sting', max: 3.6 },
  stg_start: { kind: 'sting', max: 4.6 },
  stg_poor: { kind: 'sting', max: 2.2 },
  stg_combo3: { kind: 'sting', max: 2.6 },
  stg_combo5: { kind: 'sting', max: 7.6 },
  stg_star1: { kind: 'sting', max: 1.6 },
  stg_star2: { kind: 'sting', max: 1.6 },
  stg_star3: { kind: 'sting', max: 1.6 },
  stg_star4: { kind: 'sting', max: 1.6 },
  stg_star5: { kind: 'sting', max: 1.6 },
  stg_ride_bicycle: { kind: 'sting', max: 4.6 },
  stg_ride_scooter: { kind: 'sting', max: 4.6 },
  stg_ride_ebike: { kind: 'sting', max: 4.6 },
  stg_ride_motorbike: { kind: 'sting', max: 4.6 },
  bank: { kind: 'shot', max: 1.2 },
  radio: { kind: 'shot', at: 1.17, max: 0.45 },
  busted: { kind: 'shot', max: 6 },
  win: { kind: 'shot', max: 7 },
  escaped: { kind: 'shot', max: 4 },
  dog: { kind: 'shot', max: 1.6 },
};

/** Every line anyone says: `v_<pool>_<n>`. Those without a speaker of their own are the Patrol on the radio. */
for (const pool of Object.keys(BARKS) as BarkPool[]) BARKS[pool].forEach((_, i) => (AUDIO_FILES[voiceClip(pool, i)] = { kind: 'voice', rms: -18, ...(SPEAKER[pool] ? {} : { radio: true }) }));

export function voiceClip(pool: BarkPool, i: number): string {
  return `v_${pool}_${i}`;
}

/** Goes round and round until told to stop. Everything else is heard once: a kind has to ask for this. */
export function goesRound(kind: AudioFile['kind']): boolean {
  return kind === 'music' || kind === 'loop' || kind === 'ambience';
}
