// Power Rating and tiers (design 01 §1). v1: from attributes and defence skills only;
// Milestone 4 combat adds styles, moves and gear.
import type { AttributeId, SkillId } from "../../data/skills";

export const TIER_NAMES = [
  "", "Small Fry", "Deckhand", "Brawler", "Seasoned", "Officer", "Captain-class", "Commander-class", "Warlord-class", "Admiral-class", "Emperor-class",
] as const;
const TIER_FLOORS = [0, 0, 10, 25, 50, 100, 200, 400, 1000, 3000, 8000];

const FIGHT_SKILLS: SkillId[] = ["dodge", "parry", "unarmedDefence", "athletics"];

export function powerRating(attrs: Record<AttributeId, number>, skills: Partial<Record<SkillId, number>>): number {
  const phys = (attrs.strength + attrs.agility + attrs.toughness + attrs.endurance) / 4;
  const fight = Math.max(...FIGHT_SKILLS.map((s) => skills[s] ?? 0));
  return 5.2 * (phys / 10) ** 1.6 * (1 + fight / 40);
}

export function tierOf(pr: number): number {
  let t = 1;
  for (let i = 1; i < TIER_FLOORS.length; i++) if (pr >= (TIER_FLOORS[i] ?? Infinity)) t = i;
  return t;
}

/** Closeness gain multiplier from the tier gap (design 07 §4). Their tier vs yours. */
export function tierGapFactor(theirs: number, yours: number): number {
  const gap = theirs - yours;
  if (gap <= 0) return 1;
  if (gap === 1) return 0.5;
  if (gap === 2) return 0.25;
  return 0;
}
