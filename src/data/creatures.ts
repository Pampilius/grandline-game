import type { MoveId } from "./moves";
// Creatures and enemies of the Coastal Forest (design 13 §2). No monsters in the Blues:
// animals, people, and at most one legendary beast. A 14-year-old is tier 1.
import type { GoodId } from "./goods";
import type { GearId } from "./gear";
import type { SiteKind, TerrainId } from "./terrain";

export type Behaviour = "flee" | "defend" | "territorial" | "predator" | "robber" | "killer";

export interface Attack {
  name: string;
  power: number;
  acc: number;
  dmg: "blunt" | "cut";
  bleed?: number;
  knockdown?: number;
  venom?: number; // chance to poison on a hit
  grab?: boolean;
  /** Only usable from this range. */
  range?: "mid";
}

export interface CreatureDef {
  /** Moves people of this kind use in fights (you can learn them by watching: insight). */
  moves?: MoveId[];
  name: string;
  plural: string;
  tier: number;
  human: boolean;
  behaviour: Behaviour;
  group: [number, number];
  hp: number;
  att: number;
  def: number;
  armour: number;
  /** Strength-like damage multiplier. */
  str: number;
  speed: number; // km/h on open ground
  sight: number; // tiles
  active: "day" | "night" | "dusk" | "any";
  terrain: Partial<Record<TerrainId, number>>;
  /** Max groups on the island at once. */
  cap: number;
  /** Lives at (spawns from) this site, if it has one. */
  home?: SiteKind;
  attacks: Attack[];
  drops: Partial<Record<GoodId, [number, number]>>;
  /** Weapons humans may carry. */
  weapons?: GearId[];
  /** Never flees or gives up. */
  fearless?: boolean;
  /** Keeps attacking someone who's down (animals). */
  mauls?: boolean;
  season?: Partial<Record<"Spring" | "Summer" | "Autumn" | "Winter", number>>;
  description: string;
}

