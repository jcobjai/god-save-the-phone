import { STUNTS, IMPACT } from '../config';
import type { NavProp } from '../map/types';
import { type StairBlock, inBlock } from './stairs';
import type { StreetSolid } from './streetSolids';

/** What was ridden into, as far as the ear is concerned. */
export type SurfaceKind = 'car' | 'bus' | 'police' | 'ped' | 'lamp' | 'wall' | 'glass' | 'bin' | 'bollard' | 'phonebox' | 'kerb' | 'stall' | 'tree' | 'barrier' | 'board' | 'rack' | 'default';
export type Intensity = 'light' | 'heavy';

export interface Impact {
  surface: SurfaceKind;
  intensity: Intensity;
  speed: number;
}

/** Under `light` m/s it is a bump, which makes no crash; over `heavy` it is a crash. */
export function intensityOf(speed: number): Intensity | null {
  return speed < IMPACT.light ? null : speed <= IMPACT.heavy ? 'light' : 'heavy';
}

const SOLID: Record<string, SurfaceKind> = { lamp: 'lamp', garden_lamp: 'lamp', signal: 'lamp', belisha: 'lamp', bus_stop: 'lamp', fingerpost: 'lamp', act: 'barrier', tree: 'tree', phone_box: 'phonebox', post_box: 'phonebox', keepleft: 'barrier', newsstand: 'stall', station: 'barrier' };
export function solidSurface(kind: string): SurfaceKind {
  return SOLID[kind] ?? 'default';
}
export const vehicleSurface = (kind: string): SurfaceKind => (kind === 'bus' ? 'bus' : 'car');

export interface ImpactProbe {
  x: number;
  y: number;
  z: number;
  /** Ground speed (m/s), and what was lost to a collision this tick. */
  speed: number;
  lost: number;
  /** Speed into the closure barriers this tick. */
  edge: number;
  /** A street of shopfronts. */
  shops: boolean;
  /** STUNTS: how high off the ground the wheels are (m). */
  air?: number;
}

interface Soft {
  x: number;
  z: number;
  kind: string;
  wait: number;
  day: boolean;
}

/**
 * Hears what the bike runs into. Solid things are told from the physics' lost speed and what stands nearest; bins, bollards,
 * boards, racks and benches are not solid, so they are met by distance and cost a little speed. Pure apart from its own timers.
 */
export class Impacts {
  readonly out: Impact[] = [];
  /** Grinding along a wall this tick. */
  scraping = false;
  /** Share of the speed kept through something that gives. */
  keep = 1;
  /** The day's shops are shut, and what they had out is in (step 539). */
  shut = false;
  /** Set on the tick a run of crashes earns a flourish. */
  flourish: 3 | 5 | null = null;
  private readonly cells = new Map<number, Soft[]>();
  private readonly wait = new Map<SurfaceKind, number>();
  private readonly recent: number[] = [];
  private time = 0;
  private lastY = 0;
  private flourishWait = 0;
  private blow: { surface: SurfaceKind; speed: number; ticks: number } | null = null;

  constructor(
    nav: { props: readonly NavProp[] },
    private readonly solids: readonly StreetSolid[],
    /** The stair heads: railings on a plinth. */
    private readonly stairs: readonly StairBlock[] = [],
  ) {
    for (const p of nav.props) {
      if (IMPACT.soft[p.type] === undefined) continue;
      const k = this.key(p.x, p.z);
      const list = this.cells.get(k);
      const s = { x: p.x, z: p.z, kind: p.type, wait: 0, day: p.day === true };
      if (list) list.push(s);
      else this.cells.set(k, [s]);
    }
  }

  private key(x: number, z: number): number {
    return (Math.floor(x / IMPACT.cell) + 512) * 4096 + Math.floor(z / IMPACT.cell) + 512;
  }

  step(dt: number, p: ImpactProbe): void {
    this.out.length = 0;
    this.keep = 1;
    this.flourish = null;
    this.time += dt;
    this.flourishWait = Math.max(0, this.flourishWait - dt);
    for (const [k, v] of this.wait) this.wait.set(k, v - dt);
    this.scraping = p.lost > IMPACT.scrapeLoss * dt && p.lost < IMPACT.light && p.speed > IMPACT.scrapeSpeed;

    // The physics spends a blow over a few ticks: add it up before deciding how hard it was.
    if (this.blow) {
      this.blow.speed = this.blow.surface === 'barrier' ? Math.max(this.blow.speed, p.edge) : this.blow.speed + p.lost;
      if (--this.blow.ticks <= 0) {
        this.hit(this.blow.surface, this.blow.speed);
        this.blow = null;
      }
    } else if (p.edge > IMPACT.light) this.blow = { surface: 'barrier', speed: p.edge, ticks: IMPACT.gather };
    else if (p.lost >= IMPACT.light) {
      const post = this.solids.find((s) => Math.hypot(s.x - p.x, s.z - p.z) < s.radius + IMPACT.touch);
      const rail = !post && this.stairs.some((b) => inBlock(b, p.x, p.z, IMPACT.touch));
      this.blow = { surface: post ? solidSurface(post.kind) : rail ? solidSurface('station') : p.shops ? 'glass' : 'wall', speed: p.lost, ticks: IMPACT.gather };
    }
    // Things that give.
    for (let cx = -1; cx <= 1; cx++)
      for (let cz = -1; cz <= 1; cz++)
        for (const s of this.cells.get(this.key(p.x + cx * IMPACT.cell, p.z + cz * IMPACT.cell)) ?? []) {
          s.wait = Math.max(0, s.wait - dt);
          const spec = IMPACT.soft[s.kind]!;
          if ((s.day && this.shut) || s.wait > 0 || p.speed < IMPACT.light || (p.air ?? 0) > STUNTS.over.things || Math.hypot(s.x - p.x, s.z - p.z) > spec.reach) continue;
          s.wait = IMPACT.softWait;
          this.hit(spec.surface as SurfaceKind, p.speed);
          this.keep = Math.min(this.keep, spec.keep);
        }
    if (p.y - this.lastY > IMPACT.kerbRise && p.speed > IMPACT.kerbSpeed && !p.air) this.hit('kerb', IMPACT.light, IMPACT.kerbWait);
    this.lastY = p.y;
  }

  /** Something hit that the physics does not know about (a car, a person). */
  hit(surface: SurfaceKind, speed: number, wait: number = IMPACT.cooldown): void {
    const intensity = intensityOf(speed);
    if (intensity === null || (this.wait.get(surface) ?? 0) > 1e-9) return;
    this.wait.set(surface, wait);
    this.out.push({ surface, intensity, speed });
    // A run of crashes is a run of crashes, not a nose along a wall.
    if (surface === 'kerb' || intensity === 'light') return;
    this.recent.push(this.time);
    while (this.recent.length > 0 && this.time - this.recent[0]! > IMPACT.run) this.recent.shift();
    if (this.recent.length >= 5 && this.flourishWait < IMPACT.run) {
      this.flourish = 5;
      this.recent.length = 0;
      this.flourishWait = IMPACT.run * 2;
    } else if (this.recent.length === 3 && this.flourishWait === 0) {
      this.flourish = 3;
      this.flourishWait = IMPACT.run - 0.01;
    }
  }
}
