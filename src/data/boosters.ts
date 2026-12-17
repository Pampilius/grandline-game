// Boosters (design 09 §3): mostly food and drink. Temporary bonuses; a money sink and a strategy
// tool (eat right before a big hunt). Bought, carried, used when you choose.
import type { LocationId } from "./locations";

export type BoostKind = "study" | "training" | "muscle" | "xp" | "stamina" | "healing" | "fatigue" | "courage" | "luck" | "social" | "hunger" | "thirst";

export interface BoosterDef {
  name: string;
  /** Multipliers (or flat bonuses for stamina/courage/luck) while it lasts. */
  boosts: Partial<Record<BoostKind, number>>;
  hours: number;
  price: number;
  sold: LocationId[];
  /** Food value (1 = a day's food) and whether it's protein. */
  food?: number;
  protein?: boolean;
  /** Leaves you sore when it wears off. */
  sore?: boolean;
  /** Only sold on festival days. */
  festival?: boolean;
  /** Only in desert villages. */
  desert?: boolean;
  description: string;
}

export const BOOSTERS = {
  fishStew: { name: "Hearty fish stew", boosts: { xp: 1.05 }, hours: 8, price: 9, sold: ["tavern"], food: 0.7, protein: true, description: "Well fed: everything you learn sticks a little better (+5% XP) for 8 hours." },
  meatPlatter: { name: "Grilled meat platter", boosts: { muscle: 1.25 }, hours: 12, price: 15, sold: ["butcher", "tavern"], food: 0.8, protein: true, description: "Protein: strength and toughness training teaches 25% more for 12 hours." },
  riceBalls: { name: "Rice balls", boosts: { stamina: 12 }, hours: 6, price: 5, sold: ["bakery", "market"], food: 0.35, description: "Start fights with 12 more stamina for 6 hours." },
  strongTea: { name: "Strong black tea", boosts: { fatigue: 0.5 }, hours: 4, price: 6, sold: ["generalStore", "tavern"], description: "Imported. You tire half as fast for 4 hours." },
  gingerTonic: { name: "Ginger and honey tonic", boosts: { healing: 1.5 }, hours: 24, price: 12, sold: ["herbalist", "clinic"], description: "Wounds heal 50% faster for a day." },
  huntersJerky: { name: "Hunter's jerky", boosts: { hunger: 0.6 }, hours: 24, price: 8, sold: ["butcher", "woodcutters"], food: 0.3, protein: true, description: "Chew it on the move: you get hungry 40% slower for a day." },
  spicedRum: { name: "Spiced rum", boosts: { courage: 1 }, hours: 2, price: 6, sold: ["tavern"], description: "Courage: you keep fighting through more pain, but your aim suffers (−5). 2 hours." },
  focusTea: { name: "Focus herb tea", boosts: { study: 1.2 }, hours: 4, price: 7, sold: ["herbalist", "shrine"], description: "Reading and lessons teach 20% more for 4 hours." },
  bitterroot: { name: "Bitterroot draught", boosts: { training: 1.25 }, hours: 6, price: 22, sold: ["herbalist"], sore: true, description: "Physical training teaches 25% more for 6 hours. You'll ache badly afterwards." },
  luckyCharm: { name: "Lucky charm", boosts: { luck: 3 }, hours: 24 * 7, price: 25, sold: ["shrine"], description: "A little luck in fights and finds (+3) for 7 days. Probably." },
  festivalSweets: { name: "Festival sweets", boosts: { social: 1.2 }, hours: 24, price: 3, sold: ["square"], festival: true, food: 0.2, description: "Sticky and sweet. People warm to you 20% faster for a day." },
  datesAndWater: { name: "Dates and salted water", boosts: { thirst: 0.5 }, hours: 12, price: 4, sold: ["market", "generalStore"], desert: true, food: 0.3, description: "Desert food: you get thirsty half as fast for 12 hours." },
} satisfies Record<string, BoosterDef>;

export type BoosterId = keyof typeof BOOSTERS;
export const BOOSTER_IDS = Object.keys(BOOSTERS) as BoosterId[];
