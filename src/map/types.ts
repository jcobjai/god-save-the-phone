import type { Kerbs } from './kerbs';
/**
 * Shapes of the baked map data in public/assets/map/ (written by scripts/bake-map.ts).
 * All coordinates are local metres: +X east, -Z north. 2D points are [x, z].
 * Derived from OpenStreetMap — © OpenStreetMap contributors, ODbL 1.0.
 */
import type { LocalRect } from './projection';
import type { ShopTypeId } from './shops';
import type { VenueKind } from './venues';

export type XZ = [number, number];

export interface NavEdge {
  /** Indices into the owning graph's `nodes`. */
  a: number;
  b: number;
  /** Polyline from node a to node b, inclusive. */
  points: XZ[];
}

export interface RoadEdge extends NavEdge {
  name: string;
  /** OSM highway class the road is treated as. */
  class: string;
  /** Carriageway width (m). */
  width: number;
  /** True if traffic may only travel a -> b. */
  oneway: boolean;
  /** Too tight for cars and patrol vehicles (alleys, mews, yards). */
  alley?: boolean;
  /** Where it is narrower than `width`, for a pavement before the houses (added at load by kerbs.ts, never baked). */
  kerbs?: Kerbs;
}

/** `street` is a closed carriageway (added at load by peopleStreet.ts, never baked). */
export type PavementKind = 'footway' | 'crossing' | 'sidewalk' | 'pedestrian' | 'street';

export interface PavementEdge extends NavEdge {
  kind: PavementKind;
  /** Of a `street`: how wide it is (m). */
  width?: number;
  /** Step 220 (`kerbside`): how far to either side of it people may keep (m), if the pavement is narrow; and whether some of it is in a road. */
  room?: number;
  low?: boolean;
}

export interface NavGraph<E extends NavEdge> {
  nodes: XZ[];
  edges: E[];
}

export interface NavPlace {
  name: string;
  kind: string;
  x: number;
  z: number;
}

export interface NavSpawn {
  name: string;
  x: number;
  z: number;
  /** Compass bearing in radians: 0 = north (-Z), PI/2 = east (+X). */
  heading: number;
  /** Name of the road the spawn was snapped to. */
  road: string;
}

export interface NavProp {
  type: string;
  x: number;
  z: number;
  /** Compass bearing towards the nearest road, for things that face it. */
  h?: number;
  /** Style variant (lamps: 1 = tall white type for the big roads). */
  s?: number;
  /** Ground it stands on, if that is not the pavement. */
  y?: number;
  /** A railing's: how many times its model's own length it is (`railProps`, at load). */
  wide?: number;
  /** Its shop shuts for the night and takes it in (`withPutAway`, at load). */
  day?: true;
  /** A tree's: how far it is to the nearest house (m), put in at load (`withTreeRoom`). */
  room?: number;
  /** A tree's: it stands on grass (`onLawns`, at load). */
  soft?: true;
  /** And if not, the bearing of the nearest road, for the grille it stands in. */
  along?: number;
}

