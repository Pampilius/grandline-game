import type { Ally } from "../people/followers";
import type { TalentId } from "../../data/talents";
// Fight, encounter and capture state (design 05 §4, 11 §4, 14 §1–2). JSON-serializable.
import type { CreatureId } from "../../data/creatures";
import type { AmmoId, GearId, Proficiency } from "../../data/gear";
import type { MoveId, Range, StyleId } from "../../data/moves";
import type { MapId } from "../../data/terrain";
import type { Aptitude } from "../../data/skills";

export interface GearItem {
  uid: number;
  id: GearId;
  /** 0.6 (poor) … 1.2 (fine). */
  quality: number;
  /** Edge for blades, 0–100: dulls with use. */
  edge: number;
  /** A named item ("Kolt's hunting knife"). */
  name?: string;
  /** Villager it belongs to (lost or stolen items). */
  owner?: number;
  /** Books: hours read so far. */
  read?: number;
  /** Stolen: it still has its owner's mark (design 14 §3). */
  stolen?: boolean;
}

export interface StyleState {
  level: number;
  xp: number;
  aptitude: Aptitude;
  /** Extra levels past your natural ceiling (a master's special teaching). */
  bonusCap?: number;
}

export interface Foe {
  name: string;
  creature: CreatureId;
  hp: number;
  maxHp: number;
  stamina: number;
  momentum: number;
  bleed: number;
  stagger: number;
  down: boolean;
  slowed: boolean;
  weapon: GearId | null;
  out: null | "dead" | "ko" | "fled" | "surrendered";
  /** Chokehold progress. */
  choke: number;
  /** Moves they use that you can learn by watching (insight). */
  moves?: MoveId[];
  /** Stats of a particular person (spars, bullies), overriding the creature's. */
  att?: number;
  def?: number;
  power?: number;
}

export interface FightState {
  groupId: number | null;
  foes: Foe[];
  range: Range;
  turn: number;
  stamina: number;
  maxStamina: number;
  momentum: number;
  stance: MoveId | null;
  defending: boolean;
  /** You dodged or parried last enemy turn (counters). */
  defended: boolean;
  /** Index of the foe you're grappling. */
  grappling: number | null;
  down: boolean;
  staggered: boolean;
  /** You started it with a surprise / they ambushed you. */
  opener: "you" | "them" | null;
  log: string[];
  /** Style XP earned so far. */
  xp: Partial<Record<StyleId, number>>;
  /** won = you beat them; escaped = they all got away; fled = you got away. */
  result: null | "won" | "escaped" | "fled" | "lost" | "surrendered";
  /** It's a hunt: prey runs instead of fighting. */
  hunt: boolean;
  /** A spar or schoolyard fight: first to yield loses, nobody dies. */
  spar?: { npc: number | null; why: "rival" | "bully" | "friendly" };
  /** A fight in the village (guarding, a raid): not on the island map. */
  village?: "guard" | "raid" | "ship";
  /** Arrows, stones, knives and shot used (some can be picked up afterwards). */
  ammoUsed?: Partial<Record<AmmoId, number>>;
  /** Active talents already used this fight; Fearless turns left. */
  usedTalents?: TalentId[];
  fearless?: { turns: number; bonus: number };
  /** Your followers fighting beside you. */
  allies?: Ally[];
  /** Moves you saw them use (insight checks afterwards). */
  seen?: MoveId[];
}

export interface EncounterState {
  groupId: number;
  /** How it started. */
  how: "spotted" | "ambush" | "met";
  /** They're demanding something (robbers). */
  demand: number | null;
  text: string;
}

export interface CaptiveState {
  by: CreatureId;
  siteId: number | null;
  since: number; // day
  ransom: number;
  escapes: number;
  worked: number;
}

export interface MapPos {
  x: number;
  y: number;
  /** Tiles still to walk (indexes y*w+x). */
  path: number[];
  /** Minutes walked toward the next tile. */
  progress: number;
  /** Explore/search mode: slower, reveals more. */
  careful: boolean;
  /** Out on the water in this vessel of yours (Milestone 8). */
  afloat?: number;
}

export interface CombatPlayerState {
  styles: Record<StyleId, StyleState>;
  moves: Partial<Record<MoveId, { mastery: number; uses: number }>>;
  /** Moves you bring into fights, per style (design 05 §3). */
  loadouts: Partial<Record<StyleId, MoveId[]>>;
  /** Weapon-type proficiency 0–100 (Swordsman and Sniper). */
  prof: Partial<Record<Proficiency, number>>;
  ammo: Partial<Record<AmmoId, number>>;
  gear: GearItem[];
  nextGearId: number;
  equipped: { weapon: number | null; armour: number | null };
  counters: Record<string, number>;
  maps: MapId[];
  /** Kinds of creatures you've fought (better odds estimates). */
  fought: CreatureId[];
}
