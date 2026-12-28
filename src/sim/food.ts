import { FOOD, HEALTH } from '../config';
import { type ConditionState, heal } from './condition';
import type { Profile } from './profile';

export type FoodKind = 'chippy' | 'cafe' | 'steak';

/** Buy a meal. Charges only when it is eaten. */
export function eat(profile: Profile, c: ConditionState, kind: FoodKind): 'ok' | 'full' | 'poor' {
  const meal = FOOD[kind];
  if (c.value >= HEALTH.max) return 'full';
  if (profile.cash < meal.price) return 'poor';
  profile.cash -= meal.price;
  heal(c, meal.heal);
  return 'ok';
}