export interface NavData {
  version: number;
  attribution: string;
  licence: string;
  axis: string;
  /** Playable WGS84 bbox and local-metre origin. */
  bbox: { south: number; west: number; north: number; east: number };
  origin: { lat: number; lon: number };
  /** Playable area the player is kept inside. */
  bounds: LocalRect;
  /** Extent of the baked geometry (bounds plus a visual margin). */
  extent: LocalRect;
  kerbHeight: number;
  roads: NavGraph<RoadEdge>;
  pavements: NavGraph<PavementEdge>;
  places: NavPlace[];
  spawns: NavSpawn[];
  props: NavProp[];
  venues: NavVenue[];
  /** Blister paving at the crossings (GFX-MAP, step 83), and which have a dropped kerb. */
  tactile?: NavTactile[];
  /** Manholes, gullies and covers (GFX-MAP, step 98). */
  iron?: NavIron[];
  /** The gardens' flower beds, each its outline, x and z (GFX-MAP, step 162). */
  beds?: [number, number][][];
  /** Building sites (GFX-MAP, step 164). */
  sites?: NavSite[];
  /** Houses with builders in (step 377, `src/map/scaffolds.ts`), put in at load. */
  scaffolds?: NavScaffold[];
  /** Parts of houses that stand on a lower one, which block nobody and so are no collision walls (step 454). */
  raised?: { y0: number; y1: number; ring: number[] }[];
  /** Pillars under storeys that stand out (step 538): `y`, the underside they carry. */
  pillars?: { x: number; z: number; y: number }[];
  /** Playgrounds, courts and table-tennis tables (GFX-MAP, step 170). */
  play?: NavPlay[];
  /** Flags on houses (step 379). */
  flags?: NavFlag[];
  /** Every shopfront (GFX-MAP, step 101). */
  shops?: NavShop[];
  /** Built by hand at runtime (STAGE-DIALS): where, and the outline the bake dropped. */
  landmarks?: NavLandmark[];
}

/** Where a flag's pole leaves its wall (x, y, z), and which way that wall looks (x, z). */
export type NavFlag = [number, number, number, number, number];

/** Scaffolding on a wall from `a` to `b` (the street on its +z side), `h` its top (m). */
export interface NavScaffold {
  a: XZ;
  b: XZ;
  h: number;
}

/** Somewhere to play: its outline, x and z. What stands in it: `layPlay` (`src/map/play.ts`). */
export interface NavPlay {
  kind: 'playground' | 'court' | 'table';
  ring: [number, number][];
}

/** A shopfront: from x, z to x, z (left to right from inside it, so that the street is where a front's is), its kind, its name, its awning (`CANVASES`, from 1; 0 none); 1 at the end if it only goes on round a corner from another (step 274). */
export type NavShop = [number, number, number, number, ShopTypeId | null, string | null, number, 1?];

/** A piece of ironwork in the ground: x, z, the heading it lies along, its kind (`IRON.kinds`). */
export type NavIron = [number, number, number, number];

/** A sheet of blister paving: its middle, the heading of the kerb it lies along, how much of it it takes (m), red or buff. */
export interface NavTactile {
  x: number;
  z: number;
  h: number;
  w: number;
  red: boolean;
  /** The kerb comes down to the road here (step 94, `src/map/drops.ts`). */
  drop?: true;
}

/** A hoarded building site: its middle, the way its width `w` runs, and its depth `d` (m). */
export interface NavSite {
  x: number;
  z: number;
  u: [number, number];
  w: number;
  d: number;
}

export interface NavLandmark {
  id: string;
  /** Centre (a way's centroid, a node's position). */
  x: number;
  z: number;
  /** Outline as a flat [x, z, ...] loop, for a way. */
  ring?: number[];
}

/** An invented business on a baked shopfront. */
export interface NavVenue {
  id: number;
  kind: VenueKind;
  name: string;
  /** On the pavement at the door. */
  x: number;
  z: number;
  /** Compass bearing the front faces (out of the building). */
  h: number;
  street: string;
  /** Arcades: id of the door at the other end. */
  link?: number;
  /** Added by the bake to fill a gap (FB-1211-10, `VENUES.cover`): a shop to use, not a Patrol tea post. */
  filler?: true;
}

export interface CollisionWall {
  y0: number;
  y1: number;
  /** A hand-built landmark's footprint (nav.landmarks): the town builds no fronts on it. */
  hand?: string;
  /** Closed loop as a flat [x, z, x, z, ...] list (no repeated closing point). */
  ring: number[];
}

export interface CollisionData {
  version: number;
  attribution: string;
  licence: string;
  bounds: LocalRect;
  /** Height of the invisible world-bound walls (m). */
  boundsWallHeight: number;
  kerbHeight: number;
  /** Building wall loops (outer rings and courtyards). */
  walls: CollisionWall[];
}
