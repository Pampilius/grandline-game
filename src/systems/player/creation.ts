import { newBuilding } from "../building/base";
import { newTalents } from "../growth/talents";
// Character creation (design 03 §1, 06 §2): point allotment decides your hidden personality.
import { BACKGROUNDS, type BackgroundDef, type BackgroundId, TRAITS, type TraitDef, type TraitId } from "../../data/backgrounds";
import { PERSONALITY_IDS, type PersonalityId } from "../../data/personalities";
import { type Aptitude, APTITUDES, ATTRIBUTE_IDS, type AttributeId, SKILL_IDS, type SkillId } from "../../data/skills";
import type { Rng } from "../../core/rng";
import type { GameState } from "../../core/state";
import { BODY_PARTS, type Player } from "./types";
import { maxPartHp } from "./health";
import { traitAttributeBonus } from "./progress";
import { addPlayerFamily } from "../people/family";
import { newCombatState } from "../combat/gear";
import type { StyleId } from "../../data/moves";

export const ATTRIBUTE_BASE = 5;
export const ATTRIBUTE_POINTS = 35;
export const ATTRIBUTE_MAX_AT_CREATION = 20;
export const APTITUDE_POINTS = 6;
/** Conqueror's spark: the same tiny chance as anyone in the world (design 06 §3). */
export const CONQUEROR_SPARK_CHANCE = 1 / 40000;

export interface CreationChoices {
  name: string;
  background: BackgroundId;
  /** Extra points per attribute (on top of the base 5). */
  attributes: Record<AttributeId, number>;
  /** Aptitude grades you changed from the default "fair". */
  aptitudes: Partial<Record<SkillId, Aptitude>>;
  traits: [TraitId, TraitId];
  /** Aptitude for the fighting styles (costs aptitude points like skills). */
  styleAptitudes?: Partial<Record<StyleId, Aptitude>>;
}

/** Aptitude point cost relative to "fair" (poor gives a point back). */
export function aptitudeCost(a: Aptitude): number {
  return APTITUDES.indexOf(a) - 1;
}

export function pointsSpent(c: CreationChoices): { attributes: number; aptitudes: number } {
  const attributes = ATTRIBUTE_IDS.reduce((s, a) => s + (c.attributes[a] ?? 0), 0);
  const aptitudes = Object.values(c.aptitudes).reduce((s, a) => s + aptitudeCost(a), 0)
    + Object.values(c.styleAptitudes ?? {}).reduce((s, a) => s + aptitudeCost(a), 0);
  return { attributes, aptitudes };
}

export function validateChoices(c: CreationChoices, state: GameState): string[] {
  const errs: string[] = [];
  if (!c.name.trim()) errs.push("Give your character a name.");
  const spent = pointsSpent(c);
  if (spent.attributes > ATTRIBUTE_POINTS) errs.push(`You've spent ${spent.attributes} of ${ATTRIBUTE_POINTS} attribute points.`);
  if (spent.aptitudes > APTITUDE_POINTS) errs.push(`You've spent ${spent.aptitudes} of ${APTITUDE_POINTS} aptitude points.`);
  for (const a of ATTRIBUTE_IDS) {
    const n = c.attributes[a] ?? 0;
    if (n < 0 || ATTRIBUTE_BASE + n > ATTRIBUTE_MAX_AT_CREATION) errs.push(`${a} must be between ${ATTRIBUTE_BASE} and ${ATTRIBUTE_MAX_AT_CREATION}.`);
  }
  const bg = BACKGROUNDS[c.background] as BackgroundDef;
  if (bg.requires && !state.village.features[bg.requires]) errs.push(`${bg.name} needs a village with a Marine post.`);
  const [good, bad] = c.traits;
  if (!(TRAITS[good] as TraitDef).good || (TRAITS[bad] as TraitDef).good) errs.push("Pick one good and one bad trait.");
  return errs;
}

// Which choices push toward which personalities (design 06 §2).
const ATTR_PUSH: Record<AttributeId, PersonalityId[]> = {
  strength: ["brave", "hotheaded", "diligent"],
  toughness: ["brave", "diligent", "calm"],
  agility: ["cunning", "freespirit", "reckless"],
  intelligence: ["curious", "cautious", "brooding"],
  charisma: ["commanding", "gregarious", "ambitious"],
  perception: ["cautious", "loner", "calm"],
  endurance: ["freespirit", "calm", "diligent"],
};
const SKILL_PUSH: Partial<Record<SkillId, PersonalityId[]>> = {
  stealth: ["cunning", "freespirit", "reckless"], lockpicking: ["cunning", "freespirit"], pickpocketing: ["cunning", "reckless"],
  deception: ["cunning", "ruthless"], disguise: ["cunning"], sneakAttack: ["ruthless", "cunning"],
  literacy: ["curious", "cautious"], medicine: ["compassionate", "curious"], history: ["curious", "brooding"], navigation: ["curious", "freespirit"],
  numeracy: ["cautious", "curious"], geography: ["curious", "freespirit"], commerce: ["greedy", "ambitious"], haggling: ["greedy", "cunning"],
  gambling: ["reckless", "greedy"], persuasion: ["gregarious", "commanding"], leadership: ["commanding", "ambitious", "idealist"],
  intimidation: ["ruthless", "proud", "commanding"], hunting: ["loner", "cautious", "calm"], tracking: ["loner", "cautious"],
  foraging: ["loner", "humble"], trapping: ["cautious", "cunning"], swimming: ["freespirit", "brave"], sailing: ["freespirit", "idealist"],
  weatherSense: ["calm", "cautious"], athletics: ["brave", "diligent"], climbing: ["reckless", "brave"],
  firstAid: ["compassionate", "humble"], herbalism: ["compassionate", "curious"], cooking: ["generous", "cheerful"],
  farming: ["traditional", "diligent", "humble"], fishing: ["traditional", "calm"], carpentry: ["diligent", "humble"],
  blacksmithing: ["proud", "diligent", "traditional"], labouring: ["diligent", "humble"], woodcutting: ["diligent", "traditional"],
  dodge: ["brave", "reckless"], parry: ["proud", "calm"], music: ["cheerful", "gregarious"], animalHandling: ["compassionate", "calm"],
};

