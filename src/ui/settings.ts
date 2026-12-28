import { AUDIO, LOOK } from '../config';
import { STAGE } from '../map/stage';
import { TIME_MODES, type TimeMode } from '../sim/clock';
import { type Profile, repairProfile } from '../sim/profile';
import type { MissionId } from '../sim/missions';

/** Player-adjustable settings, kept in localStorage. */
export interface Settings {
  /** Multiplier on the chase camera's mouse / stick look speed. */
  mouseSensitivity: number;
  master: number;
  music: number;
  sfx: number;
  voice: number;
  ambience: number;
  muted: boolean;
  /** Index into LOOK.heights. */
  resolution: number;
  grain: boolean;
  /** Step 191. */
  motionBlur: boolean;
  /** Day/night: cycling, or held at one time. */
  timeMode: TimeMode;
  /** D-058, on a phone: Take, Stunt and Boost on the right and what is held on the left. (A name of its own: `swapSides`, saved before, was the other way about.) */
  actsRight: boolean;
}

const SETTINGS_KEY = 'phone-snatcher/settings/v1';
const PROFILE_KEY = 'phone-snatcher/profile/v1';
/** Best results are per stage (Soho keeps the original key); cash, rides and upgrades are shared. */
const BEST_KEY = STAGE.id === 'soho' ? 'phone-snatcher/best/v1' : `phone-snatcher/best/${STAGE.id}/v1`;

export function defaultSettings(): Settings {
  return { mouseSensitivity: 1, master: AUDIO.defaults.master, music: AUDIO.defaults.music, sfx: AUDIO.defaults.sfx, voice: AUDIO.defaults.voice, ambience: AUDIO.defaults.ambience, muted: false, resolution: LOOK.resolution, grain: false, motionBlur: true, timeMode: 'cycle', actsRight: false };
}

function read<T>(key: string): Partial<T> {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as Partial<T>) : {};
  } catch {
    return {}; // private mode, corrupted JSON, no storage: fall back to defaults
  }
}

function write(key: string, value: unknown): void {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is optional.
  }
}

export function loadSettings(): Settings {
  const s = { ...defaultSettings(), ...read<Settings>(SETTINGS_KEY) };
  if (LOOK.heights[s.resolution] === undefined) s.resolution = LOOK.resolution;
  if (!TIME_MODES.includes(s.timeMode)) s.timeMode = 'cycle';
  return s;
}

/** Cash, vehicles and upgrades. */
export function loadProfile(): Profile {
  return repairProfile(read<Profile>(PROFILE_KEY));
}

export function saveProfile(p: Profile): void {
  write(PROFILE_KEY, p);
}

export function saveSettings(s: Settings): void {
  write(SETTINGS_KEY, s);
}

/** Best result per mission: highest score, and for timed missions the fastest win. */
export interface BestResult {
  score: number;
  time?: number;
}

export function loadBest(): Partial<Record<MissionId, BestResult>> {
  return read<Record<MissionId, BestResult>>(BEST_KEY);
}

/** Record a result; returns true if it is a new best score. */
export function recordBest(id: MissionId, score: number, winTime?: number): boolean {
  const all = loadBest();
  const prev = all[id];
  const better = !prev || score > prev.score;
  const next: BestResult = { score: Math.max(score, prev?.score ?? 0) };
  const bestTime = Math.min(winTime ?? Infinity, prev?.time ?? Infinity);
  if (Number.isFinite(bestTime)) next.time = bestTime;
  all[id] = next;
  write(BEST_KEY, all);
  return better;
}
