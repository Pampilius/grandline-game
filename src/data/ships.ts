// Vessels (design 15). Prices are scaled to the village economy (design 15 §5): a small ship is
// roughly 300–500 days of strong, honest work plus trading. Tune here.
import type { GoodId } from "./goods";
import type { SkillId } from "./skills";

export type VesselKind = "rowboat" | "sloop" | "ship";
export type Range = "coast" | "nearby" | "blue";

export interface VesselDef {
  name: string;
  /** People needed to sail her away, counting you. */
  crew: number;
  /** Most people she can carry. */
  maxCrew: number;
  range: Range;
  /** New price in bronze, at normal timber/rope/cloth prices. */
  price: number;
  /** Mooring fee at the docks, per week. */
  mooring: number;
  /** Sailing needed by someone aboard to take her off the island. */
  sailing: number;
  /** Days of provisions per person to leave. */
  provisionDays: number;
  /** Cargo, kg. */
  cargo: number;
  /** Who sells them new. */
  soldAt: "boatShed" | "shipyard";
  /** Building her at your dock. */
  build: { skills: Partial<Record<SkillId, number>>; materials: Partial<Record<GoodId, number>>; pitch: number; hours: number };
  description: string;
}

export const VESSELS: Record<VesselKind, VesselDef> = {
  rowboat: {
    name: "Rowboat", crew: 1, maxCrew: 3, range: "coast", price: 900, mooring: 3, sailing: 0, provisionDays: 0, cargo: 200, soldAt: "boatShed",
    build: { skills: { shipwright: 10, carpentry: 15 }, materials: { timber: 6, rope: 2, iron: 1 }, pitch: 1, hours: 60 },
    description: "Oars and a little sail. Round the island, out to the wrecks, never off it.",
  },
  sloop: {
    name: "Fishing sloop", crew: 2, maxCrew: 5, range: "nearby", price: 8000, mooring: 15, sailing: 15, provisionDays: 5, cargo: 2500, soldAt: "boatShed",
    build: { skills: { shipwright: 25, carpentry: 30 }, materials: { timber: 40, rope: 12, cloth: 8, iron: 6, tools: 2 }, pitch: 4, hours: 500 },
    description: "One mast, a small hold. She can reach the nearby islands in fair weather. Not across a Blue.",
  },
  ship: {
    name: "Small sailing ship", crew: 4, maxCrew: 15, range: "blue", price: 36000, mooring: 40, sailing: 25, provisionDays: 10, cargo: 20000, soldAt: "shipyard",
    build: { skills: { shipwright: 40, carpentry: 40 }, materials: { timber: 140, rope: 45, cloth: 30, iron: 25, tools: 6 }, pitch: 15, hours: 2000 },
    description: "Caravel-sized: two masts, a real hold, a crew of four to fifteen. This one can cross a Blue.",
  },
};
export const VESSEL_KINDS = Object.keys(VESSELS) as VesselKind[];

export const RANGE_TEXT: Record<Range, string> = {
  coast: "around the island only",
  nearby: "to nearby islands, in fair weather",
  blue: "across the Blue",
};

/** Pitch is boiled by the boatwright; not a market good. Price per barrel. */
export const PITCH_PRICE = 18;

export const SHIP_NAMES = [
  "Gull", "Second Chance", "Salt Wind", "Stray Dog", "Little Storm", "Morning Star", "Driftwood", "Sea Hare", "Blue Lantern",
  "Wayward", "Grey Heron", "Lucky Fool", "Red Tide", "Kestrel", "Long Shot", "Brine Fox", "Dawn Runner", "Ironside",
];
