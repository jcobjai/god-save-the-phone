import { BIKE, SHOPS, UPGRADES, VEHICLES, type VehicleId } from '../config';
import type { Rng } from '../core/rng';
import type { BikeTuning } from './bikeModel';
import type { Phone } from './carry';
import type { Profile } from './profile';

/** Handling of the owned vehicle with whatever has been bolted on. */
export function vehicleTuning(p: Pick<Profile, 'vehicle' | 'battery' | 'tyres'>): BikeTuning {
  const t: BikeTuning = { ...BIKE, ...VEHICLES[p.vehicle].tuning };
  return {
    ...t,
    boostTank: t.boostTank * (p.battery ? UPGRADES.battery.scale : 1),
    gripLimit: t.gripLimit * (p.tyres ? UPGRADES.tyres.scale : 1),
    grip: t.grip * (p.tyres ? UPGRADES.tyres.scale : 1),
  };
}

/** What a counter pays for a phone. */
export function sellPrice(kind: keyof typeof SHOPS.fences, p: Phone, scale = 1): number {
  return Math.round(p.value * SHOPS.fences[kind][p.tier] * scale);
}

/** The next fence to pay well: any of `fences` but the one that did (the only one, if there is only one). */
export function pickBuyer(rng: Rng, fences: readonly number[], current: number): number {
  const others = fences.filter((f) => f !== current);
  if (others.length === 0) return fences.length > 0 ? fences[0]! : -1;
  return others[rng.int(others.length)]!;
}

export function isFence(kind: string): kind is keyof typeof SHOPS.fences {
  return kind in SHOPS.fences;
}

export function buyVape(p: Profile): Purchase {
  if (p.vapes >= SHOPS.vape.slots) return 'owned';
  if (p.cash < SHOPS.vape.price) return 'poor';
  p.cash -= SHOPS.vape.price;
  p.vapes++;
  return 'ok';
}

export type Purchase = 'ok' | 'owned' | 'poor';

/** Buy a vehicle and get on it. Banked cash only. */
export function buyVehicle(p: Profile, id: VehicleId): Purchase {
  if (p.owned.includes(id)) return 'owned';
  if (p.cash < VEHICLES[id].price) return 'poor';
  p.cash -= VEHICLES[id].price;
  p.owned.push(id);
  p.vehicle = id;
  return 'ok';
}

/** Swap to something already owned. */
export function rideVehicle(p: Profile, id: VehicleId): boolean {
  if (!p.owned.includes(id)) return false;
  p.vehicle = id;
  return true;
}

export function buyUpgrade(p: Profile, id: keyof typeof UPGRADES): Purchase {
  if (p[id]) return 'owned';
  if (p.cash < UPGRADES[id].price) return 'poor';
  p.cash -= UPGRADES[id].price;
  p[id] = true;
  return 'ok';
}
