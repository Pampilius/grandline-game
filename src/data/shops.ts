// What each village location sells and buys (design 08 §4).
import type { GoodId } from "./goods";
import type { LocationId } from "./locations";

export interface ShopDef {
  name: string;
  sells: GoodId[];
  /** Goods the shop buys from you; "all" = anything (at a worse price). */
  buys: GoodId[] | "all";
  /** Extra cut taken when buying "all" goods. */
  buyAllFactor?: number;
  /** Share of the village's coin this shop keeps on hand to buy from you. */
  cashShare: number;
}

export const SHOPS: Partial<Record<LocationId, ShopDef>> = {
  market: { name: "Market stalls", sells: ["bread", "fish", "vegetables", "fruit", "eggs", "meat", "salted_fish", "honey", "firewood"], buys: ["fish", "vegetables", "fruit", "eggs", "meat", "honey"], cashShare: 0.03 },
  generalStore: { name: "General store", sells: ["salt", "rope", "cloth", "clothing", "tools", "firewood", "grain", "flour", "bandages", "spices", "rum"], buys: "all", buyAllFactor: 0.85, cashShare: 0.05 },
  fishMarket: { name: "Fish market", sells: ["fish", "salted_fish"], buys: ["fish"], cashShare: 0.02 },
  bakery: { name: "Bakery", sells: ["bread", "flour"], buys: ["flour", "grain", "firewood"], cashShare: 0.015 },
  butcher: { name: "Butcher", sells: ["meat", "hides"], buys: ["meat", "hides", "salt"], cashShare: 0.015 },
  tailor: { name: "Tailor", sells: ["clothing", "cloth", "bandages"], buys: ["cloth", "clothing", "hides"], cashShare: 0.015 },
  smithy: { name: "Smithy", sells: ["tools", "iron"], buys: ["iron", "tools", "firewood"], cashShare: 0.02 },
  herbalist: { name: "Herbalist", sells: ["medicine", "bandages", "honey"], buys: ["honey"], cashShare: 0.01 },
  saltingShed: { name: "Salting shed", sells: ["salted_fish", "salt"], buys: ["fish", "salt"], cashShare: 0.015 },
  farms: { name: "Farm gate", sells: ["vegetables", "eggs", "grain", "hemp"], buys: ["tools"], cashShare: 0.01 },
  orchard: { name: "Orchard gate", sells: ["fruit", "honey"], buys: [], cashShare: 0.005 },
  woodcutters: { name: "Woodcutters' camp", sells: ["firewood", "timber"], buys: ["tools"], cashShare: 0.01 },
  tannery: { name: "Tannery", sells: ["leather", "hides"], buys: ["hides", "salt"], cashShare: 0.01 },
  ropewalk: { name: "Ropewalk", sells: ["rope", "hemp"], buys: ["hemp"], cashShare: 0.01 },
  tavern: { name: "Tavern bar", sells: ["ale", "rum"], buys: ["fish", "meat", "vegetables", "ale"], cashShare: 0.02 },
};
