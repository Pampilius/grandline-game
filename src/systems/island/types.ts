// The island map (design 11): a tile grid generated from the seed, what you know of it,
// its sites, and the groups moving across it.
import type { CreatureId } from "../../data/creatures";
import type { GearId } from "../../data/gear";
import type { SiteKind } from "../../data/terrain";

export interface Site {
  id: number;
  kind: SiteKind;
  x: number;
  y: number;
  known: boolean;
  /** A wrong map can put it somewhere else: where you think it is. */
  believedX?: number;
  believedY?: number;
  /** Lost items hidden here (ids in board.lost). */
  loot?: number[];
}

export type GroupState = "wander" | "rest" | "hunt" | "flee" | "home";

export interface Group {
  id: number;
  creature: CreatureId;
  /** Health of each member. */
  hp: number[];
  /** Weapons carried by human members. */
  weapons: (GearId | null)[];
  x: number;
  y: number;
  tx: number;
  ty: number;
  state: GroupState;
  home: number | null;
  /** You can see it now. */
  seen: boolean;
  /** It has noticed you. */
  aware: boolean;
  /** Last day it was seen by anyone (for despawning). */
  born: number;
  /** Contract it belongs to (never despawns). */
  contract?: number;
  /** Lost items it carries (ids in board.lost). */
  loot?: number[];
}

export interface Island {
  w: number;
  h: number;
  /** Terrain codes, row by row (see data/terrain.ts). */
  tiles: string;
  /** "1" where you know the terrain. */
  known: string;
  vx: number;
  vy: number;
  sites: Site[];
  groups: Group[];
  nextId: number;
  /** Day of the last storm (salvage on the shoals). */
  lastStorm: number;
}
