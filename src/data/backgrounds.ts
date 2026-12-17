// Character backgrounds and birth traits (design 03 §1).
import type { FeatureId } from "./features";
import type { PersonalityId } from "./personalities";
import type { AttributeId, SkillId } from "./skills";

export interface BackgroundDef {
  name: string;
  description: string;
  skills: Partial<Record<SkillId, number>>;
  attributes?: Partial<Record<AttributeId, number>>;
  money: number;
  /** Has a family home where you sleep and get home meals. */
  family: boolean;
  /** Only offered if the village has this feature. */
  requires?: FeatureId;
  /** Small push toward these personalities. */
  personality?: PersonalityId[];
  hook: string;
}

export const BACKGROUNDS = {
  fisher: {
    name: "Fisher's kid", description: "You grew up on the family boat and the dawn fish market.",
    skills: { fishing: 15, swimming: 15, weatherSense: 5 }, money: 30, family: true,
    personality: ["freespirit", "diligent"], hook: "The family boat can't leave the island, but it knows the shoals.",
  },
  farmer: {
    name: "Farmer's kid", description: "Fields, hens, and early mornings.",
    skills: { farming: 15, labouring: 10 }, attributes: { strength: 3 }, money: 25, family: true,
    personality: ["traditional", "diligent"], hook: "When bandits raid the fields, it's your family's harvest they take.",
  },
  smith: {
    name: "Smith's kid", description: "You were raised to the ring of the hammer.",
    skills: { blacksmithing: 10, labouring: 5 }, attributes: { strength: 3 }, money: 30, family: true,
    personality: ["proud", "diligent"], hook: "You know your way around a forge at night.",
  },
  orphan: {
    name: "Street orphan", description: "No family, no home. The alleys raised you.",
    skills: { stealth: 15, pickpocketing: 10, dodge: 5 }, money: 5, family: false,
    personality: ["suspicious", "cunning"], hook: "No safety net, nobody to lose. You sleep where you can.",
  },
  merchant: {
    name: "Merchant's kid", description: "Ledgers, scales and haggling over dinner.",
    skills: { commerce: 15, literacy: 20, numeracy: 15, haggling: 10 }, attributes: { charisma: 3 }, money: 80, family: true,
    personality: ["ambitious", "greedy"], hook: "Your family expects you to take over the business one day.",
  },
  doctor: {
    name: "Doctor's apprentice", description: "You've cleaned more wounds than most adults have seen.",
    skills: { firstAid: 15, herbalism: 10, literacy: 15, medicine: 5 }, money: 25, family: true,
    personality: ["compassionate", "curious"], hook: "Patients tell the doctor everything. You overhear.",
  },
  marine: {
    name: "Marine officer's kid", description: "Discipline at home, the fort on the hill.",
    skills: { literacy: 10, athletics: 10 }, attributes: { toughness: 2 }, money: 40, family: true, requires: "marinePost",
    personality: ["honest", "commanding"], hook: "Turning pirate would mean betraying your own parent.",
  },
  hunter: {
    name: "Hunter's kid", description: "You learned to be quiet before you learned to read.",
    skills: { tracking: 10, hunting: 10, stealth: 5, butchery: 5 }, money: 20, family: true,
    personality: ["loner", "cautious"], hook: "You know the near woods, and how far is too far.",
  },
  drifter: {
    name: "Drifter", description: "You washed up here on a boat. Nobody knows where from.",
    skills: { sailing: 10, swimming: 10 }, money: 40, family: false,
    personality: ["freespirit", "suspicious"], hook: "Nobody trusts you, and your past might come looking.",
  },
} as const satisfies Record<string, BackgroundDef>;

export type BackgroundId = keyof typeof BACKGROUNDS;
export const BACKGROUND_IDS = Object.keys(BACKGROUNDS) as BackgroundId[];

// ---------- Birth traits ----------
export interface TraitDef {
  name: string;
  good: boolean;
  description: string;
  attributes?: Partial<Record<AttributeId, number>>;
  personality?: PersonalityId[];
}

export const TRAITS = {
  strongBoned: { name: "Strong-boned", good: true, description: "+2 Strength and a higher Strength limit as you grow.", attributes: { strength: 2 } },
  quickLearner: { name: "Quick Learner", good: true, description: "+15% experience in everything.", personality: ["curious"] },
  lightFooted: { name: "Light-footed", good: true, description: "+3 Agility; you walk around the village faster.", attributes: { agility: 3 } },
  ironStomach: { name: "Iron Stomach", good: true, description: "You get hungry 15% slower." },
  seaBorn: { name: "Sea Born", good: true, description: "Fishing, Swimming and Sailing aptitude one grade higher.", personality: ["freespirit"] },
  silverTongue: { name: "Silver Tongue", good: true, description: "+3 Charisma and slightly better prices.", attributes: { charisma: 3 }, personality: ["gregarious"] },
  keenEyes: { name: "Keen Eyes", good: true, description: "+3 Perception.", attributes: { perception: 3 } },
  hardy: { name: "Hardy", good: true, description: "+3 Toughness; injuries heal 25% faster.", attributes: { toughness: 3 } },
  sickly: { name: "Sickly", good: false, description: "Injuries heal 25% slower.", attributes: { toughness: -2 } },
  smallFrame: { name: "Small Frame", good: false, description: "Lower Strength limit as you grow; you'll stay small.", attributes: { strength: -2 } },
  hotBlooded: { name: "Hot-blooded", good: false, description: "Stress builds faster.", personality: ["hotheaded"] },
  clumsy: { name: "Clumsy", good: false, description: "Accidents at work are 50% more likely." },
  badLuck: { name: "Bad Luck", good: false, description: "Bad things happen at work more often than good things." },
  scaredy: { name: "Scaredy", good: false, description: "Stress from danger and injuries is 50% higher.", personality: ["timid"] },
  notoriousFamily: { name: "Notorious Family", good: false, description: "Shopkeepers give you slightly worse prices." },
  awkward: { name: "Awkward", good: false, description: "-3 Charisma.", attributes: { charisma: -3 }, personality: ["loner"] },
} as const satisfies Record<string, TraitDef>;

export type TraitId = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
export const GOOD_TRAITS = TRAIT_IDS.filter((t) => TRAITS[t].good);
export const BAD_TRAITS = TRAIT_IDS.filter((t) => !TRAITS[t].good);
