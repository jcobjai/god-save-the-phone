import { TOUCH } from '../core/device';
import { sentence, titled } from './words';
import { BUYERS, CARRY, DISGUISE, OUTFITS, SHOPS, UPGRADES, VEHICLES, type VehicleId } from '../config';
import { bagValue, haulBonus } from '../sim/carry';
import { type Purchase, buyUpgrade, buyVape, buyVehicle, isFence, rideVehicle, sellPrice, vehicleTuning } from '../sim/shop';
import { buyOutfit, wearOutfit } from '../sim/outfits';
import type { Profile } from '../sim/profile';
import type { Gameplay } from '../sim/Gameplay';
import type { NavVenue } from '../map/types';
import type { MenuItem, MenuScreen } from './Menus';

export interface ShopContext {
  venue: NavVenue;
  profile: Profile;
  game: Gameplay;
  leave: () => void;
  /** Redraw after a change; also saves and refits the bike. */
  changed: (screen: (note: string) => MenuScreen, note: string) => void;
  /** A picture of a ride for the shop window (FB-1211-9), if the view can draw one. */
  picture?: (id: VehicleId) => string;
}

const MPH = 2.23694;
const pounds = (n: number): string => `£${n}`;
/** How a shop turns you away. */
export const POOR = 'Come back with more money';
const said: Record<Purchase, string> = { ok: 'Pleasure doing business. No receipt, obviously.', owned: 'You already have one of those.', poor: `${POOR}. Banked money.` };

/** The four things worth comparing, as shares of the best there is. */
function rideStats(p: Profile, id: VehicleId): { label: string; value: number }[] {
  const fit = (v: VehicleId): ReturnType<typeof vehicleTuning> => vehicleTuning({ vehicle: v, battery: p.battery, tyres: p.tyres });
  const best = fit('motorbike');
  const t = fit(id);
  return [
    { label: `Top speed, ${Math.round(t.maxSpeed * MPH)} mph`, value: t.maxSpeed / best.maxSpeed },
    { label: 'Getaway', value: t.accel / best.accel },
    { label: `Boost, ${Math.round(t.boostMaxSpeed * MPH)} mph`, value: (t.boostMaxSpeed * t.boostTank) / (best.boostMaxSpeed * best.boostTank) },
    { label: 'Corners', value: t.turnRateHigh / fit('scooter').turnRateHigh },
  ];
}

/** "Two Wheels Good" and friends: four rides and two things to bolt on. */
export function bikeShop(c: ShopContext, note = ''): MenuScreen {
  const { profile: p } = c;
  const again = (n: string): MenuScreen => bikeShop(c, n);
  const now = rideStats(p, p.vehicle);
  const price = (cost: number, owned: boolean, riding = false): MenuItem['tag'] =>
    riding ? { text: 'Riding' } : owned ? { text: 'Yours' } : p.cash >= cost ? { text: `Buy for ${pounds(cost)}`, kind: 'ready' } : { text: `${pounds(cost)}, ${pounds(cost - p.cash)} short`, kind: 'short' };
  const items: MenuItem[] = (Object.keys(VEHICLES) as VehicleId[]).map((id) => {
    const v = VEHICLES[id];
    const owned = p.owned.includes(id);
    return {
      label: sentence(v.name),
      tag: price(v.price, owned, p.vehicle === id)!,
      stats: rideStats(p, id).map((s, i) => ({ ...s, now: now[i]!.value })),
      ...(c.picture ? { picture: c.picture(id) } : {}),
      hint: `${v.blurb} ${v.tight ? 'Fits alleys and arcades.' : 'No mews, no arcades.'} Patrol interest: ${v.interest}.`,
      action: () => {
        if (owned) c.changed(again, rideVehicle(p, id) ? `Out with the ${v.name.toLowerCase()}.` : '');
        else {
          const r = buyVehicle(p, id);
          c.changed(again, r === 'ok' ? `The ${v.name.toLowerCase()} is yours. No receipt, obviously.` : said[r]);
        }
      },
    };
  });
  for (const id of ['battery', 'tyres'] as const) {
    const u = UPGRADES[id];
    items.push({ label: sentence(u.name), tag: p[id] ? { text: 'Fitted' } : price(u.price, false)!, hint: u.blurb, action: () => c.changed(again, said[buyUpgrade(p, id)]) });
  }
  items.push({
    label: 'Delivery jacket',
    tag: price(DISGUISE.jacketPrice, false)!,
    hint: `${DISGUISE.jacket} seconds of being nobody's business. The Patrol sees half as far: there are four hundred of you.`,
    action: () => {
      if (p.cash < DISGUISE.jacketPrice) return c.changed(again, said.poor);
      p.cash -= DISGUISE.jacketPrice;
      c.game.newDescription('jacket');
      c.changed(again, 'Somebody will be wanting their noodles.');
    },
  });
  items.push({ label: 'Leave', action: c.leave });
  return { kind: 'shop', ident: 'MARKETS', strap: c.venue.street, title: titled(c.venue.name), subtitle: `Banked ${pounds(p.cash)}.${note ? `   ${note}` : c.game.score.phonesHeld > 0 ? '   Phones in the bag are not money yet: stash them.' : ''}`, items, onBack: c.leave };
}

