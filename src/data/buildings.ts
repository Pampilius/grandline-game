// The building ladder and fittings (design 10). Slot-based, realistically hard: skills, materials,
// tools and many hours of work. Materials are ordinary goods (timber, rope, iron, hemp, hides, cloth, tools).
import type { GoodId } from "./goods";
import type { SkillId } from "./skills";
import type { Band } from "./terrain";

export type StructureId = "cache" | "leanTo" | "treehouse" | "hut" | "cabin" | "dock";

export interface StructureDef {
  name: string;
  /** Skills needed to start. */
  skills: Partial<Record<SkillId, number>>;
  materials: Partial<Record<GoodId, number>>;
  /** Hours of work (at the right skill level). */
  hours: number;
  /** Fitting slots. */
  slots: number;
  /** Storage, kg. */
  storage: number;
  /** You must have built this before. */
  after: StructureId | null;
  /** What it replaces when you upgrade in place. */
  upgradeOf: StructureId | null;
  /** Where it can go (terrain or band). */
  where: Band[];
  /** Sleep quality there (before fittings and condition). */
  sleep: number;
  /** How hidden it is (0 = obvious, 1 = invisible). */
  hidden: number;
  /** How much it keeps animals and people out (0–1). */
  shelter: number;
  /** Rots and breaks per day (condition points). */
  wear: number;
  description: string;
}

export const STRUCTURES: Record<StructureId, StructureDef> = {
  cache: {
    name: "Hidden cache", skills: {}, materials: {}, hours: 3, slots: 0, storage: 25, after: null, upgradeOf: null,
    where: ["edge", "deep", "farmland", "cliffs", "beach"], sleep: 0, hidden: 0.85, shelter: 0, wear: 0.1,
    description: "A stash buried under a stone or in a hollow tree. Small, and safe if nobody finds it.",
  },
  leanTo: {
    name: "Lean-to camp", skills: { camping: 10 }, materials: { firewood: 3, hides: 2, rope: 1 }, hours: 6, slots: 0, storage: 20, after: null, upgradeOf: null,
    where: ["edge", "deep", "farmland", "cliffs", "beach"], sleep: 0.72, hidden: 0.5, shelter: 0.2, wear: 0.6,
    description: "Poles, hides and a fire pit. A place to come back to.",
  },
  treehouse: {
    name: "Treehouse", skills: { carpentry: 20, construction: 15, climbing: 15 }, materials: { timber: 8, rope: 4, iron: 1 }, hours: 90, slots: 1, storage: 80, after: "leanTo", upgradeOf: "leanTo",
    where: ["edge", "deep"], sleep: 0.82, hidden: 0.55, shelter: 0.75, wear: 0.35,
    description: "Your first real base: up in the branches, out of reach of most animals.",
  },
  hut: {
    name: "Hut", skills: { construction: 30, carpentry: 25 }, materials: { timber: 25, rope: 6, iron: 4, hemp: 6 }, hours: 220, slots: 3, storage: 200, after: "treehouse", upgradeOf: "leanTo",
    where: ["edge", "deep", "farmland", "cliffs", "beach"], sleep: 0.9, hidden: 0.2, shelter: 0.85, wear: 0.3,
    description: "Four walls, a thatched roof and a door that shuts. A real home.",
  },
  cabin: {
    name: "Cabin with workshop", skills: { construction: 45, carpentry: 40 }, materials: { timber: 50, iron: 12, rope: 10, cloth: 4, tools: 4 }, hours: 450, slots: 6, storage: 400, after: "hut", upgradeOf: "hut",
    where: ["edge", "deep", "farmland", "cliffs", "beach"], sleep: 1, hidden: 0.1, shelter: 0.95, wear: 0.25,
    description: "Stone chimney, glass in the windows, a workshop out back.",
  },
  dock: {
    name: "Dock and slipway", skills: { construction: 50, shipwright: 30 }, materials: { timber: 40, rope: 15, iron: 10, hemp: 10 }, hours: 300, slots: 0, storage: 100, after: "hut", upgradeOf: null,
    where: ["beach"], sleep: 0, hidden: 0.2, shelter: 0.3, wear: 0.4,
    description: "Somewhere to build or mend your own boat. You'll need it to leave.",
  },
};
export const STRUCTURE_IDS = Object.keys(STRUCTURES) as StructureId[];

export type FittingId =
  | "chest" | "bed" | "fireplace" | "waterBarrel" | "dryingRack" | "workbench" | "trainingYard"
  | "lookout" | "palisade" | "hiddenCompartment" | "herbGarden" | "beehives";

export interface FittingDef {
  name: string;
  materials: Partial<Record<GoodId, number>>;
  hours: number;
  skills?: Partial<Record<SkillId, number>>;
  /** Not in a treehouse (too heavy, or needs the ground). */
  ground?: boolean;
  description: string;
}

export const FITTINGS: Record<FittingId, FittingDef> = {
  chest: { name: "Storage chest", materials: { timber: 2, iron: 1 }, hours: 6, description: "+100 kg storage, with a lock." },
  bed: { name: "A proper bed", materials: { timber: 2, cloth: 2, hides: 1 }, hours: 6, description: "Sleep much better here." },
  fireplace: { name: "Fireplace", materials: { iron: 2, timber: 1 }, hours: 10, ground: true, description: "Warm in winter, somewhere to cook. Smoke can be seen." },
  waterBarrel: { name: "Water barrel", materials: { timber: 2, iron: 1 }, hours: 4, description: "Always water here (and in the desert, that matters)." },
  dryingRack: { name: "Drying rack", materials: { timber: 1, rope: 1 }, hours: 4, description: "Meat and fish stored here don't spoil." },
  workbench: { name: "Workbench", materials: { timber: 3, tools: 1 }, hours: 8, skills: { carpentry: 15 }, description: "Practise carpentry here. Repairs cost less." },
  trainingYard: { name: "Training yard", materials: { timber: 4, rope: 2 }, hours: 10, ground: true, description: "Logs, a post and targets: train here like at the militia yard." },
  lookout: { name: "Lookout platform", materials: { timber: 4, rope: 2 }, hours: 8, description: "See trouble coming. Thieves and raiders fail more often." },
  palisade: { name: "Palisade and traps", materials: { timber: 10, rope: 3, iron: 2 }, hours: 24, ground: true, skills: { trapping: 10 }, description: "A wall of stakes and a few nasty traps. Keeps animals and most thieves out." },
  hiddenCompartment: { name: "Hidden compartment", materials: { timber: 1, iron: 1 }, hours: 6, skills: { stealth: 10 }, description: "30 kg that thieves won't find." },
  herbGarden: { name: "Herb garden", materials: { vegetables: 2 }, hours: 8, ground: true, skills: { farming: 10 }, description: "Herbs and greens every week, if you tend it." },
  beehives: { name: "Beehives", materials: { timber: 2, honey: 1 }, hours: 6, skills: { farming: 5 }, description: "Honey every week. Bears love honey." },
};
export const FITTING_IDS = Object.keys(FITTINGS) as FittingId[];
