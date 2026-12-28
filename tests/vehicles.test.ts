import { describe, expect, it } from 'vitest';
import { PATROL, POLICE, UPGRADES, VEHICLES, VEHICLE_RULES, type VehicleId } from '../src/config';
import { BikeView } from '../src/render/BikeView';
import { NEUTRAL_INPUT, createMotion, forwardSpeed, stepMotion } from '../src/sim/bikeModel';
import { newProfile } from '../src/sim/profile';
import { buyUpgrade, buyVehicle, rideVehicle, vehicleTuning } from '../src/sim/shop';
import { createWanted, snatchHeat } from '../src/sim/wanted';
import { WANTED } from '../src/config';
import { DT, NAV, makeGame } from './harness';

const ids = Object.keys(VEHICLES) as VehicleId[];
const tune = (vehicle: VehicleId, extra = {}) => vehicleTuning({ vehicle, battery: false, tyres: false, ...extra });

describe('vehicles', () => {
  it('climb in price, speed and Patrol interest from a free bicycle', () => {
    expect(ids).toEqual(['bicycle', 'scooter', 'ebike', 'motorbike']);
    expect(VEHICLES.bicycle.price).toBe(0);
    for (let i = 1; i < ids.length; i++) {
      const [a, b] = [ids[i - 1]!, ids[i]!];
      expect(VEHICLES[b].price).toBeGreaterThan(VEHICLES[a].price);
      expect(tune(b).maxSpeed).toBeGreaterThan(tune(a).maxSpeed);
      expect(VEHICLES[b].threat).toBeGreaterThan(VEHICLES[a].threat);
    }
    // Told apart in a short Soho street, not only on paper: each step up pulls away harder, and the motorbike is no bicycle.
    for (let i = 1; i < ids.length; i++) expect(tune(ids[i]!).accel).toBeGreaterThan(tune(ids[i - 1]!).accel);
    expect(tune('motorbike').maxSpeed).toBeGreaterThan(tune('bicycle').maxSpeed * 1.8);
    expect(tune('motorbike').accel).toBeGreaterThan(tune('bicycle').accel * 2);
  });
  it('a bicycle out-turns a motorbike; a motorbike respects a five-star car', () => {
    expect(tune('bicycle').turnRateHigh).toBeGreaterThan(tune('motorbike').turnRateHigh);
    const car = POLICE.speed.car * (1 + POLICE.speedPerStar * 4) * PATROL.effort[5]!.speed;
    expect(tune('motorbike').boostMaxSpeed).toBeGreaterThan(car);
    expect(tune('bicycle').boostMaxSpeed).toBeLessThan(car);
  });
  it('each one actually reaches its top speed', () => {
    for (const id of ids) {
      const t = tune(id);
      const m = createMotion(0, t.boostTank);
      for (let i = 0; i < 60 * 14; i++) stepMotion(m, { ...NEUTRAL_INPUT, throttle: 1 }, DT, true, t);
      expect(forwardSpeed(m)).toBeGreaterThan(t.maxSpeed * 0.97);
    }
  });
  it('are bought with banked cash, once, and can be swapped', () => {
    const p = newProfile();
    expect(buyVehicle(p, 'ebike')).toBe('poor');
    p.cash = VEHICLES.ebike.price + 10;
    expect(buyVehicle(p, 'ebike')).toBe('ok');
    expect(p).toMatchObject({ cash: 10, vehicle: 'ebike' });
    expect(buyVehicle(p, 'ebike')).toBe('owned');
    expect(p.cash).toBe(10);
    expect(rideVehicle(p, 'bicycle')).toBe(true);
    expect(rideVehicle(p, 'motorbike')).toBe(false);
    p.cash = 1000;
    expect(buyUpgrade(p, 'battery')).toBe('ok');
    expect(buyUpgrade(p, 'battery')).toBe('owned');
    expect(vehicleTuning(p).boostTank).toBeCloseTo(tune('bicycle').boostTank * UPGRADES.battery.scale);
  });
  it('a motorbike snatch brings more heat than a bicycle one', () => {
    const heat = (id: VehicleId): number => snatchHeat(createWanted(), true, true, WANTED, VEHICLES[id].threat);
    expect(heat('motorbike')).toBeGreaterThan(heat('ebike'));
    expect(heat('bicycle')).toBeLessThan(heat('ebike'));
  });
  it('a motorbike is slowed in a mews and refused at an arcade; a bicycle is neither', () => {
    const yard = NAV.roads.edges.find((e) => e.alley && Math.abs(e.points[0]![0]) < 450)!;
    const mid = [(yard.points[0]![0] + yard.points[1]![0]) / 2, (yard.points[0]![1] + yard.points[1]![1]) / 2] as const;
    const door = NAV.venues.find((v) => v.kind === 'arcade')!;
    for (const id of ['motorbike', 'bicycle'] as const) {
      const { g, bike } = makeGame();
      g.profile.vehicle = id;
      g.applyVehicle();
      bike.to(mid[0], mid[1]);
      g.step(DT, false);
      if (g.ground.alley) expect(bike.motion.speedScale).toBe(id === 'motorbike' ? VEHICLE_RULES.mewsSpeedScale : 1);
      bike.to(door.x, door.z);
      bike.motion.heading = door.h + Math.PI;
      bike.motion.vx = Math.sin(bike.motion.heading) * 8;
      bike.motion.vz = -Math.cos(bike.motion.heading) * 8;
      g.step(DT, false);
      expect(g.passage !== null).toBe(id === 'bicycle');
      expect(g.events.some((e) => e.type === 'too_wide')).toBe(id === 'motorbike');
    }
  });
  it('holding use at the shop opens the counter', () => {
    const { g, bike, run } = makeGame();
    const shop = NAV.venues.find((v) => v.kind === 'bikes')!;
    bike.to(shop.x, shop.z);
    expect(run(VEHICLE_RULES.shopHold + 0.2, true).find((e) => e.type === 'open_shop')).toMatchObject({ venue: shop.id });
    expect(g.profile.vehicle).toBe('bicycle');
  });
  it('have four different silhouettes inside the triangle budget', () => {
    const v = new BikeView('bicycle');
    const seen = new Set<number>();
    for (const id of ids) {
      v.setVehicle(id);
      v.update({ x: 0, y: 0, z: 0, heading: 0, lean: 0, steer: 0.2, odometer: 2 }, DT, true);
      expect(v.mopedTriangles, id).toBeGreaterThan(400);
      expect(v.mopedTriangles, id).toBeLessThan(2000);
      seen.add(v.mopedTriangles);
    }
    expect(seen.size).toBe(4);
  });
});

describe('the E-bike in a corner (Leo, 26 December: "改埋佢")', () => {
  /** Whether it skids at any time in a second and a half on full lock, from flat out. */
  const skids = (tyres: boolean, boost: boolean): boolean => {
    const t = vehicleTuning({ vehicle: 'ebike', battery: false, tyres });
    const m = createMotion(0, 99);
    m.vz = -(boost ? t.boostMaxSpeed : t.maxSpeed);
    let slid = false;
    for (let i = 0; i < 90; i++) {
      stepMotion(m, { ...NEUTRAL_INPUT, throttle: 1, steer: 1, boost }, 1 / 60, true, t);
      slid ||= m.sliding;
    }
    return slid;
  };
  it('holds the road at top speed, and boosting too with the better tyres', () => {
    expect([skids(false, false), skids(true, false), skids(true, true)]).toEqual([false, false, false]);
    // What the tyres are for.
    expect(skids(false, true)).toBe(true);
  });
});