/** Sweets in the window, phones in a drawer. Or a repair shop that does not ask. */
export function fenceShop(c: ShopContext, note = ''): MenuScreen {
  const { game, profile: p, venue } = c;
  const kind = venue.kind;
  const again = (n: string): MenuScreen => fenceShop(c, n);
  const bag = game.score.bag;
  const extra = haulBonus(bag.length);
  const well = game.favoured === venue.id;
  const offer = isFence(kind) ? Math.round(bag.reduce((n, q) => n + sellPrice(kind, q, well ? BUYERS.bonus : 1), 0) * (1 + extra)) : 0;
  const tiers = (['flagship', 'standard', 'battered'] as const).map((t) => `${bag.filter((q) => q.tier === t).length} ${CARRY.tiers[t].label}`).join(', ');
  const lines = { ok: 'We recycle, in a manner of speaking.', empty: 'Come back when you are carrying something.', marked: 'Not in here like that. Wash first.', no: 'We do not do that.' };
  return {
    kind: 'shop',
    ident: 'MARKETS',
    strap: venue.street,
    title: titled(venue.name),
    subtitle: `Banked ${pounds(p.cash)}.${note ? `   ${note}` : well ? '   Paying well today.' : ''}`,
    items: [
      {
        label: game.mark > 0 ? 'They are looking at the red' : bag.length ? `Sell ${bag.length} phone${bag.length === 1 ? '' : 's'} for ${pounds(offer)}` : 'Nothing to sell',
        hint: kind === 'candy' ? `Bag: ${tiers} (stash value ${pounds(Math.round(bagValue(bag) * (1 + extra)))}${extra > 0 ? `, haul +${Math.round(extra * 100)}%` : ''}). Nobody wants an Anadroid.` : `Bag: ${tiers} (stash value ${pounds(Math.round(bagValue(bag) * (1 + extra)))}${extra > 0 ? `, haul +${Math.round(extra * 100)}%` : ''}). We fix them, don't ask. ORCHID PROs especially.`,
        action: () => c.changed(again, lines[game.sell(kind, venue.name, venue.id)]),
      },
      { label: 'Leave', action: c.leave },
    ],
    onBack: c.leave,
  };
}

