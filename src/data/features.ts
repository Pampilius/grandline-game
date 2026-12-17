// Optional village features chosen at creation (design 02 §3).
import type { ProfessionId } from "./professions";

export type FeatureChoice = "random" | "include" | "exclude";

export interface FeatureDef {
  name: string;
  minLevel: number;
  /** Chance to appear when "random" (before the level check). */
  chance: number;
  description: string;
  /** Professions this feature adds (weights for the generator). */
  professions?: Partial<Record<ProfessionId, number>>;
}

export const FEATURES = {
  school: { name: "School", minLevel: 2, chance: 0.5, description: "Education: the best way to learn Literacy, Numeracy, Commerce.", professions: { teacher: 0.6 } },
  marinePost: { name: "Marine post", minLevel: 1, chance: 0.35, description: "5–15 Marines and an officer. Order, inspections, suspicion.", professions: { marine: 3 } },
  dojo: { name: "Dojo", minLevel: 1, chance: 0.4, description: "Paid training and a master for Swordsman or Brawler." },
  clinic: { name: "Doctor's clinic", minLevel: 1, chance: 0.8, description: "Healing and medicine.", professions: { doctor: 0.6 } },
  shrine: { name: "Shrine", minLevel: 1, chance: 0.85, description: "Rest, worship, books and village history.", professions: { clergy: 0.6 } },
  bank: { name: "Bank / moneylender", minLevel: 2, chance: 0.5, description: "Deposits and loans." },
  auctionHouse: { name: "Auction house", minLevel: 2, chance: 0.5, description: "A weekly auction (smaller villages use the square)." },
  shipyard: { name: "Shipyard", minLevel: 2, chance: 0.25, description: "Can build real ships, not just small boats.", professions: { boatwright: 2 } },
  lighthouse: { name: "Lighthouse", minLevel: 1, chance: 0.5, description: "Spots ships early; a keeper lives there." },
  blackMarket: { name: "Black market", minLevel: 2, chance: 0.4, description: "Fences and contraband." },
  banditStronghold: { name: "Bandit stronghold", minLevel: 1, chance: 0.3, description: "A large bandit base in the wilds. A harder start." },
  legendaryBeast: { name: "Legendary beast", minLevel: 1, chance: 0.35, description: "The island's famous beast roams the wilds." },
  retiredLegend: { name: "Retired legend", minLevel: 1, chance: 0.2, description: "A former high-tier fighter lives here quietly." },
} as const satisfies Record<string, FeatureDef>;

export type FeatureId = keyof typeof FEATURES;
export const FEATURE_IDS = Object.keys(FEATURES) as FeatureId[];
