import { lookOf } from './dining';

/**
 * GFX-MAP, step 430: what a clothes shop sells, from what it is called. The Same Jumper has one jumper, in one colour, on
 * everybody; Threadbare has next to nothing; Coat Check has coats, ticketed; Modern Tails evening dress; Hem & Haw frocks
 * whose hems agree on nothing; Blok has black.
 */
export interface House {
  range: readonly number[];
  legs: readonly number[];
  wall: number;
  wood: number;
  /** What the dummies have on: a coat to this height, a frock to one of these, a hat; nothing said: a top and trousers. */
  coat?: number;
  gowns?: readonly number[];
  hat?: number;
  /** All stand the same. */
  drilled?: boolean;
  /** How long the things on the rails are (m). */
  long: readonly number[];
  /** How far apart they hang, and how many are folded in a pile at most. */
  apart: number;
  piles: number;
  tickets?: boolean;
}

const HOUSES: Readonly<Record<string, House>> = {
  'THE SAME JUMPER': { range: [0xd09a24], legs: [0x2b3444], wall: 0xdcd6c8, wood: 0xb08a5a, drilled: true, long: [0.72], apart: 0.075, piles: 6 },
  THREADBARE: { range: [0x8a7e6a, 0x6e675c, 0x9c8f78, 0x5a5148], legs: [0x4a443c, 0x5e5648], wall: 0xb8b0a2, wood: 0x8a765a, long: [0.8, 1.1], apart: 0.5, piles: 1 },
  'COAT CHECK': { range: [0xb8925a, 0x28324a, 0x6e6e72, 0x5a3a28, 0x3f4f3c, 0x7a2430], legs: [0x23262e], wall: 0x5c6e66, wood: 0x5a3a22, coat: 0.45, long: [1.15, 1.3], apart: 0.1, piles: 2, tickets: true },
  'MODERN TAILS': { range: [0x17181c, 0xf2f0ea, 0x17181c, 0x2a2c34, 0x6a1420], legs: [0x17181c], wall: 0x6a2430, wood: 0x2a1c16, coat: 0.6, hat: 3, long: [1.1], apart: 0.085, piles: 3 },
  'HEM & HAW': { range: [0xd8486a, 0xf0b43a, 0x3a8a8a, 0xf2e6d8, 0x7a4a9a, 0xe88a5a, 0x4a6ab0], legs: [0xcabfae], wall: 0xf0d8d4, wood: 0xe8e0d4, gowns: [0.28, 0.42, 0.55, 0.36, 0.62], long: [0.85, 1.05, 1.3], apart: 0.085, piles: 2 },
  BLOK: { range: [0x141416, 0x1c1c1f], legs: [0x121214], wall: 0xf2f2f0, wood: 0x1e1e20, coat: 0.52, drilled: true, long: [1.0], apart: 0.14, piles: 4 },
};

let byLook: Map<number, House> | undefined;
/** By the shop's look (`lookOf` its sign); nothing for a clothes shop of another kind. */
export function houseOf(look: number): House | undefined {
  byLook ??= new Map(Object.entries(HOUSES).map(([n, h]) => [lookOf(`sg:${n}`), h]));
  return byLook.get(look);
}
