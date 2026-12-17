// Goods traded in the village economy (design 08). Prices in bronze.
// spoil = fraction of stock lost per day. importable = traders can bring it.

export type GoodCategory = "Food" | "Drink" | "Fuel" | "Raw" | "Crafted" | "Luxury" | "Medicine";

export interface GoodDef {
  name: string;
  unit: string;
  category: GoodCategory;
  base: number;
  weight: number; // kg per unit
  spoil: number;
  importable: boolean;
  /** Days of demand the village likes to keep in stock. */
  stockDays: number;
}

export const GOODS = {
  grain: { name: "Grain", unit: "sack", category: "Raw", base: 40, weight: 10, spoil: 0.002, importable: true, stockDays: 30 },
  flour: { name: "Flour", unit: "sack", category: "Raw", base: 60, weight: 10, spoil: 0.005, importable: true, stockDays: 10 },
  bread: { name: "Bread", unit: "loaf", category: "Food", base: 2, weight: 0.5, spoil: 0.3, importable: false, stockDays: 0.5 },
  fish: { name: "Fresh fish", unit: "kg", category: "Food", base: 6, weight: 1, spoil: 0.45, importable: false, stockDays: 0.5 },
  salted_fish: { name: "Salted fish", unit: "kg", category: "Food", base: 14, weight: 1, spoil: 0.01, importable: true, stockDays: 0.5 },
  meat: { name: "Meat", unit: "kg", category: "Food", base: 15, weight: 1, spoil: 0.35, importable: false, stockDays: 0.7 },
  vegetables: { name: "Vegetables", unit: "basket", category: "Food", base: 6, weight: 4, spoil: 0.12, importable: false, stockDays: 2 },
  fruit: { name: "Fruit", unit: "basket", category: "Food", base: 8, weight: 4, spoil: 0.1, importable: false, stockDays: 2 },
  eggs: { name: "Eggs", unit: "dozen", category: "Food", base: 8, weight: 1, spoil: 0.05, importable: false, stockDays: 3 },
  honey: { name: "Honey", unit: "jar", category: "Luxury", base: 35, weight: 1, spoil: 0, importable: true, stockDays: 20 },
  salt: { name: "Salt", unit: "sack", category: "Raw", base: 30, weight: 5, spoil: 0, importable: true, stockDays: 20 },
  ale: { name: "Ale", unit: "jug", category: "Drink", base: 6, weight: 2, spoil: 0.01, importable: false, stockDays: 7 },
  rum: { name: "Rum", unit: "bottle", category: "Drink", base: 30, weight: 1, spoil: 0, importable: true, stockDays: 20 },
  firewood: { name: "Firewood", unit: "bundle", category: "Fuel", base: 3, weight: 5, spoil: 0, importable: false, stockDays: 20 },
  timber: { name: "Timber", unit: "log", category: "Raw", base: 20, weight: 30, spoil: 0, importable: true, stockDays: 20 },
  hemp: { name: "Hemp", unit: "bale", category: "Raw", base: 25, weight: 10, spoil: 0, importable: true, stockDays: 20 },
  rope: { name: "Rope", unit: "coil", category: "Crafted", base: 30, weight: 3, spoil: 0, importable: true, stockDays: 30 },
  hides: { name: "Hides", unit: "hide", category: "Raw", base: 20, weight: 3, spoil: 0.01, importable: true, stockDays: 20 },
  leather: { name: "Leather", unit: "sheet", category: "Crafted", base: 45, weight: 2, spoil: 0, importable: true, stockDays: 30 },
  cloth: { name: "Cloth", unit: "bolt", category: "Raw", base: 60, weight: 3, spoil: 0, importable: true, stockDays: 30 },
  clothing: { name: "Clothing", unit: "set", category: "Crafted", base: 40, weight: 1.5, spoil: 0, importable: true, stockDays: 40 },
  iron: { name: "Iron", unit: "ingot", category: "Raw", base: 50, weight: 5, spoil: 0, importable: true, stockDays: 30 },
  tools: { name: "Tools", unit: "tool", category: "Crafted", base: 60, weight: 2, spoil: 0, importable: true, stockDays: 40 },
  bandages: { name: "Bandages", unit: "roll", category: "Medicine", base: 5, weight: 0.1, spoil: 0, importable: true, stockDays: 20 },
  medicine: { name: "Medicine", unit: "bottle", category: "Medicine", base: 30, weight: 0.5, spoil: 0.003, importable: true, stockDays: 30 },
  spices: { name: "Spices", unit: "pouch", category: "Luxury", base: 80, weight: 0.2, spoil: 0, importable: true, stockDays: 30 },
} as const satisfies Record<string, GoodDef>;

export type GoodId = keyof typeof GOODS;
export const GOOD_IDS = Object.keys(GOODS) as GoodId[];

export function goodDef(id: GoodId): GoodDef {
  return GOODS[id];
}
