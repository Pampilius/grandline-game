// Attributes and skills (design 03 / 04). Skills grow by use, Kenshi-style.

export const ATTRIBUTE_IDS = ["strength", "agility", "toughness", "endurance", "perception", "intelligence", "charisma"] as const;
export type AttributeId = (typeof ATTRIBUTE_IDS)[number];

export const ATTRIBUTES: Record<AttributeId, { name: string; short: string; description: string }> = {
  strength: { name: "Strength", short: "STR", description: "Heavy work, carrying, fist and heavy-weapon damage." },
  agility: { name: "Agility", short: "AGI", description: "Speed, dodging, climbing, stealth, aim with light weapons." },
  toughness: { name: "Toughness", short: "TOU", description: "Damage resistance, health, recovering from injuries." },
  endurance: { name: "Endurance", short: "END", description: "Stamina, long work days, running, swimming." },
  perception: { name: "Perception", short: "PER", description: "Noticing things, reading people, aim, sensing danger." },
  intelligence: { name: "Intelligence", short: "INT", description: "Learning speed for non-combat skills, crafting, study." },
  charisma: { name: "Charisma", short: "CHA", description: "Impressions, friendship, prices, persuading, leading." },
};

export type SkillCategory = "Physical" | "Combat" | "Stealth" | "Survival" | "Labour" | "Crafting" | "Sea" | "Knowledge" | "Social";

export interface SkillDef {
  name: string;
  category: SkillCategory;
  /** The attribute that helps this skill most (also gains a little XP when the skill is used). */
  attribute: AttributeId;
  description: string;
}