/** A wall of invented plastic. */
export function vapeShop(c: ShopContext, note = ''): MenuScreen {
  const { profile: p, game } = c;
  const again = (n: string): MenuScreen => vapeShop(c, n);
  const V = SHOPS.vape;
  const items: MenuItem[] = V.flavours.map((name) => ({
    label: `${sentence(name)}, ${pounds(V.price)}`,
    hint: `${TOUCH ? 'Tap Vape' : 'Press V (pad: d-pad up)'}. ${V.buff.time} s of feeling lighter, then ${V.cough.time} s of regretting it. Carrying ${p.vapes} of ${V.slots}. Not for anyone sensible.`,
    action: () => {
      const r = buyVape(p);
      c.changed(again, r === 'owned' ? 'Two is plenty. Two is too many.' : r === 'poor' ? said.poor : `${name}. Your lungs send their regards.`);
    },
  }));
  items.push({
    label: `Energy can, ${pounds(SHOPS.can.price)}`,
    hint: 'Fills the boost tank. Contents unknown, colour alarming.',
    action: () => {
      if (p.cash < SHOPS.can.price) return c.changed(again, said.poor);
      p.cash -= SHOPS.can.price;
      game.fillBoost();
      c.changed(again, 'Fizzing.');
    },
  });
  items.push({ label: 'Leave', action: c.leave });
  return { kind: 'shop', ident: 'MARKETS', strap: c.venue.street, title: titled(c.venue.name), subtitle: `Banked ${pounds(p.cash)}.${note ? `   ${note}` : ''}`, items, onBack: c.leave };
}

const outfitNote = (r: 'disguised' | 'waiting' | 'plain'): string =>
  r === 'disguised' ? 'The description is out of date. No receipt, obviously.' : r === 'waiting' ? 'The description has not caught up with the last change yet.' : 'Worn out of the shop. No receipt, obviously.';

/** The clothes shop: what is worn over the balaclava. Changing in here is a new description for the Patrol to find. */
export function fashionShop(c: ShopContext, note = ''): MenuScreen {
  const { profile: p, game } = c;
  const again = (n: string): MenuScreen => fashionShop(c, n);
  const items: MenuItem[] = OUTFITS.list.map((o) => {
    const owned = p.outfits.includes(o.id);
    const worn = p.outfit === o.id;
    const tag: MenuItem['tag'] = worn ? { text: 'Wearing' } : owned ? { text: 'Yours, free to wear', kind: 'ready' } : p.cash >= o.price ? { text: `Buy for ${pounds(o.price)}`, kind: 'ready' } : { text: `${pounds(o.price)}, ${pounds(o.price - p.cash)} short`, kind: 'short' };
    return {
      label: o.name,
      tag,
      hint: `Worn over the balaclava. ${OUTFITS.wearDisguise} seconds of the radio describing somebody else, if you are being looked for and have not changed lately. Nobody is fooled at four stars or five.`,
      action: () => {
        if (worn) return c.changed(again, 'You are already wearing that.');
        if (owned) {
          wearOutfit(p, o.id);
          return c.changed(again, outfitNote(game.changeOutfit()));
        }
        const r = buyOutfit(p, o.id);
        c.changed(again, r === 'ok' ? `${o.name}. ${outfitNote(game.changeOutfit())}` : said[r]);
      },
    };
  });
  items.push({ label: 'Leave', action: c.leave });
  return { kind: 'shop', ident: 'MARKETS', strap: c.venue.street, title: titled(c.venue.name), subtitle: `Banked ${pounds(p.cash)}.${note ? `   ${note}` : '   The balaclava stays. It is not for sale and it is not optional.'}`, items, onBack: c.leave };
}

/** Which row to start on: in a ride shop, the next one the bank will cover. */
export function shopStart(c: ShopContext): number {
  if (c.venue.kind !== 'bikes') return 0;
  const ids = Object.keys(VEHICLES) as VehicleId[];
  const next = ids.findIndex((v) => !c.profile.owned.includes(v));
  return next < 0 ? ids.indexOf(c.profile.vehicle) : next;
}

/** The counter for a venue, or null if there is nothing to buy. */
export function shopScreen(c: ShopContext): MenuScreen | null {
  switch (c.venue.kind) {
    case 'bikes':
      return bikeShop(c);
    case 'candy':
    case 'repair':
      return fenceShop(c);
    case 'vape':
      return vapeShop(c);
    case 'fashion':
      return fashionShop(c);
    default:
      return null;
  }
}
