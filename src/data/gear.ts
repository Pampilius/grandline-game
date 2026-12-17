// Weapons, armour and outdoor kit (design 09). Each item you own is an instance with its own
// quality and condition; these are the types.
import type { LocationId } from "./locations";
import type { StyleId } from "./moves";

export type GearSlot = "weapon" | "armour" | "kit" | "valuable";

/** Rarity for items (design 01 §3). Quality is separate. */
export const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythical"] as const;
export type Rarity = (typeof RARITIES)[number];
export type Proficiency = "fists" | "club" | "knife" | "axe" | "sabre";

export interface GearDef {
  name: string;
  slot: GearSlot;
  style?: StyleId;
  prof?: Proficiency;
  /** Damage multiplier (fists = 1). */
  damage?: number;
  /** Accuracy bonus in percentage points. */
  acc?: number;
  /** Parry bonus. */
  parry?: number;
  /** Below this Strength you swing slower and weaker. */
  str?: number;
  /** Flat damage reduction. */
  armour?: number;
  /** Agility penalty (heavy armour). */
  agiPenalty?: number;
  weight: number;
  price: number;
  /** Where it's sold. */
  sold: LocationId[];
  description: string;
  rarity?: Rarity;
}

export const GEAR = {
  handWraps: { name: "Hand wraps", slot: "weapon", style: "brawler", prof: "fists", damage: 1.1, acc: 0, weight: 0.1, price: 4, sold: ["generalStore", "dojo"], description: "Cloth strips. Save your knuckles." },
  ironKnuckles: { name: "Iron knuckles", slot: "weapon", style: "brawler", prof: "fists", damage: 1.45, acc: 0, str: 8, weight: 0.4, price: 45, sold: ["smithy", "blackMarket"], description: "Hurts. A lot." },
  club: { name: "Club", slot: "weapon", style: "brawler", prof: "club", damage: 1.7, acc: -6, parry: 3, str: 10, weight: 1.5, price: 8, sold: ["carpenter", "woodcutters"], description: "A heavy stick with ambitions." },
  belayingPin: { name: "Belaying pin", slot: "weapon", style: "brawler", prof: "club", damage: 1.5, acc: -2, parry: 3, str: 8, weight: 1, price: 12, sold: ["generalStore", "ropewalk"], description: "Every sailor's favourite argument." },
  knife: { name: "Knife", slot: "weapon", style: "swordsman", prof: "knife", damage: 1.3, acc: 6, parry: 2, weight: 0.3, price: 18, sold: ["smithy", "generalStore", "butcher"], description: "Small, quick, everywhere." },
  cleaver: { name: "Cleaver", slot: "weapon", style: "swordsman", prof: "knife", damage: 1.65, acc: 0, parry: 2, str: 10, weight: 0.8, price: 22, sold: ["butcher"], description: "Made for meat." },
  hatchet: { name: "Hatchet", slot: "weapon", style: "swordsman", prof: "axe", damage: 1.9, acc: -6, parry: 3, str: 12, weight: 1.2, price: 30, sold: ["smithy", "woodcutters"], description: "A tool first. A weapon when it has to be." },
  cutlass: { name: "Cutlass", slot: "weapon", style: "swordsman", prof: "sabre", damage: 2.3, acc: 2, parry: 8, str: 15, weight: 1.6, price: 150, sold: ["smithy"], description: "A real sword. People will notice you carrying it." },
  woodenSword: { name: "Wooden sword", slot: "weapon", style: "swordsman", prof: "sabre", damage: 0.9, acc: 2, parry: 6, weight: 1, price: 10, sold: ["carpenter", "dojo"], description: "For practice. Bruises, doesn't cut." },
  paddedVest: { name: "Padded vest", slot: "armour", armour: 1.5, weight: 2, price: 45, sold: ["tailor", "generalStore"], description: "Quilted cloth. Takes the edge off." },
  leatherJerkin: { name: "Leather jerkin", slot: "armour", armour: 3, agiPenalty: 2, weight: 4, price: 110, sold: ["tannery", "tailor"], description: "Stiff leather. Turns knives and teeth." },
  bedroll: { name: "Bedroll", slot: "kit", weight: 2, price: 20, sold: ["generalStore", "tailor"], description: "Better sleep in the wilds." },
  tinderbox: { name: "Tinderbox", slot: "kit", weight: 0.3, price: 6, sold: ["generalStore"], description: "Make a fire: warmth, cooking, and animals keep away. People can see it, though." },
  snares: { name: "Snares", slot: "kit", weight: 0.5, price: 12, sold: ["generalStore", "woodcutters"], description: "Wire loops. Better hunting for small game." },
  // Valuables: things worth more than they weigh. They circulate: lost, stolen, found, auctioned.
  silverCompass: { name: "Silver compass", slot: "valuable", weight: 0.2, price: 160, sold: [], rarity: "Rare", description: "Engraved, heavy, still points true." },
  signetRing: { name: "Signet ring", slot: "valuable", weight: 0.05, price: 220, sold: [], rarity: "Rare", description: "Gold, with a family crest." },
  brassSpyglass: { name: "Brass spyglass", slot: "valuable", weight: 0.6, price: 180, sold: [], rarity: "Rare", description: "See ships long before they see you." },
  pearlLocket: { name: "Pearl locket", slot: "valuable", weight: 0.05, price: 140, sold: [], rarity: "Uncommon", description: "A portrait inside, faded by salt." },
  marineMedal: { name: "Marine medal", slot: "valuable", weight: 0.1, price: 120, sold: [], rarity: "Rare", description: "For valour. Someone was proud of this." },
  bottledMap: { name: "Map in a bottle", slot: "valuable", weight: 0.4, price: 60, sold: [], rarity: "Uncommon", description: "Sealed with wax. Something is drawn inside." },
  carvedIdol: { name: "Carved idol", slot: "valuable", weight: 1, price: 300, sold: [], rarity: "Epic", description: "Black wood, from no island anyone here knows." },
  fineCutlass: { name: "Officer's cutlass", slot: "weapon", style: "swordsman", prof: "sabre", damage: 2.6, acc: 4, parry: 10, str: 16, weight: 1.5, price: 420, sold: [], rarity: "Rare", description: "Balanced like a feather. Someone important lost this." },
  huntersKnife: { name: "Hunter's knife", slot: "weapon", style: "swordsman", prof: "knife", damage: 1.55, acc: 8, parry: 3, weight: 0.3, price: 90, sold: [], rarity: "Uncommon", description: "Razor-sharp and worn smooth by one hand for years." },
} satisfies Record<string, GearDef>;

export type GearId = keyof typeof GEAR;
export const GEAR_IDS = Object.keys(GEAR) as GearId[];

/** Weapons that cut count as Swordsman weapons (design 05: anything with an edge). */
export function isEdged(id: GearId): boolean {
  return (GEAR[id] as GearDef).style === "swordsman" && id !== "woodenSword";
}
