import type { AreaTypeId } from "./areaTypes";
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
  /** Only on islands of these area types (default: wherever its terrain exists). */
  areas?: AreaTypeId[];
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
  rabbit: { areas: ["coastalForest", "mountainHighland"],
    name: "Rabbit", plural: "rabbits", tier: 1, human: false, behaviour: "flee", group: [1, 2], hp: 6, att: 5, def: 35, armour: 0, str: 0.3,
    speed: 14, sight: 2, active: "any", terrain: { farmland: 2, edge: 2, beach: 0.3, terraces: 1.5, pines: 1 }, cap: 6,
    attacks: [{ name: "kicks", power: 1, acc: 0, dmg: "blunt" }], drops: { meat: [0.5, 1] }, description: "Quick, skittish, good eating.",
  },
  crab: {
    name: "Crab", plural: "crabs", tier: 1, human: false, behaviour: "defend", group: [1, 3], hp: 8, att: 20, def: 10, armour: 3, str: 0.5,
    speed: 3, sight: 1, active: "any", terrain: { beach: 3, shoals: 2 }, cap: 4,
    attacks: [{ name: "pinches", power: 3, acc: 5, dmg: "cut", bleed: 0.3 }], drops: { meat: [0.3, 0.6] }, description: "All claws and bad temper.",
  },
  grassSnake: { areas: ["coastalForest"],
    name: "Grass snake", plural: "grass snakes", tier: 2, human: false, behaviour: "defend", group: [1, 1], hp: 7, att: 30, def: 30, armour: 0, str: 0.4,
    speed: 3, sight: 1, active: "day", terrain: { edge: 2, farmland: 1 }, cap: 2,
    attacks: [{ name: "bites", power: 2, acc: 10, dmg: "cut", venom: 0.1 }], drops: { hides: [0, 1] }, description: "Mostly harmless. Mostly.",
  },
  viper: { areas: ["coastalForest"],
    name: "Viper", plural: "vipers", tier: 3, human: false, behaviour: "defend", group: [1, 1], hp: 9, att: 45, def: 35, armour: 0, str: 0.5,
    speed: 3, sight: 1, active: "any", terrain: { deep: 2, cliffs: 1 }, cap: 2,
    attacks: [{ name: "strikes", power: 3, acc: 15, dmg: "cut", venom: 0.7 }], drops: { hides: [0, 1] }, description: "One bite can kill a kid without an antidote.",
  },
  fox: { areas: ["coastalForest"],
    name: "Fox", plural: "foxes", tier: 2, human: false, behaviour: "flee", group: [1, 1], hp: 14, att: 25, def: 30, armour: 0, str: 0.6,
    speed: 13, sight: 3, active: "night", terrain: { farmland: 3, edge: 1 }, cap: 2,
    attacks: [{ name: "bites", power: 4, acc: 5, dmg: "cut", bleed: 0.5 }], drops: { hides: [1, 1] }, description: "Raids henhouses, runs from people.",
  },
  wildDog: { areas: ["coastalForest"],
    name: "Wild dog", plural: "wild dogs", tier: 2, human: false, behaviour: "predator", group: [3, 5], hp: 22, att: 38, def: 24, armour: 0, str: 0.8,
    speed: 11, sight: 4, active: "night", terrain: { farmland: 1, edge: 2, beach: 0.5 }, cap: 1, mauls: true,
    attacks: [{ name: "bites", power: 6, acc: 5, dmg: "cut", bleed: 0.8 }, { name: "goes for your legs", power: 5, acc: 0, dmg: "cut", bleed: 0.5, knockdown: 0.15 }],
    drops: { hides: [1, 1] }, season: { Winter: 1.5 }, description: "A hungry pack. They go for the legs.",
  },
  deer: { areas: ["coastalForest"],
    name: "Deer", plural: "deer", tier: 2, human: false, behaviour: "flee", group: [1, 4], hp: 32, att: 20, def: 25, armour: 0, str: 1,
    speed: 15, sight: 4, active: "dusk", terrain: { edge: 2, deep: 2 }, cap: 3,
    attacks: [{ name: "kicks", power: 5, acc: 0, dmg: "blunt" }], drops: { meat: [6, 12], hides: [1, 2] }, description: "Wary and fast. A family's meat for a week.",
  },
  boar: { areas: ["coastalForest"],
    name: "Boar", plural: "boars", tier: 3, human: false, behaviour: "territorial", group: [1, 2], hp: 55, att: 38, def: 20, armour: 2, str: 1.3,
    speed: 9, sight: 3, active: "dusk", terrain: { deep: 2, edge: 1, farmland: 0.5 }, cap: 2, mauls: true,
    attacks: [{ name: "gores you", power: 8, acc: 0, dmg: "cut", bleed: 1.2 }, { name: "charges", power: 7, acc: -5, dmg: "blunt", knockdown: 0.4, range: "mid" }],
    drops: { meat: [10, 18], hides: [1, 2] }, description: "Charges, and keeps charging.",
  },
  wolf: { areas: ["coastalForest", "mountainHighland"],
    name: "Wolf", plural: "wolves", tier: 3, human: false, behaviour: "predator", group: [2, 5], hp: 40, att: 46, def: 30, armour: 0, str: 1.1,
    speed: 11, sight: 5, active: "night", terrain: { deep: 3, edge: 1, pines: 3, peaks: 1 }, cap: 1, home: "wolfDen", mauls: true,
    attacks: [{ name: "bites", power: 7, acc: 5, dmg: "cut", bleed: 1 }, { name: "drags you down", power: 5, acc: -5, dmg: "cut", bleed: 0.8, knockdown: 0.3 }],
    drops: { hides: [1, 1], meat: [3, 6] }, season: { Winter: 2, Autumn: 1.2 }, description: "They circle, test, and surround.",
  },
  bear: { areas: ["coastalForest"],
    name: "Brown bear", plural: "brown bears", tier: 4, human: false, behaviour: "territorial", group: [1, 1], hp: 140, att: 45, def: 20, armour: 3, str: 2,
    speed: 9, sight: 3, active: "any", terrain: { deep: 3, cliffs: 0.5 }, cap: 1, home: "bearCave", mauls: true,
    attacks: [{ name: "swipes", power: 10, acc: 0, dmg: "cut", bleed: 1.5, knockdown: 0.3 }, { name: "bites", power: 12, acc: -5, dmg: "cut", bleed: 1.5 }],
    drops: { meat: [30, 50], hides: [2, 3] }, season: { Autumn: 1.6, Winter: 0.3 }, description: "Running won't work.",
  },
  bandit: { areas: ["coastalForest"], moves: ["bodyBlow", "lowSweep"],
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
  sailor: { moves: ["bodyBlow"],
    name: "Sailor", plural: "sailors", tier: 2, human: true, behaviour: "robber", group: [1, 3], hp: 55, att: 36, def: 30, armour: 1, str: 1.05,
    speed: 6, sight: 4, active: "any", terrain: {}, cap: 0,
    attacks: [{ name: "swings at you", power: 4, acc: 0, dmg: "blunt", knockdown: 0.1 }], weapons: ["belayingPin", "knife", "club"],
    drops: {}, description: "Merchant seamen. Tough hands, not killers.",
  },
  pirate: { moves: ["bodyBlow", "lowSweep"],
    name: "Pirate", plural: "pirates", tier: 4, human: true, behaviour: "robber", group: [2, 5], hp: 80, att: 56, def: 40, armour: 2, str: 1.2,
    speed: 7, sight: 4, active: "any", terrain: {}, cap: 0,
    attacks: [{ name: "slashes", power: 6, acc: 4, dmg: "cut", bleed: 1 }, { name: "kicks you down", power: 4, acc: 0, dmg: "blunt", knockdown: 0.3 }], weapons: ["cutlass", "knife", "belayingPin", "flintlock"],
    drops: { rum: [0, 1] }, description: "East Blue pirates. Weaker than the Grand Line's, far stronger than a village kid.",
  },
  marine: { moves: ["bodyBlow"],
    name: "Marine", plural: "marines", tier: 4, human: true, behaviour: "robber", group: [2, 4], hp: 85, att: 54, def: 46, armour: 4, str: 1.15,
    speed: 7, sight: 5, active: "any", terrain: {}, cap: 0,
    attacks: [{ name: "drives a rifle butt at you", power: 6, acc: 5, dmg: "blunt", knockdown: 0.2 }, { name: "cuts at you", power: 6, acc: 2, dmg: "cut", bleed: 1 }], weapons: ["cutlass", "flintlock"],
    drops: {}, description: "Drilled, armed and in no mood for pirates.",
  },
  villager: {
    name: "Villager", plural: "villagers", tier: 2, human: true, behaviour: "robber", group: [1, 1], hp: 50, att: 30, def: 25, armour: 0, str: 1,
    speed: 6, sight: 3, active: "day", terrain: {}, cap: 0,
    attacks: [{ name: "strikes", power: 4, acc: 0, dmg: "blunt" }],
    drops: {}, description: "Someone from the village.",
  },
  legendaryBoar: { areas: ["coastalForest"],
    name: "Old One-Tusk", plural: "Old One-Tusk", tier: 5, human: false, behaviour: "territorial", group: [1, 1], hp: 420, att: 60, def: 30, armour: 6, str: 3,
    speed: 10, sight: 4, active: "any", terrain: { deep: 3 }, cap: 1, home: "beastLair", fearless: true, mauls: true,
    attacks: [{ name: "gores you with its one tusk", power: 16, acc: 0, dmg: "cut", bleed: 2.5 }, { name: "tramples you", power: 14, acc: -5, dmg: "blunt", knockdown: 0.6, range: "mid" }],
    drops: { meat: [80, 120], hides: [4, 6] }, description: "A boar the size of a cart. Hunters' graves are full of people who tried.",
  },
  // ---------- Mountain Highland (design 13 §3) ----------
  marmot: {
    areas: ["mountainHighland"], name: "Marmot", plural: "marmots", tier: 1, human: false, behaviour: "flee", group: [1, 3], hp: 7, att: 5, def: 32, armour: 0, str: 0.3,
    speed: 12, sight: 3, active: "day", terrain: { terraces: 2, foothills: 2, peaks: 1 }, cap: 5,
    attacks: [{ name: "bites", power: 1.5, acc: 0, dmg: "cut" }], drops: { meat: [0.5, 1.2], hides: [0, 1] }, description: "Whistles a warning and dives into its burrow.",
  },
  mountainGoat: {
    areas: ["mountainHighland"], name: "Mountain goat", plural: "mountain goats", tier: 2, human: false, behaviour: "defend", group: [1, 4], hp: 28, att: 30, def: 28, armour: 1, str: 1,
    speed: 12, sight: 4, active: "day", terrain: { peaks: 3, foothills: 2, cliffs: 1 }, cap: 3,
    attacks: [{ name: "rams you", power: 6, acc: 0, dmg: "blunt", knockdown: 0.3 }, { name: "charges", power: 5, acc: -5, dmg: "blunt", knockdown: 0.25, range: "mid" }],
    drops: { meat: [4, 8], hides: [1, 1] }, description: "Sure-footed and stubborn. On a ledge, one butt can kill you.",
  },
  rockViper: {
    areas: ["mountainHighland"], name: "Rock viper", plural: "rock vipers", tier: 3, human: false, behaviour: "defend", group: [1, 1], hp: 9, att: 45, def: 35, armour: 0, str: 0.5,
    speed: 3, sight: 1, active: "day", terrain: { foothills: 2, peaks: 1, gorge: 1 }, cap: 2,
    attacks: [{ name: "strikes", power: 3, acc: 15, dmg: "cut", venom: 0.7 }], drops: { hides: [0, 1] }, description: "Grey as the scree it suns on.",
  },
  eagle: {
    areas: ["mountainHighland"], name: "Eagle", plural: "eagles", tier: 2, human: false, behaviour: "territorial", group: [1, 1], hp: 16, att: 42, def: 40, armour: 0, str: 0.8,
    speed: 30, sight: 7, active: "day", terrain: { peaks: 3, cliffs: 1 }, cap: 1, home: "eagleNest",
    attacks: [{ name: "rakes you with its talons", power: 5, acc: 5, dmg: "cut", bleed: 0.8 }], drops: {}, description: "It doesn't like you near its nest.",
  },
  yak: {
    areas: ["mountainHighland"], name: "Mountain ox", plural: "mountain oxen", tier: 3, human: false, behaviour: "defend", group: [2, 4], hp: 90, att: 32, def: 15, armour: 2, str: 1.6,
    speed: 8, sight: 3, active: "day", terrain: { terraces: 1, foothills: 2, peaks: 1 }, cap: 2,
    attacks: [{ name: "gores you", power: 8, acc: 0, dmg: "cut", bleed: 1 }, { name: "charges", power: 8, acc: -5, dmg: "blunt", knockdown: 0.5, range: "mid" }],
    drops: { meat: [20, 35], hides: [2, 3] }, description: "Shaggy and placid, until it isn't.",
  },
  lynx: {
    areas: ["mountainHighland"], name: "Lynx", plural: "lynxes", tier: 3, human: false, behaviour: "predator", group: [1, 1], hp: 34, att: 50, def: 38, armour: 0, str: 1,
    speed: 12, sight: 5, active: "dusk", terrain: { pines: 3, foothills: 1 }, cap: 1, mauls: true,
    attacks: [{ name: "leaps on you", power: 7, acc: 5, dmg: "cut", bleed: 1, knockdown: 0.3 }, { name: "claws", power: 5, acc: 10, dmg: "cut", bleed: 0.8 }],
    drops: { hides: [1, 1] }, season: { Winter: 1.5 }, description: "You never see it until it's already in the air.",
  },
  mountainBear: {
    areas: ["mountainHighland"], name: "Mountain bear", plural: "mountain bears", tier: 4, human: false, behaviour: "territorial", group: [1, 1], hp: 150, att: 46, def: 20, armour: 3, str: 2.1,
    speed: 9, sight: 3, active: "any", terrain: { pines: 2, peaks: 2, foothills: 1 }, cap: 1, home: "bearCave", mauls: true,
    attacks: [{ name: "swipes", power: 10, acc: 0, dmg: "cut", bleed: 1.5, knockdown: 0.3 }, { name: "bites", power: 12, acc: -5, dmg: "cut", bleed: 1.5 }],
    drops: { meat: [30, 50], hides: [2, 3] }, season: { Autumn: 1.6, Winter: 0.2 }, description: "Bigger than the bears of the coast, and hungrier.",
  },
  snowLeopard: {
    areas: ["mountainHighland"], name: "Snow leopard", plural: "snow leopards", tier: 4, human: false, behaviour: "predator", group: [1, 1], hp: 60, att: 58, def: 42, armour: 0, str: 1.4,
    speed: 14, sight: 6, active: "dusk", terrain: { peaks: 3 }, cap: 1, mauls: true,
    attacks: [{ name: "drops on you from the rocks", power: 9, acc: 10, dmg: "cut", bleed: 1.3, knockdown: 0.4 }, { name: "bites your neck", power: 10, acc: 0, dmg: "cut", bleed: 1.5 }],
    drops: { hides: [1, 1] }, season: { Winter: 1, Spring: 0.4, Summer: 0.2, Autumn: 0.4 }, description: "Rare. Silent. A ghost of the peaks. Comes down in winter.",
  },
  mountainBandit: {
    areas: ["mountainHighland"], moves: ["bodyBlow", "lowSweep", "stunStone"],
    name: "Mountain bandit", plural: "mountain bandits", tier: 3, human: true, behaviour: "robber", group: [2, 4], hp: 66, att: 48, def: 36, armour: 2, str: 1.1,
    speed: 7, sight: 6, active: "any", terrain: { pines: 2, foothills: 2, road: 1 }, cap: 2, home: "banditCamp",
    attacks: [{ name: "swings at you", power: 5, acc: 0, dmg: "blunt", knockdown: 0.1 }], weapons: ["club", "hatchet", "knife"],
    drops: {}, description: "They take tolls on the mountain road. Pay, or don't.",
  },
  whiteBear: {
    areas: ["mountainHighland"], name: "The White Bear", plural: "The White Bear", tier: 5, human: false, behaviour: "territorial", group: [1, 1], hp: 460, att: 60, def: 28, armour: 7, str: 3.2,
    speed: 10, sight: 4, active: "any", terrain: { peaks: 3, pines: 1 }, cap: 1, home: "beastLair", fearless: true, mauls: true,
    attacks: [{ name: "crushes you under a paw", power: 17, acc: 0, dmg: "blunt", knockdown: 0.6 }, { name: "tears at you", power: 15, acc: 0, dmg: "cut", bleed: 2.5 }],
    drops: { meat: [90, 130], hides: [4, 6] }, description: "A bear white as the snow, big as a house. The peaks belong to it.",
  },
  // ---------- Desert Steppe (design 13 §4) ----------
  jerboa: {
    areas: ["desertSteppe"], name: "Sand hare", plural: "sand hares", tier: 1, human: false, behaviour: "flee", group: [1, 2], hp: 6, att: 5, def: 36, armour: 0, str: 0.3,
    speed: 15, sight: 3, active: "dusk", terrain: { steppe: 3, oasis: 1, dunes: 0.5 }, cap: 6,
    attacks: [{ name: "kicks", power: 1, acc: 0, dmg: "blunt" }], drops: { meat: [0.4, 0.9] }, description: "Big ears, long legs, gone.",
  },
  desertFox: {
    areas: ["desertSteppe"], name: "Desert fox", plural: "desert foxes", tier: 2, human: false, behaviour: "flee", group: [1, 1], hp: 13, att: 25, def: 32, armour: 0, str: 0.6,
    speed: 13, sight: 4, active: "night", terrain: { oasis: 2, dunes: 1, steppe: 1 }, cap: 2,
    attacks: [{ name: "bites", power: 4, acc: 5, dmg: "cut", bleed: 0.5 }], drops: { hides: [1, 1] }, description: "Steals food from camps.",
  },
  scorpion: {
    areas: ["desertSteppe"], name: "Scorpion", plural: "scorpions", tier: 2, human: false, behaviour: "defend", group: [1, 2], hp: 6, att: 35, def: 30, armour: 2, str: 0.4,
    speed: 3, sight: 1, active: "night", terrain: { badlands: 3, dunes: 1 }, cap: 3,
    attacks: [{ name: "stings", power: 2, acc: 10, dmg: "cut", venom: 0.5 }], drops: {}, description: "Under every rock, and in your boots.",
  },
  sandViper: {
    areas: ["desertSteppe"], name: "Sand viper", plural: "sand vipers", tier: 3, human: false, behaviour: "defend", group: [1, 1], hp: 9, att: 48, def: 35, armour: 0, str: 0.5,
    speed: 3, sight: 1, active: "any", terrain: { dunes: 3, badlands: 1 }, cap: 2,
    attacks: [{ name: "strikes from the sand", power: 3, acc: 18, dmg: "cut", venom: 0.75 }], drops: { hides: [0, 1] }, description: "Buried, waiting. You won't see it.",
  },
  jackal: {
    areas: ["desertSteppe"], name: "Jackal", plural: "jackals", tier: 2, human: false, behaviour: "predator", group: [3, 5], hp: 20, att: 36, def: 26, armour: 0, str: 0.75,
    speed: 12, sight: 5, active: "night", terrain: { steppe: 3, oasis: 0.5 }, cap: 1, mauls: true,
    attacks: [{ name: "bites", power: 5, acc: 5, dmg: "cut", bleed: 0.7 }, { name: "nips at your legs", power: 4, acc: 5, dmg: "cut", bleed: 0.5, knockdown: 0.1 }],
    drops: { hides: [1, 1] }, description: "Yipping in the dark, closer every night.",
  },
  hyena: {
    areas: ["desertSteppe"], name: "Hyena", plural: "hyenas", tier: 3, human: false, behaviour: "predator", group: [2, 5], hp: 44, att: 46, def: 28, armour: 0, str: 1.2,
    speed: 11, sight: 5, active: "night", terrain: { badlands: 3, steppe: 1 }, cap: 1, home: "hyenaDen", mauls: true,
    attacks: [{ name: "bites", power: 8, acc: 5, dmg: "cut", bleed: 1 }, { name: "drags you down", power: 6, acc: -5, dmg: "cut", bleed: 0.8, knockdown: 0.35 }],
    drops: { hides: [1, 1] }, description: "Jaws that crack bone. They laugh while they do it.",
  },
  wildCamel: {
    areas: ["desertSteppe"], name: "Wild camel", plural: "wild camels", tier: 3, human: false, behaviour: "defend", group: [2, 5], hp: 85, att: 28, def: 15, armour: 1, str: 1.5,
    speed: 10, sight: 4, active: "day", terrain: { steppe: 2, oasis: 1, dunes: 1 }, cap: 2,
    attacks: [{ name: "kicks", power: 8, acc: 0, dmg: "blunt", knockdown: 0.35 }, { name: "bites", power: 6, acc: 0, dmg: "cut", bleed: 0.6 }],
    drops: { meat: [20, 35], hides: [2, 3] }, description: "Mean when cornered. Worth a fortune if tamed.",
  },
  monitorLizard: {
    areas: ["desertSteppe"], name: "Monitor lizard", plural: "monitor lizards", tier: 3, human: false, behaviour: "territorial", group: [1, 1], hp: 50, att: 40, def: 24, armour: 3, str: 1.1,
    speed: 8, sight: 3, active: "day", terrain: { badlands: 2, oasis: 1 }, cap: 1,
    attacks: [{ name: "bites", power: 6, acc: 5, dmg: "cut", bleed: 0.8, venom: 0.4 }, { name: "lashes with its tail", power: 5, acc: 0, dmg: "blunt", knockdown: 0.3 }],
    drops: { hides: [1, 2], meat: [5, 9] }, description: "Tough hide, foul bite. The wound festers.",
  },
  desertLion: {
    areas: ["desertSteppe"], name: "Desert lion", plural: "desert lions", tier: 4, human: false, behaviour: "predator", group: [1, 2], hp: 120, att: 54, def: 30, armour: 2, str: 2,
    speed: 13, sight: 5, active: "dusk", terrain: { steppe: 2 }, cap: 1, mauls: true, season: { Autumn: 1, Spring: 0.4, Summer: 0.4, Winter: 0.4 },
    attacks: [{ name: "mauls you", power: 11, acc: 5, dmg: "cut", bleed: 1.6, knockdown: 0.4 }, { name: "bites", power: 12, acc: 0, dmg: "cut", bleed: 1.5 }],
    drops: { meat: [25, 40], hides: [2, 2] }, description: "Rare, and the king of the steppe. Follows the herds in autumn.",
  },
  steppeRaider: {
    areas: ["desertSteppe"], moves: ["lowSweep", "retreatingShot", "flurryCut"],
    name: "Steppe raider", plural: "steppe raiders", tier: 3, human: true, behaviour: "robber", group: [2, 4], hp: 64, att: 50, def: 36, armour: 2, str: 1.1,
    speed: 14, sight: 7, active: "any", terrain: { steppe: 3, badlands: 1, road: 1 }, cap: 2, home: "banditCamp",
    attacks: [{ name: "slashes from the saddle", power: 5, acc: 5, dmg: "cut", bleed: 0.8 }], weapons: ["cutlass", "knife", "hatchet"],
    drops: {}, description: "Mounted on camels. You will not outrun them.",
  },
  sandLion: {
    areas: ["desertSteppe"], name: "The Sand Lion", plural: "The Sand Lion", tier: 5, human: false, behaviour: "territorial", group: [1, 1], hp: 400, att: 64, def: 34, armour: 5, str: 3,
    speed: 14, sight: 6, active: "dusk", terrain: { dunes: 3, steppe: 1 }, cap: 1, home: "beastLair", fearless: true, mauls: true,
    attacks: [{ name: "rakes you with claws like scythes", power: 16, acc: 5, dmg: "cut", bleed: 2.5 }, { name: "bowls you over", power: 13, acc: 0, dmg: "blunt", knockdown: 0.6, range: "mid" }],
    drops: { meat: [70, 100], hides: [4, 5] }, description: "A maned shape on the dune at dusk. Caravans go a day out of their way.",
  },
} satisfies Record<string, CreatureDef>;

export type CreatureId = keyof typeof CREATURES;
export const CREATURE_IDS = Object.keys(CREATURES) as CreatureId[];