export const SKILLS = {
  athletics: { name: "Athletics", category: "Physical", attribute: "endurance", description: "Running, sprinting, escaping, long walks." },
  swimming: { name: "Swimming", category: "Physical", attribute: "endurance", description: "Speed and stamina in water. Not drowning." },
  climbing: { name: "Climbing", category: "Physical", attribute: "agility", description: "Cliffs, trees, rigging, walls." },
  labouring: { name: "Labouring", category: "Labour", attribute: "strength", description: "Hauling, lifting, digging. Less injury, more output." },
  dodge: { name: "Dodge", category: "Combat", attribute: "agility", description: "Avoiding hits entirely." },
  parry: { name: "Parry and Block", category: "Combat", attribute: "strength", description: "Turning attacks aside." },
  unarmedDefence: { name: "Unarmed Defence", category: "Combat", attribute: "agility", description: "Escaping grabs and holds." },
  firstAid: { name: "First Aid", category: "Survival", attribute: "intelligence", description: "Stopping bleeding, bandaging, splints." },
  stealth: { name: "Stealth", category: "Stealth", attribute: "agility", description: "Sneaking, hiding, not being noticed." },
  lockpicking: { name: "Lockpicking", category: "Stealth", attribute: "agility", description: "Doors, chests, shackles." },
  pickpocketing: { name: "Pickpocketing", category: "Stealth", attribute: "agility", description: "Stealing from people." },
  sneakAttack: { name: "Sneak Attack", category: "Stealth", attribute: "strength", description: "Surprise attacks and knockouts from behind." },
  disguise: { name: "Disguise", category: "Stealth", attribute: "charisma", description: "Passing as someone else." },
  hunting: { name: "Hunting", category: "Survival", attribute: "perception", description: "Finding and approaching game." },
  tracking: { name: "Tracking", category: "Survival", attribute: "perception", description: "Reading tracks of animals and people." },
  trapping: { name: "Trapping", category: "Survival", attribute: "intelligence", description: "Snares and traps." },
  butchery: { name: "Butchery and Skinning", category: "Survival", attribute: "strength", description: "More meat and better hides from kills." },
  foraging: { name: "Foraging", category: "Survival", attribute: "perception", description: "Finding edible plants, berries, water." },
  herbalism: { name: "Herbalism", category: "Survival", attribute: "intelligence", description: "Knowing plants; remedies and poisons." },
  fishing: { name: "Fishing", category: "Survival", attribute: "perception", description: "Rod, net and trap fishing." },
  camping: { name: "Camping", category: "Survival", attribute: "endurance", description: "Fire, shelter, safe camps." },
  animalHandling: { name: "Animal Handling", category: "Survival", attribute: "charisma", description: "Taming and working animals." },
  weatherSense: { name: "Weather Sense", category: "Sea", attribute: "perception", description: "Predicting weather and tides." },
  navigation: { name: "Navigation", category: "Sea", attribute: "intelligence", description: "Finding your way on land and sea." },
  sailing: { name: "Sailing", category: "Sea", attribute: "agility", description: "Handling boats and ships." },
  farming: { name: "Farming", category: "Labour", attribute: "endurance", description: "Planting, harvesting, animals." },
  woodcutting: { name: "Woodcutting", category: "Labour", attribute: "strength", description: "Felling trees, chopping wood." },
  mining: { name: "Mining", category: "Labour", attribute: "strength", description: "Ore, stone, gems." },
  blacksmithing: { name: "Blacksmithing", category: "Crafting", attribute: "strength", description: "Weapons, tools, armour; sharpening and repair." },
  carpentry: { name: "Carpentry", category: "Crafting", attribute: "agility", description: "Woodwork and repairs." },
  shipwright: { name: "Shipwright", category: "Crafting", attribute: "intelligence", description: "Building and repairing boats and ships." },
  construction: { name: "Construction", category: "Crafting", attribute: "strength", description: "Building structures." },
  tailoring: { name: "Tailoring", category: "Crafting", attribute: "agility", description: "Clothes, sails, repairs." },
  leatherworking: { name: "Leatherworking", category: "Crafting", attribute: "agility", description: "Tanning, leather goods." },
  fletching: { name: "Fletching", category: "Crafting", attribute: "agility", description: "Bows, arrows, slingshots." },
  cooking: { name: "Cooking", category: "Crafting", attribute: "intelligence", description: "Meals with buffs, preserving food." },
  brewing: { name: "Brewing", category: "Crafting", attribute: "intelligence", description: "Ale, cider, spirits." },
  medicine: { name: "Medicine", category: "Knowledge", attribute: "intelligence", description: "Diagnosis, surgery, treating illness." },
  literacy: { name: "Literacy", category: "Knowledge", attribute: "intelligence", description: "Reading books, letters, contracts, maps." },
  numeracy: { name: "Numeracy", category: "Knowledge", attribute: "intelligence", description: "Counting, prices, interest. Reading the ledger." },
  commerce: { name: "Commerce", category: "Knowledge", attribute: "intelligence", description: "How markets work: supply, demand, margins, banking." },
  geography: { name: "Geography", category: "Knowledge", attribute: "intelligence", description: "Maps, regions, routes." },
  history: { name: "History and Lore", category: "Knowledge", attribute: "intelligence", description: "Old stories, ruins, legends." },
  haggling: { name: "Haggling", category: "Social", attribute: "charisma", description: "Better buy and sell prices." },
  persuasion: { name: "Persuasion", category: "Social", attribute: "charisma", description: "Convincing, negotiating, recruiting." },
  deception: { name: "Deception", category: "Social", attribute: "charisma", description: "Lying, bluffing, cover stories." },
  intimidation: { name: "Intimidation", category: "Social", attribute: "strength", description: "Threats that work." },
  leadership: { name: "Leadership", category: "Social", attribute: "charisma", description: "Commanding allies." },
  gambling: { name: "Gambling", category: "Social", attribute: "perception", description: "Dice, cards, bets; spotting cheats." },
  music: { name: "Music", category: "Social", attribute: "charisma", description: "Performing, busking, morale." },
} as const satisfies Record<string, SkillDef>;

export type SkillId = keyof typeof SKILLS;
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const SKILL_CATEGORIES: SkillCategory[] = ["Labour", "Crafting", "Survival", "Sea", "Knowledge", "Social", "Physical", "Stealth", "Combat"];

// ---------- Aptitude (Scroll of Taiwu-style; design 04 §4) ----------
export const APTITUDES = ["poor", "fair", "good", "great", "prodigy"] as const;
export type Aptitude = (typeof APTITUDES)[number];
export const APTITUDE_INFO: Record<Aptitude, { name: string; growth: number; ceiling: number }> = {
  poor: { name: "Poor", growth: 0.5, ceiling: 40 },
  fair: { name: "Fair", growth: 0.75, ceiling: 60 },
  good: { name: "Good", growth: 1.0, ceiling: 80 },
  great: { name: "Great", growth: 1.25, ceiling: 95 },
  prodigy: { name: "Prodigy", growth: 1.5, ceiling: 100 },
};

/** Mastery ranks (design 04 §1). */
export function skillRank(level: number): string {
  if (level >= 95) return "Grandmaster";
  if (level >= 80) return "Master";
  if (level >= 60) return "Expert";
  if (level >= 40) return "Journeyman";
  if (level >= 20) return "Apprentice";
  return "Novice";
}
