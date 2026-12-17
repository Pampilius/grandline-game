// Weapons, armour and outdoor kit (design 09). Each item you own is an instance with its own
// quality and condition; these are the types.
import type { LocationId } from "./locations";
import type { MoveId, StyleId } from "./moves";
import type { SkillId } from "./skills";

export type GearSlot = "weapon" | "armour" | "kit" | "valuable" | "book";

/** Books (design 04 §5, 05 §3): read over many hours; need Literacy. Never called "manuals". */
export interface BookInfo {
  kind: "skill" | "move";
  skills?: SkillId[];
  /** Skill books teach up to this level (rare ones past your natural ceiling). */
  upTo?: number;
  breaksCeiling?: boolean;
  move?: MoveId;
  literacy: number;
  hours: number;
}

/** Rarity for items (design 01 §3). Quality is separate. */
export const RARITIES = ["Common", "Uncommon", "Rare", "Epic", "Legendary", "Mythical"] as const;
export type Rarity = (typeof RARITIES)[number];
export type Proficiency = "fists" | "club" | "knife" | "axe" | "sabre" | "katana" | "longsword" | "greatsword" | "sling" | "bow" | "throwing" | "firearms";
/** Weapon types you get better with by using them (design 05 §1). Brawler has none. */
export const PROFICIENCIES: Partial<Record<Proficiency, { name: string; style: StyleId }>> = {
  knife: { name: "Knife", style: "swordsman" }, axe: { name: "Axe", style: "swordsman" }, sabre: { name: "Sabre", style: "swordsman" },
  katana: { name: "Katana", style: "swordsman" }, longsword: { name: "Longsword", style: "swordsman" }, greatsword: { name: "Greatsword", style: "swordsman" },
  sling: { name: "Slingshot and sling", style: "sniper" }, bow: { name: "Bow", style: "sniper" }, throwing: { name: "Throwing", style: "sniper" }, firearms: { name: "Firearms", style: "sniper" },
};

