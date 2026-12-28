import type { Intensity, SurfaceKind } from '../sim/impacts';

/**
 * Which recordings a crash may use. Every round-one effect is kept and still played: the old `hit` is the fallback for anything
 * untagged, and one of a car's. A surface without its own light or heavy take borrows the other.
 */
export const CRASH: Record<SurfaceKind, Partial<Record<Intensity, readonly string[]>>> = {
  car: { light: ['x_car_light_a', 'x_car_light_b'], heavy: ['x_car_heavy_a', 'hit_car', 'hit'] },
  bus: { light: ['x_car_light_a'], heavy: ['x_bus_heavy_a'] },
  police: { light: ['x_car_light_a'], heavy: ['hit_car', 'x_car_heavy_a'] },
  ped: { light: ['hit_person_a', 'hit_person_b'], heavy: ['hit_person_b', 'hit_person_a'] },
  lamp: { light: ['x_lamp_light_a'], heavy: ['hit_pole_a', 'hit_pole_b'] },
  wall: { light: ['x_wall_light_a', 'hit_wall_a'], heavy: ['hit_wall_b', 'hit_wall_a'] },
  glass: { light: ['x_glass_light_a'], heavy: ['x_glass_heavy_a'] },
  bin: { light: ['x_bin_light_a'], heavy: ['x_bin_heavy_a', 'x_bin_heavy_b'] },
  bollard: { light: ['x_bollard_light_a'], heavy: ['x_bollard_heavy_a', 'x_bollard_heavy_b'] },
  phonebox: { heavy: ['x_phonebox_heavy_a'] },
  kerb: { light: ['x_kerb_light_a', 'x_kerb_light_b'] },
  stall: { heavy: ['x_stall_heavy_a'] },
  tree: { heavy: ['x_tree_heavy_a'] },
  barrier: { light: ['x_barrier_light_a'], heavy: ['x_barrier_heavy_a'] },
  board: { light: ['x_board_light_a'] },
  rack: { heavy: ['x_rack_heavy_a'] },
  default: { light: ['hit'], heavy: ['hit'] },
};

export function crashTakes(surface: SurfaceKind, intensity: Intensity): readonly string[] {
  const s = CRASH[surface];
  return s[intensity] ?? s[intensity === 'light' ? 'heavy' : 'light'] ?? CRASH.default.heavy!;
}

export interface Take {
  name: string;
  rate: number;
  volume: number;
}

/** Never the same take twice running, never quite the same pitch (4 %) or level (1.5 dB) twice. Counts, so it needs no dice. */
export class Takes {
  private readonly last = new Map<string, number>();
  private n = 0;

  next(key: string, list: readonly string[]): Take {
    this.n++;
    const was = this.last.get(key) ?? -1;
    let i = (was + 1) % list.length;
    // With three or more, skip now and then so it is not simply a loop.
    if (list.length > 2 && this.n % 5 === 0) i = (i + 1) % list.length === was ? i : (i + 1) % list.length;
    this.last.set(key, i);
    const a = Math.sin(this.n * 12.9898);
    const b = Math.sin(this.n * 78.233);
    return { name: list[i]!, rate: 1 + a * 0.04, volume: 10 ** ((b * 1.5) / 20) };
  }
}