export const CREATURES = {
  rabbit: {
    name: "Rabbit", plural: "rabbits", tier: 1, human: false, behaviour: "flee", group: [1, 2], hp: 6, att: 5, def: 35, armour: 0, str: 0.3,
    speed: 14, sight: 2, active: "any", terrain: { farmland: 2, edge: 2, beach: 0.3 }, cap: 6,
    attacks: [{ name: "kicks", power: 1, acc: 0, dmg: "blunt" }], drops: { meat: [0.5, 1] }, description: "Quick, skittish, good eating.",
  },
  crab: {
    name: "Crab", plural: "crabs", tier: 1, human: false, behaviour: "defend", group: [1, 3], hp: 8, att: 20, def: 10, armour: 3, str: 0.5,
    speed: 3, sight: 1, active: "any", terrain: { beach: 3, shoals: 2 }, cap: 4,
    attacks: [{ name: "pinches", power: 3, acc: 5, dmg: "cut", bleed: 0.3 }], drops: { meat: [0.3, 0.6] }, description: "All claws and bad temper.",
  },
  grassSnake: {
    name: "Grass snake", plural: "grass snakes", tier: 2, human: false, behaviour: "defend", group: [1, 1], hp: 7, att: 30, def: 30, armour: 0, str: 0.4,
    speed: 3, sight: 1, active: "day", terrain: { edge: 2, farmland: 1 }, cap: 2,
    attacks: [{ name: "bites", power: 2, acc: 10, dmg: "cut", venom: 0.1 }], drops: { hides: [0, 1] }, description: "Mostly harmless. Mostly.",
  },
  viper: {
    name: "Viper", plural: "vipers", tier: 3, human: false, behaviour: "defend", group: [1, 1], hp: 9, att: 45, def: 35, armour: 0, str: 0.5,
    speed: 3, sight: 1, active: "any", terrain: { deep: 2, cliffs: 1 }, cap: 2,
    attacks: [{ name: "strikes", power: 3, acc: 15, dmg: "cut", venom: 0.7 }], drops: { hides: [0, 1] }, description: "One bite can kill a kid without an antidote.",
  },
  fox: {
    name: "Fox", plural: "foxes", tier: 2, human: false, behaviour: "flee", group: [1, 1], hp: 14, att: 25, def: 30, armour: 0, str: 0.6,
    speed: 13, sight: 3, active: "night", terrain: { farmland: 3, edge: 1 }, cap: 2,
    attacks: [{ name: "bites", power: 4, acc: 5, dmg: "cut", bleed: 0.5 }], drops: { hides: [1, 1] }, description: "Raids henhouses, runs from people.",
  },
  wildDog: {
    name: "Wild dog", plural: "wild dogs", tier: 2, human: false, behaviour: "predator", group: [3, 5], hp: 22, att: 38, def: 24, armour: 0, str: 0.8,
    speed: 11, sight: 4, active: "night", terrain: { farmland: 1, edge: 2, beach: 0.5 }, cap: 1, mauls: true,
    attacks: [{ name: "bites", power: 6, acc: 5, dmg: "cut", bleed: 0.8 }, { name: "goes for your legs", power: 5, acc: 0, dmg: "cut", bleed: 0.5, knockdown: 0.15 }],
    drops: { hides: [1, 1] }, season: { Winter: 1.5 }, description: "A hungry pack. They go for the legs.",
  },
  deer: {
    name: "Deer", plural: "deer", tier: 2, human: false, behaviour: "flee", group: [1, 4], hp: 32, att: 20, def: 25, armour: 0, str: 1,
    speed: 15, sight: 4, active: "dusk", terrain: { edge: 2, deep: 2 }, cap: 3,
    attacks: [{ name: "kicks", power: 5, acc: 0, dmg: "blunt" }], drops: { meat: [6, 12], hides: [1, 2] }, description: "Wary and fast. A family's meat for a week.",
  },
  boar: {
    name: "Boar", plural: "boars", tier: 3, human: false, behaviour: "territorial", group: [1, 2], hp: 55, att: 38, def: 20, armour: 2, str: 1.3,
    speed: 9, sight: 3, active: "dusk", terrain: { deep: 2, edge: 1, farmland: 0.5 }, cap: 2, mauls: true,
    attacks: [{ name: "gores you", power: 8, acc: 0, dmg: "cut", bleed: 1.2 }, { name: "charges", power: 7, acc: -5, dmg: "blunt", knockdown: 0.4, range: "mid" }],
    drops: { meat: [10, 18], hides: [1, 2] }, description: "Charges, and keeps charging.",
  },
  wolf: {
    name: "Wolf", plural: "wolves", tier: 3, human: false, behaviour: "predator", group: [2, 5], hp: 40, att: 46, def: 30, armour: 0, str: 1.1,
    speed: 11, sight: 5, active: "night", terrain: { deep: 3, edge: 1 }, cap: 1, home: "wolfDen", mauls: true,
    attacks: [{ name: "bites", power: 7, acc: 5, dmg: "cut", bleed: 1 }, { name: "drags you down", power: 5, acc: -5, dmg: "cut", bleed: 0.8, knockdown: 0.3 }],
    drops: { hides: [1, 1], meat: [3, 6] }, season: { Winter: 2, Autumn: 1.2 }, description: "They circle, test, and surround.",
  },
  bear: {
    name: "Brown bear", plural: "brown bears", tier: 4, human: false, behaviour: "territorial", group: [1, 1], hp: 140, att: 45, def: 20, armour: 3, str: 2,
    speed: 9, sight: 3, active: "any", terrain: { deep: 3, cliffs: 0.5 }, cap: 1, home: "bearCave", mauls: true,
    attacks: [{ name: "swipes", power: 10, acc: 0, dmg: "cut", bleed: 1.5, knockdown: 0.3 }, { name: "bites", power: 12, acc: -5, dmg: "cut", bleed: 1.5 }],
    drops: { meat: [30, 50], hides: [2, 3] }, season: { Autumn: 1.6, Winter: 0.3 }, description: "Running won't work.",
  },
  bandit: { moves: ["bodyBlow", "lowSweep"],
    name: "Forest bandit", plural: "forest bandits", tier: 3, human: true, behaviour: "robber", group: [2, 4], hp: 65, att: 48, def: 36, armour: 2, str: 1.1,
    speed: 7, sight: 5, active: "any", terrain: { deep: 2, edge: 2, road: 0.5 }, cap: 2, home: "banditCamp",
    attacks: [{ name: "swings at you", power: 5, acc: 0, dmg: "blunt", knockdown: 0.1 }], weapons: ["club", "knife", "hatchet", "belayingPin"],
    drops: {}, description: "They'd rather rob you than kill you. Usually.",
  },
  smuggler: { moves: ["lowSweep", "retreatingShot"],
    name: "Smuggler", plural: "smugglers", tier: 3, human: true, behaviour: "killer", group: [2, 3], hp: 62, att: 50, def: 36, armour: 2, str: 1.1,
    speed: 7, sight: 4, active: "night", terrain: { beach: 3 }, cap: 1, home: "smugglerCove",
    attacks: [{ name: "slashes", power: 5, acc: 5, dmg: "cut", bleed: 1 }], weapons: ["knife", "cutlass", "belayingPin"],
    drops: { rum: [0, 2], spices: [0, 1] }, description: "Witnesses end up in the sea.",
  },
  thief: { moves: ["lowSweep"],
    name: "Thief", plural: "thieves", tier: 2, human: true, behaviour: "robber", group: [1, 2], hp: 45, att: 34, def: 30, armour: 1, str: 1,
    speed: 7, sight: 3, active: "night", terrain: {}, cap: 0,
    attacks: [{ name: "swings at you", power: 4, acc: 0, dmg: "blunt" }], weapons: ["knife", "club"],
    drops: {}, description: "Sneak thieves. They run if it goes badly.",
  },
  bully: {
    name: "Bully", plural: "bullies", tier: 1, human: true, behaviour: "robber", group: [1, 1], hp: 30, att: 26, def: 22, armour: 0, str: 0.9,
    speed: 6, sight: 3, active: "day", terrain: {}, cap: 0,
    attacks: [{ name: "punches", power: 3.5, acc: 0, dmg: "blunt" }],
    drops: {}, description: "Bigger than you, and knows it.",
  },
  villager: {
    name: "Villager", plural: "villagers", tier: 2, human: true, behaviour: "robber", group: [1, 1], hp: 50, att: 30, def: 25, armour: 0, str: 1,
    speed: 6, sight: 3, active: "day", terrain: {}, cap: 0,
    attacks: [{ name: "strikes", power: 4, acc: 0, dmg: "blunt" }],
    drops: {}, description: "Someone from the village.",
  },
  legendaryBoar: {
    name: "Old One-Tusk", plural: "Old One-Tusk", tier: 5, human: false, behaviour: "territorial", group: [1, 1], hp: 420, att: 60, def: 30, armour: 6, str: 3,
    speed: 10, sight: 4, active: "any", terrain: { deep: 3 }, cap: 1, home: "beastLair", fearless: true, mauls: true,
    attacks: [{ name: "gores you with its one tusk", power: 16, acc: 0, dmg: "cut", bleed: 2.5 }, { name: "tramples you", power: 14, acc: -5, dmg: "blunt", knockdown: 0.6, range: "mid" }],
    drops: { meat: [80, 120], hides: [4, 6] }, description: "A boar the size of a cart. Hunters' graves are full of people who tried.",
  },
} satisfies Record<string, CreatureDef>;

export type CreatureId = keyof typeof CREATURES;
export const CREATURE_IDS = Object.keys(CREATURES) as CreatureId[];
