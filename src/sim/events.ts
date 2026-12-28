import type { VehicleKind } from '../map/tiles';
import type { HurtCause } from './condition';
import type { FoodKind } from './food';
import type { Intensity, SurfaceKind } from './impacts';
import type { BarkPool } from './barks';
import type { PhoneTier } from './carry';
import type { ItemKind } from './items';
import type { UnitKind } from './Police';
import type { Trick } from './stunts';

/** VERSUS (D-043): ridden into from the side or behind; both head-on; by somebody on one wheel; by somebody turning over in the air. */
export type RamKind = 'side' | 'head' | 'wheelie' | 'turn';

/** Things that happened in the sim this tick. Later systems (wanted level, HUD, audio) react to these. */
export type GameEvent =
  /** `also`: one of the rest of what Many Hands took: counted, but not a crime of its own. */
  | { type: 'snatch'; x: number; z: number; gain: number; combo: number; witnesses: number; tier: PhoneTier; double?: boolean; flying?: boolean; also?: boolean }
  | { type: 'snatch_miss' }
  | { type: 'ped_hit'; x: number; z: number; speed: number }
  | { type: 'crash'; x: number; z: number; speed: number; kind: VehicleKind }
  | { type: 'impact'; surface: SurfaceKind; intensity: Intensity; speed: number; x: number; z: number }
  | { type: 'flourish'; crashes: 3 | 5 }
  | { type: 'combo_lost' }
  | { type: 'wanted_changed'; stars: number; previous: number }
  | { type: 'escaped' }
  | { type: 'busted'; lostPhones: number; lostValue: number; how: 'patrol' | 'hospital'; fine: number; by?: string }
  | { type: 'hurt'; cause: HurtCause; amount: number; value: number }
  | { type: 'ate'; kind: FoodKind; healed: number; where: string }
  | { type: 'officer_hit'; x: number; z: number }
  | { type: 'banked'; phones: number; cash: number; bonus: number; where: string }
  | { type: 'puff' }
  | { type: 'cough' }
  | { type: 'creator' }
  | { type: 'creator_down' }
  | { type: 'sprayed'; hit: boolean }
  | { type: 'washed'; where: string }
  | { type: 'open_shop'; venue: number }
  | { type: 'buyer_changed'; venue: number }
  | { type: 'too_wide'; where: 'arcade' | 'mews' }
  | { type: 'bag_heavy' }
  | { type: 'reference'; number: string }
  | { type: 'shout'; x: number; z: number; text: string; pool: BarkPool; line: number }
  | { type: 'gave_up'; x: number; z: number }
  | { type: 'packed_up' }
  | { type: 'disguise'; how: 'hood' | 'bike' | 'jacket' | 'outfit' }
  | { type: 'golden_over' }
  /** The first star after the golden hour. */
  | { type: 'escalated' }
  | { type: 'ram'; kind: 'moped' | 'car' }
  | { type: 'thrown'; x: number; z: number }
  | { type: 'reclaimed'; value: number }
  | { type: 'hero_missed' }
  | { type: 'knocked_off'; cause: string; phones: number; value: number }
  /** STUNTS: off the ground; so many seconds on one wheel; a turn landed; off the bike, and what is on the road; some of it back; the rest gone. */
  | { type: 'hop' }
  | { type: 'wheelie'; seconds: number }
  | { type: 'landed'; trick: Trick; turns: number }
  | { type: 'fell'; phones: number; value: number }
  | { type: 'gathered'; phones: number }
  | { type: 'loose_gone'; phones: number }
  /** VERSUS: knocked off by a rival, or a rival by this rider: their name, how, what the hitter took, and what fell on the road. */
  | { type: 'rammed'; by: string; how: RamKind; taken: number; phones: number; what?: ItemKind }
  | { type: 'ram_landed'; who: string; how: RamKind; taken: number; what?: ItemKind }
  /** D-045: a stunt that came to nothing: they had only just got up, were in the vest, or it went by them (`by`, m). */
  | { type: 'ram_missed'; who: string; why: 'up' | 'vest' | 'wide'; by: number }
  /** Phones gone out of this bag to somebody's arms or pigeon; a pigeon is back with so many of theirs. */
  | { type: 'robbed'; by: string; what: 'hands' | 'bird'; phones: number }
  | { type: 'bird_home'; who: string; phones: number }
  /** ITEMS: picked up; no room for it; used (`at`: where each arm went); X with nothing it would do; over; an officer or a vehicle meets a skin. */
  | { type: 'item_found'; kind: ItemKind }
  | { type: 'items_full' }
  | { type: 'item_used'; kind: ItemKind; x: number; z: number; at?: readonly { x: number; z: number }[] }
  | { type: 'item_idle'; kind: ItemKind }
  | { type: 'item_over'; kind: ItemKind }
  | { type: 'slipped'; kind: UnitKind; x: number; z: number }
  | { type: 'radio'; who: string; text: string; pool: BarkPool; line: number }
  | { type: 'heli_inbound' }
  | { type: 'pickup'; x: number; z: number }
  | { type: 'pavement_ride' }
  | { type: 'passage'; name: string; time: number }
  | { type: 'passage_exit' }
  | { type: 'cut_found'; name: string; kind: 'through' | 'mews' | 'arcade'; found: number; total: number; cash: number }
  | { type: 'mission_won'; id: string }
  | { type: 'mission_failed'; id: string; reason: string };

export type GameEventType = GameEvent['type'];