/** Ammunition (design 05: Sniper). Counted, not individual items. */
export type AmmoId = "stones" | "arrows" | "knives" | "shot";
export const AMMO: Record<AmmoId, { name: string; bundle: number; price: number; sold: LocationId[]; recover: number; description: string }> = {
  stones: { name: "Sling stones", bundle: 15, price: 1, sold: ["generalStore"], recover: 0, description: "Smooth, round, the right weight. You can also pick them up on any beach." },
  arrows: { name: "Arrows", bundle: 10, price: 12, sold: ["generalStore", "woodcutters"], recover: 0.5, description: "Goose-feathered, iron-tipped. Some can be pulled out and used again." },
  knives: { name: "Throwing knives", bundle: 4, price: 22, sold: ["smithy"], recover: 0.7, description: "Balanced for the throw, not the cut. You can usually get them back." },
  shot: { name: "Powder and shot", bundle: 6, price: 45, sold: ["blackMarket", "marinePost"], recover: 0, description: "Lead balls and a horn of black powder. Loud. Expensive." },
};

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
  /** Ranged weapons: what they fire. */
  ammo?: AmmoId;
  /** Where it's sold. */
  sold: LocationId[];
  description: string;
  rarity?: Rarity;
  book?: BookInfo;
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
  longsword: { name: "Longsword", slot: "weapon", style: "swordsman", prof: "longsword", damage: 2.5, acc: 0, parry: 9, str: 18, weight: 2, price: 230, sold: ["smithy"], description: "Long, straight and heavy. Reach and power, if you can swing it." },
  katana: { name: "Katana", slot: "weapon", style: "swordsman", prof: "katana", damage: 2.7, acc: 4, parry: 8, str: 14, weight: 1.2, price: 650, sold: [], rarity: "Rare", description: "A curved blade from a far-off country. Folded steel, a perfect edge." },
  greatsword: { name: "Greatsword", slot: "weapon", style: "swordsman", prof: "greatsword", damage: 3.3, acc: -8, parry: 6, str: 28, weight: 4, price: 480, sold: [], rarity: "Uncommon", description: "Taller than you. Built for giants, or people who want to be." },
  slingshot: { name: "Slingshot", slot: "weapon", style: "sniper", prof: "sling", ammo: "stones", damage: 1.15, acc: 6, weight: 0.2, price: 6, sold: ["generalStore", "carpenter"], description: "A forked stick and a strip of leather. Every kid's first weapon." },
  sling: { name: "Sling", slot: "weapon", style: "sniper", prof: "sling", ammo: "stones", damage: 1.6, acc: -4, str: 8, weight: 0.1, price: 5, sold: ["ropewalk", "generalStore"], description: "An old shepherd's weapon. Hard to aim, hits like a hammer." },
  shortBow: { name: "Short bow", slot: "weapon", style: "sniper", prof: "bow", ammo: "arrows", damage: 1.6, acc: 4, str: 10, weight: 0.8, price: 70, sold: ["woodcutters", "generalStore"], description: "A hunter's bow. Light enough for a kid." },
  huntingBow: { name: "Hunting bow", slot: "weapon", style: "sniper", prof: "bow", ammo: "arrows", damage: 2.3, acc: 4, str: 18, weight: 1.2, price: 180, sold: ["woodcutters"], description: "Yew and sinew. Drops a deer at sixty paces." },
  throwingKnives: { name: "Knife bandolier", slot: "weapon", style: "sniper", prof: "throwing", ammo: "knives", damage: 1.4, acc: 6, weight: 0.4, price: 30, sold: ["smithy"], description: "A strap for throwing knives. Comes with four." },
  flintlock: { name: "Flintlock pistol", slot: "weapon", style: "sniper", prof: "firearms", ammo: "shot", damage: 3.2, acc: 0, weight: 1.3, price: 900, sold: ["blackMarket"], rarity: "Uncommon", description: "One shot, then a long reload. Nobody forgets the sound." },
  paddedVest: { name: "Padded vest", slot: "armour", armour: 1.5, weight: 2, price: 45, sold: ["tailor", "generalStore"], description: "Quilted cloth. Takes the edge off." },
  leatherJerkin: { name: "Leather jerkin", slot: "armour", armour: 3, agiPenalty: 2, weight: 4, price: 110, sold: ["tannery", "tailor"], description: "Stiff leather. Turns knives and teeth." },
  weightedVest: { name: "Weighted training vest", slot: "kit", weight: 8, price: 60, sold: ["smithy"], description: "Iron plates sewn into canvas. Strength training teaches 20% more, but it wears you out." },
  waterskin: { name: "Waterskin", slot: "kit", weight: 1, price: 8, sold: ["generalStore", "tannery", "market"], description: "Goat leather, holds two good drinks. In the desert, this is life." },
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
  // ---------- Books ----------
  primer: { name: "A Primer of Letters", slot: "book", weight: 0.3, price: 15, sold: ["generalStore", "school", "shrine"], book: { kind: "skill", skills: ["literacy"], upTo: 25, literacy: 3, hours: 15 }, description: "Big letters, little words. Everyone starts somewhere." },
  almanac: { name: "The Fisher's Almanac", slot: "book", weight: 0.4, price: 35, sold: ["generalStore"], book: { kind: "skill", skills: ["fishing", "weatherSense"], upTo: 35, literacy: 15, hours: 20 }, description: "Tides, moons, which fish bite when. Every fisher's grandfather swore by it." },
  tracksBook: { name: "Tracks in the Mud", slot: "book", weight: 0.3, price: 45, sold: ["generalStore", "woodcutters"], book: { kind: "skill", skills: ["hunting", "tracking"], upTo: 35, literacy: 15, hours: 20 }, description: "Drawings of prints, droppings and broken twigs. Smells of the forest." },
  herbBook: { name: "Herbs of the Blues", slot: "book", weight: 0.4, price: 60, sold: ["herbalist", "generalStore"], book: { kind: "skill", skills: ["herbalism", "foraging"], upTo: 40, literacy: 20, hours: 25 }, description: "Pressed leaves between the pages. Which ones heal, which ones kill." },
  starsBook: { name: "Knots and Stars", slot: "book", weight: 0.4, price: 55, sold: ["generalStore"], book: { kind: "skill", skills: ["navigation", "sailing"], upTo: 35, literacy: 20, hours: 25 }, description: "A sailor's book: forty knots and the stars of four seas." },
  smithBook: { name: "The Smith's Fire", slot: "book", weight: 0.5, price: 60, sold: ["smithy"], book: { kind: "skill", skills: ["blacksmithing"], upTo: 35, literacy: 20, hours: 25 }, description: "Colours of hot iron, how to quench, how not to lose a finger." },
  ledgerBook: { name: "Ledger and Coin", slot: "book", weight: 0.4, price: 70, sold: ["generalStore", "school"], book: { kind: "skill", skills: ["commerce", "numeracy"], upTo: 40, literacy: 25, hours: 25 }, description: "Bookkeeping, interest, and why the merchant always wins." },
  tongueBook: { name: "The Honest Merchant's Lies", slot: "book", weight: 0.3, price: 50, sold: ["generalStore"], book: { kind: "skill", skills: ["haggling", "persuasion", "deception"], upTo: 35, literacy: 20, hours: 20 }, description: "How to talk a price down, and people round." },
  surgeonBook: { name: "The Ship's Surgeon", slot: "book", weight: 0.6, price: 80, sold: ["clinic"], book: { kind: "skill", skills: ["firstAid", "medicine"], upTo: 40, literacy: 25, hours: 30 }, description: "Stitches, splints, fevers, and the saw. Not for the squeamish." },
  talesBook: { name: "Tales of the Grand Line", slot: "book", weight: 0.5, price: 90, sold: ["shrine", "generalStore"], rarity: "Uncommon", book: { kind: "skill", skills: ["history", "geography"], upTo: 45, literacy: 30, hours: 30 }, description: "Islands in the sky, giants, a sea that eats ships. Half of it must be lies." },
  navigatorLog: { name: "An Old Navigator's Logbook", slot: "book", weight: 0.5, price: 420, sold: [], rarity: "Rare", book: { kind: "skill", skills: ["navigation", "weatherSense"], upTo: 70, breaksCeiling: true, literacy: 40, hours: 60 }, description: "Thirty years of someone's voyages, in tiny handwriting. Teaches past what you thought you could learn." },
  fieldSurgery: { name: "Field Surgery", slot: "book", weight: 0.6, price: 380, sold: [], rarity: "Rare", book: { kind: "skill", skills: ["medicine", "firstAid"], upTo: 65, breaksCeiling: true, literacy: 40, hours: 60 }, description: "A Marine doctor's notes from a war. Teaches past what you thought you could learn." },
  streetFighter: { name: "Notes of a Street Fighter", slot: "book", weight: 0.3, price: 120, sold: ["dojo", "blackMarket"], rarity: "Uncommon", book: { kind: "move", move: "bodyBlow", literacy: 15, hours: 25 }, description: "Scrawled by someone who won a lot of fights in a lot of alleys. Teaches Body Blow." },
  footworkBook: { name: "The Swordsman's Footwork", slot: "book", weight: 0.4, price: 150, sold: ["dojo", "smithy"], rarity: "Uncommon", book: { kind: "move", move: "lowSweep", literacy: 20, hours: 30 }, description: "Diagrams of feet. More about where you stand than how you cut. Teaches Low Sweep." },
  slingBook: { name: "Stones and Slings", slot: "book", weight: 0.2, price: 60, sold: ["generalStore"], book: { kind: "move", move: "stunStone", literacy: 15, hours: 20 }, description: "A shepherd's little book. Teaches Stun Stone." },
  bowBook: { name: "Bow and Quarry", slot: "book", weight: 0.4, price: 160, sold: ["woodcutters"], rarity: "Uncommon", book: { kind: "move", move: "pinningArrow", literacy: 20, hours: 30 }, description: "A hunter's book of shots. Teaches Pinning Arrow." },
  flurryBook: { name: "Three Cuts in a Breath", slot: "book", weight: 0.3, price: 450, sold: [], rarity: "Rare", book: { kind: "move", move: "flurryCut", literacy: 35, hours: 45 }, description: "A swordswoman's notes from the South Blue. Teaches Flurry Cut (Advanced)." },
  archerBook: { name: "The Archer of the Shell Isles", slot: "book", weight: 0.4, price: 480, sold: [], rarity: "Rare", book: { kind: "move", move: "doubleNock", literacy: 35, hours: 45 }, description: "Legend says she shot two gulls with one draw. Teaches Double Nock (Advanced)." },
  knifeBook: { name: "The Knife Thrower's Notebook", slot: "book", weight: 0.3, price: 380, sold: ["blackMarket"], rarity: "Rare", book: { kind: "move", move: "fanOfKnives", literacy: 30, hours: 40 }, description: "From a circus act, or an assassin. Teaches Fan of Knives (Advanced)." },
} satisfies Record<string, GearDef>;

export type GearId = keyof typeof GEAR;
export const GEAR_IDS = Object.keys(GEAR) as GearId[];

export function isRanged(id: GearId): boolean {
  return (GEAR[id] as GearDef).style === "sniper";
}

/** Weapons that cut count as Swordsman weapons (design 05: anything with an edge). */
export function isEdged(id: GearId): boolean {
  return (GEAR[id] as GearDef).style === "swordsman" && id !== "woodenSword";
}