export function choosePersonality(c: CreationChoices, rng: Rng): PersonalityId {
  const score = {} as Record<PersonalityId, number>;
  for (const p of PERSONALITY_IDS) score[p] = rng.next() * 2; // everyone is possible
  const add = (ids: readonly PersonalityId[] | undefined, w: number) => { for (const id of ids ?? []) score[id] += w; };
  for (const a of ATTRIBUTE_IDS) add(ATTR_PUSH[a], (c.attributes[a] ?? 0) * 0.6);
  for (const [s, apt] of Object.entries(c.aptitudes) as [SkillId, Aptitude][]) add(SKILL_PUSH[s], aptitudeCost(apt) * 2.5);
  const allocs = ATTRIBUTE_IDS.map((a) => c.attributes[a] ?? 0);
  const maxAlloc = Math.max(...allocs);
  const spread = maxAlloc - Math.min(...allocs);
  if (spread <= 4) add(["cheerful", "humble", "trusting"], 4);
  if (maxAlloc >= 12 || Object.values(c.aptitudes).includes("prodigy")) add(["ambitious", "proud", "idealist"], 4);
  add((BACKGROUNDS[c.background] as BackgroundDef).personality, 3);
  for (const t of c.traits) add((TRAITS[t] as TraitDef).personality, 2);
  const top = [...PERSONALITY_IDS].sort((a, b) => score[b] - score[a]).slice(0, 3);
  const total = top.reduce((s, p) => s + score[p], 0);
  let roll = rng.next() * total;
  for (const p of top) {
    roll -= score[p];
    if (roll < 0) return p;
  }
  return top[0]!;
}

export function createPlayer(state: GameState, c: CreationChoices, rng: Rng): Player {
  const bg = BACKGROUNDS[c.background] as BackgroundDef;
  const traitBonus = traitAttributeBonus(c.traits);
  const attributes = {} as Player["attributes"];
  for (const a of ATTRIBUTE_IDS) {
    const lvl = ATTRIBUTE_BASE + (c.attributes[a] ?? 0) + traitBonus[a] + ((bg.attributes as Partial<Record<AttributeId, number>> | undefined)?.[a] ?? 0);
    attributes[a] = { level: Math.max(1, lvl), xp: 0 };
  }
  const skills = {} as Player["skills"];
  for (const s of SKILL_IDS) {
    let apt: Aptitude = c.aptitudes[s] ?? "fair";
    if (c.traits.includes("seaBorn") && (s === "fishing" || s === "swimming" || s === "sailing"))
      apt = APTITUDES[Math.min(APTITUDES.length - 1, APTITUDES.indexOf(apt) + 1)] ?? apt;
    skills[s] = { level: (bg.skills as Partial<Record<SkillId, number>>)[s] ?? 0, xp: 0, aptitude: apt };
  }
  const personality = choosePersonality(c, rng);
  const player: Player = {
    name: c.name.trim(),
    background: c.background,
    traits: [...c.traits],
    startAge: 14,
    attributes,
    skills,
    hidden: {
      personality,
      conquerorSpark: rng.next() < CONQUEROR_SPARK_CHANCE,
      conquerorEvent: rng.int(0, 4),
      revealed: false,
    },
    body: {
      stature: 150 + rng.int(0, 14) - (c.traits.includes("smallFrame") ? 6 : 0) + (c.traits.includes("strongBoned") ? 4 : 0),
      weight: 42 + rng.int(0, 10),
      nutrition: 0.8,
      foodToday: 0,
      proteinToday: 0,
      protein: 0.6,
      sore: 0,
      water: 100,
      skin: 0,
    },
    health: { parts: {} as Player["health"]["parts"], blood: 100, injuries: [], nextInjuryId: 1 },
    needs: { hunger: 75, energy: 90, stress: 20 },
    money: bg.money,
    inventory: bg.family ? { bread: 2 } : {},
    location: bg.family ? "lanes" : c.background === "drifter" ? "harbour" : "backAlleys",
    jobs: {},
    homeMeals: { day: -1, morning: false, evening: false },
    stats: { shiftsWorked: 0, moneyEarned: 0, daysAlive: 0 },
    dead: null,
    recent: [],
    combat: newCombatState(c.background, c.styleAptitudes ?? {}),
    talents: newTalents(),
    boosters: {},
    buffs: [],
    building: newBuilding(),
    followers: [],
    map: null,
    fight: null,
    encounter: null,
    captive: null,
    camp: null,
  };
  for (const part of BODY_PARTS) player.health.parts[part] = maxPartHp(player, part, state.time);
  if (state.people) addPlayerFamily(state, player);
  return player;
}

export function hasFamily(p: Player): boolean {
  return (BACKGROUNDS[p.background] as BackgroundDef).family;
}
