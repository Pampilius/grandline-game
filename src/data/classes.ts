// Population classes and their needs (design 08, Free Cities-style).
import type { GoodId } from "./goods";
import type { Season } from "../core/time";

export const CLASS_IDS = ["poor", "working", "middle", "wealthy"] as const;
export type ClassId = (typeof CLASS_IDS)[number];

export const CLASS_INFO: Record<ClassId, { name: string; income: number }> = {
  // income = bronze per person per day (household income spread over members)
  poor: { name: "Poor", income: 11 },
  working: { name: "Working", income: 22 },
  middle: { name: "Middle", income: 50 },
  wealthy: { name: "Wealthy", income: 160 },
};

export const NEED_IDS = ["food", "fuel", "drink", "clothing", "tools", "medicine", "luxury"] as const;
export type NeedId = (typeof NEED_IDS)[number];

export interface NeedDef {
  name: string;
  /** Need units per person per day, by class. */
  perCapita: Record<ClassId, number>;
  /** Seasonal multiplier on perCapita. */
  season?: Partial<Record<Season, number>>;
  /** Share of income each class is willing to spend on this need. */
  budget: Record<ClassId, number>;
  /** Goods that satisfy the need: value = need units per good unit; pref = liking by class. */
  goods: { good: GoodId; value: number; pref: Record<ClassId, number> }[];
  /** How much this need weighs in class satisfaction. */
  weight: number;
}

const all = (v: number): Record<ClassId, number> => ({ poor: v, working: v, middle: v, wealthy: v });

export const NEEDS: Record<NeedId, NeedDef> = {
  food: {
    name: "Food",
    perCapita: all(1),
    budget: { poor: 0.6, working: 0.45, middle: 0.3, wealthy: 0.15 },
    weight: 8,
    goods: [
      { good: "bread", value: 0.45, pref: { poor: 3, working: 2, middle: 1.2, wealthy: 0.6 } },
      { good: "fish", value: 0.9, pref: { poor: 2, working: 2, middle: 1.5, wealthy: 1 } },
      { good: "salted_fish", value: 1.0, pref: { poor: 0.8, working: 1, middle: 0.8, wealthy: 0.4 } },
      { good: "meat", value: 1.1, pref: { poor: 0.3, working: 0.8, middle: 1.5, wealthy: 2.5 } },
      { good: "vegetables", value: 1.6, pref: { poor: 1.2, working: 1.2, middle: 1.2, wealthy: 1 } },
      { good: "fruit", value: 1.2, pref: { poor: 0.4, working: 0.7, middle: 1.2, wealthy: 1.8 } },
      { good: "eggs", value: 1.0, pref: { poor: 0.3, working: 0.5, middle: 0.8, wealthy: 0.8 } },
    ],
  },
  fuel: {
    name: "Firewood",
    perCapita: { poor: 0.15, working: 0.18, middle: 0.25, wealthy: 0.4 },
    season: { Spring: 1, Summer: 0.6, Autumn: 1.4, Winter: 2.4 },
    budget: { poor: 0.08, working: 0.06, middle: 0.04, wealthy: 0.03 },
    weight: 3,
    goods: [{ good: "firewood", value: 1, pref: all(1) }],
  },
  drink: {
    name: "Drink",
    perCapita: { poor: 0.08, working: 0.15, middle: 0.2, wealthy: 0.25 },
    budget: { poor: 0.08, working: 0.08, middle: 0.07, wealthy: 0.05 },
    weight: 1,
    goods: [
      { good: "ale", value: 1, pref: { poor: 3, working: 3, middle: 1.5, wealthy: 0.5 } },
      { good: "rum", value: 1.5, pref: { poor: 0.2, working: 0.5, middle: 1, wealthy: 2 } },
    ],
  },
  clothing: {
    name: "Clothing",
    perCapita: { poor: 0.0015, working: 0.0025, middle: 0.005, wealthy: 0.012 },
    budget: { poor: 0.05, working: 0.06, middle: 0.08, wealthy: 0.1 },
    weight: 1,
    goods: [{ good: "clothing", value: 1, pref: all(1) }],
  },
  tools: {
    name: "Tools",
    perCapita: { poor: 0.0004, working: 0.0012, middle: 0.0008, wealthy: 0.0005 },
    budget: { poor: 0.03, working: 0.04, middle: 0.03, wealthy: 0.01 },
    weight: 1,
    goods: [{ good: "tools", value: 1, pref: all(1) }],
  },
  medicine: {
    name: "Medicine",
    perCapita: { poor: 0.0015, working: 0.002, middle: 0.0025, wealthy: 0.004 },
    season: { Winter: 1.6, Autumn: 1.2 },
    budget: { poor: 0.04, working: 0.04, middle: 0.04, wealthy: 0.03 },
    weight: 1.5,
    goods: [
      { good: "medicine", value: 1, pref: all(1) },
      { good: "bandages", value: 0.25, pref: all(0.6) },
    ],
  },
  luxury: {
    name: "Luxuries",
    perCapita: { poor: 0, working: 0.002, middle: 0.012, wealthy: 0.05 },
    budget: { poor: 0, working: 0.02, middle: 0.08, wealthy: 0.25 },
    weight: 1,
    goods: [
      { good: "spices", value: 1, pref: all(1) },
      { good: "honey", value: 0.5, pref: { poor: 1, working: 1.5, middle: 1, wealthy: 0.6 } },
    ],
  },
};
