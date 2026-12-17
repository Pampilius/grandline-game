import { boostMult } from "../growth/boosters";
import { talent } from "../growth/talents";
// Growth by use (design 04 §3): XP, difficulty, aptitude ceilings, age caps, conditions.
import { TRAITS } from "../../data/backgrounds";
import { APTITUDE_INFO, ATTRIBUTE_IDS, type AttributeId, type SkillId, SKILLS } from "../../data/skills";
import { DAYS_PER_YEAR, MINUTES_PER_DAY } from "../../core/time";
import type { Player, Stat } from "./types";
import { conditionXpMultiplier } from "./needs";

export function xpToNext(level: number): number {
  return 8 + level * 0.8 + level * level * 0.06;
}

export function ageYears(p: Player, time: number): number {
  return p.startAge + Math.floor(time / MINUTES_PER_DAY / DAYS_PER_YEAR);
}

/** Attribute limit for your age and body (design 03 §2): a 14-year-old can't pass ~35. */
export function attributeCap(p: Player, attr: AttributeId, time: number): number {
  const age = ageYears(p, time);
  let cap = 35 + Math.max(0, age - 14) * 10;
  if (attr === "strength") {
    if (p.traits.includes("strongBoned")) cap += 10;
    if (p.traits.includes("smallFrame")) cap -= 10;
  }
  return Math.min(100, cap);
}

/** How much a task teaches, by how hard it is compared with your level (design 04 §3). */
export function difficultyFactor(taskLevel: number, level: number): number {
  const d = taskLevel - level;
  if (d >= 20) return 2.0;
  if (d >= 5) return 1.5;
  if (d >= -5) return 1.0;
  if (d >= -20) return 0.4;
  return 0.05;
}

function addXp(stat: Stat, xp: number, cap: number): number {
  let gained = 0;
  stat.xp += xp;
  while (stat.xp >= xpToNext(stat.level) && stat.level < cap) {
    stat.xp -= xpToNext(stat.level);
    stat.level++;
    gained++;
  }
  if (stat.level >= cap) stat.xp = Math.min(stat.xp, xpToNext(stat.level) - 0.01);
  return gained;
}

function learnerMultiplier(p: Player): number {
  return p.traits.includes("quickLearner") ? 1.15 : 1;
}

/**
 * Give XP to a skill. `taskLevel` = how hard the task is (defaults to your level, i.e. normal).
 * Returns the number of levels gained.
 */
export function trainSkill(p: Player, skill: SkillId, base: number, time: number, taskLevel?: number, breakCeiling?: number): number {
  const s = p.skills[skill];
  const apt = APTITUDE_INFO[s.aptitude];
  const def = SKILLS[skill];
  let mult = apt.growth * difficultyFactor(taskLevel ?? s.level, s.level) * conditionXpMultiplier(p) * learnerMultiplier(p) * (p.buffs ? boostMult(p, time, "xp") : 1);
  if (def.category === "Knowledge" || def.category === "Crafting" || def.category === "Sea")
    mult *= 0.8 + p.attributes.intelligence.level / 100;
  // Past your natural ceiling, learning slows to a crawl (masters and rare books can break it).
  if ((skill === "swimming" || skill === "fishing") && p.talents) mult *= 1 + talent(p, "bornOnTheSea") * 0.2;
  if (s.level >= apt.ceiling && !(breakCeiling !== undefined && s.level < breakCeiling)) mult *= 0.1;
  const gained = addXp(s, base * mult, 100);
  // The governing attribute grows a little too.
  trainAttribute(p, def.attribute, base * 0.12, time);
  return gained;
}

export function trainAttribute(p: Player, attr: AttributeId, base: number, time: number, taskLevel?: number): number {
  const a = p.attributes[attr];
  const mult = difficultyFactor(taskLevel ?? a.level, a.level) * conditionXpMultiplier(p) * learnerMultiplier(p) * (p.buffs ? boostMult(p, time, "xp") : 1);
  return addXp(a, base * mult, attributeCap(p, attr, time));
}

/** Total attribute bonus from traits (applied once at creation). */
export function traitAttributeBonus(traits: (keyof typeof TRAITS)[]): Record<AttributeId, number> {
  const out = {} as Record<AttributeId, number>;
  for (const a of ATTRIBUTE_IDS) out[a] = 0;
  for (const t of traits) {
    const def = TRAITS[t] as { attributes?: Partial<Record<AttributeId, number>> };
    for (const [a, n] of Object.entries(def.attributes ?? {}) as [AttributeId, number][]) out[a] += n;
  }
  return out;
}

/** 0–1 skill factor for quality of work. */
export function skillFactor(level: number): number {
  return Math.min(1.2, 0.3 + level / 100);
}
