import { HELI } from '../config';

/** The five-star helicopter: a spotlight and a radio, nothing else. */
export class Heli {
  active = false;
  x = 0;
  z = 0;
  y: number = HELI.height;
  px = 0;
  pz = 0;
  heading = 0;
  pheading = 0;
  spotX = 0;
  spotZ = 0;
  pspotX = 0;
  pspotZ = 0;
  /** The light is on the player. */
  sees = false;
  private delay = 0;
  private angle = 0;
  private sweep = 0;

  clear(): void {
    this.active = false;
    this.sees = false;
    this.delay = 0;
  }

  /**
   * One tick. `tight` means overhead cover narrows the light (alleys); `covered` hides the player altogether (arcades).
   * Returns true on the tick it arrives.
   */
  step(dt: number, player: { x: number; z: number }, stars: number, lastX: number, lastZ: number, tight: boolean, covered: boolean): boolean {
    let arrived = false;
    if (!this.active) {
      this.sees = false;
      if (stars < HELI.stars) {
        this.delay = 0;
        return false;
      }
      this.delay += dt;
      if (this.delay < HELI.delay) return false;
      this.active = true;
      arrived = true;
      this.x = this.px = player.x - HELI.arriveFrom;
      this.z = this.pz = player.z - HELI.arriveFrom * 0.4;
      this.spotX = this.pspotX = lastX;
      this.spotZ = this.pspotZ = lastZ;
      this.sweep = 0;
    }
    this.px = this.x;
    this.pz = this.z;
    this.pheading = this.heading;
    this.pspotX = this.spotX;
    this.pspotZ = this.spotZ;

    const leaving = stars < HELI.stars;
    this.angle += dt * HELI.orbitRate;
    if (Math.hypot(this.x - this.spotX, this.z - this.spotZ) < HELI.lightReach) this.sweep += dt;
    // The light chases what it can see, and otherwise sweeps wider and wider round the last sighting.
    const reach = Math.min(HELI.sweepMax, this.sweep * HELI.sweepGrow);
    const aimX = this.sees ? player.x : lastX + Math.cos(this.sweep * HELI.sweepRate) * reach;
    const aimZ = this.sees ? player.z : lastZ + Math.sin(this.sweep * HELI.sweepRate) * reach;
    const dx = aimX - this.spotX;
    const dz = aimZ - this.spotZ;
    const d = Math.hypot(dx, dz);
    const step = Math.min(d, HELI.spotSpeed * dt);
    if (d > 1e-6) {
      this.spotX += (dx / d) * step;
      this.spotZ += (dz / d) * step;
    }

    const homeX = leaving ? this.x + HELI.arriveFrom : this.spotX + Math.cos(this.angle) * HELI.orbit;
    const homeZ = leaving ? this.z - HELI.arriveFrom : this.spotZ + Math.sin(this.angle) * HELI.orbit;
    const hx = homeX - this.x;
    const hz = homeZ - this.z;
    const hd = Math.hypot(hx, hz);
    const hs = Math.min(hd, HELI.speed * dt);
    if (hd > 1e-6) {
      this.x += (hx / hd) * hs;
      this.z += (hz / hd) * hs;
      let turn = Math.atan2(hx, -hz) - this.heading;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      this.heading += turn * Math.min(1, dt * 2);
    }
    if (leaving && Math.hypot(this.x - player.x, this.z - player.z) > HELI.leaveAt) this.active = false;

    const overhead = Math.hypot(this.x - this.spotX, this.z - this.spotZ) < HELI.lightReach;
    const was = this.sees;
    this.sees = !leaving && !covered && overhead && Math.hypot(this.spotX - player.x, this.spotZ - player.z) < (tight ? HELI.tightRadius : HELI.spotRadius);
    if (was && !this.sees) this.sweep = 0;
    return arrived;
  }
}
