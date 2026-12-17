// The island map (design 11, 02 §5): terrain types, wild zones, sites and maps you can buy.
import type { LocationId } from "./locations";

export type TerrainId =
  | "sea" | "shoals" | "beach" | "village" | "road" | "farmland" | "edge" | "deep" | "cliffs"
  // Mountain Highland
  | "terraces" | "pines" | "foothills" | "gorge" | "peaks"
  // Desert Steppe
  | "oasis" | "steppe" | "badlands" | "dunes" | "saltflats";

/** The basic kind of ground a terrain behaves like (fields, woods, wild interior, shore). */
export type Band = "sea" | "shoals" | "beach" | "village" | "road" | "farmland" | "edge" | "deep" | "cliffs";

export interface TerrainDef {
  /** One-letter code stored in the map string. */
  code: string;
  name: string;
  /** Movement speed multiplier (design 11 §3). 0 = impassable. */
  speed: number;
  /** How far you can see (multiplier). */
  sight: number;
  /** Stealth bonus for hiding. */
  cover: number;
  colour: string;
  danger: string;
  /** Behaves like this kind of ground for foraging, hunting and the like. */
  band: Band;
  /** No fresh water here in the desert heat (see water). */
  dry?: boolean;
  /** Fresh water to drink. */
  water?: boolean;
}

export const TERRAIN: Record<TerrainId, TerrainDef> = {
  sea: { code: "~", name: "Sea", band: "sea", speed: 0, sight: 1.2, cover: 0, colour: "#17324a", danger: "" },
  shoals: { code: "s", name: "Wreck shoals", band: "shoals", speed: 0.45, sight: 1.1, cover: 0.1, colour: "#2b5566", danger: "High" },
  beach: { code: "b", name: "Beach and coves", band: "beach", speed: 0.8, sight: 1.1, cover: 0.1, colour: "#b9a46c", danger: "Low" },
  village: { code: "v", name: "Village", band: "village", speed: 1, sight: 0.9, cover: 0.3, colour: "#8a6a4a", danger: "None" },
  road: { code: "r", name: "Road", band: "road", speed: 1, sight: 1, cover: 0.1, colour: "#9b8461", danger: "Low" },
  farmland: { code: "f", name: "Farmland", band: "farmland", speed: 0.85, sight: 1, cover: 0.2, colour: "#6f8a3c", danger: "Low" },
  edge: { code: "e", name: "Forest edge", band: "edge", speed: 0.6, sight: 0.75, cover: 0.45, colour: "#3f6b35", danger: "Low–Medium" },
  deep: { code: "d", name: "Deepwood", band: "deep", speed: 0.4, sight: 0.5, cover: 0.65, colour: "#22432a", danger: "High" },
  cliffs: { code: "c", name: "Cliffs and sea caves", band: "cliffs", speed: 0.45, sight: 1.2, cover: 0.3, colour: "#6d6a63", danger: "Medium–High" },
  terraces: { code: "t", name: "Terraced fields", band: "farmland", speed: 0.75, sight: 1.1, cover: 0.15, colour: "#7d8a45", danger: "Low" },
  pines: { code: "p", name: "Pine woods", band: "edge", speed: 0.55, sight: 0.7, cover: 0.5, colour: "#2f5a3e", danger: "Medium" },
  foothills: { code: "h", name: "Foothills and quarry", band: "edge", speed: 0.5, sight: 1.2, cover: 0.3, colour: "#7a6e5c", danger: "Medium" },
  gorge: { code: "g", name: "River gorge", band: "edge", speed: 0.4, sight: 0.7, cover: 0.4, colour: "#3f6f73", danger: "Medium", water: true },
  peaks: { code: "k", name: "Peaks", band: "deep", speed: 0.3, sight: 1.5, cover: 0.2, colour: "#a7a7a7", danger: "High" },
  oasis: { code: "o", name: "Oasis and date groves", band: "farmland", speed: 0.85, sight: 0.9, cover: 0.3, colour: "#4f8a3c", danger: "Low", water: true },
  steppe: { code: "y", name: "Grass steppe", band: "edge", speed: 0.9, sight: 1.4, cover: 0.1, colour: "#a59a55", danger: "Medium", dry: true },
  badlands: { code: "l", name: "Rocky badlands", band: "deep", speed: 0.45, sight: 0.9, cover: 0.5, colour: "#8a5a3c", danger: "High", dry: true },
  dunes: { code: "u", name: "Dunes", band: "deep", speed: 0.35, sight: 1.1, cover: 0.15, colour: "#d99a52", danger: "High", dry: true },
  saltflats: { code: "a", name: "Salt flats", band: "beach", speed: 0.9, sight: 1.5, cover: 0, colour: "#d9d4c4", danger: "Medium", dry: true },
};
/** What kind of ground this behaves like. */
export function bandOf(t: TerrainId): Band {
  return TERRAIN[t].band;
}
export const TERRAIN_IDS = Object.keys(TERRAIN) as TerrainId[];
export const TERRAIN_BY_CODE: Record<string, TerrainId> = Object.fromEntries(TERRAIN_IDS.map((t) => [TERRAIN[t].code, t]));

/** Kilometres per tile. Walking pace on a road is about 4 km/h → 8 tiles an hour. */
export const KM_PER_TILE = 0.5;
export const BASE_KMH = 4;

export type SiteKind =
  | "tidePools" | "clearing" | "herbGlade" | "beeTrees" | "wolfDen" | "bearCave" | "banditCamp" | "smugglerCove"
  | "seaCave" | "wreck" | "hermitHut" | "beastLair"
  | "waterfall" | "quarry" | "oldMine" | "eagleNest" | "forgottenWell" | "ruins" | "hyenaDen";

export interface SiteDef {
  name: string;
  terrain: TerrainId[];
  /** Known from the start (everyone in the village knows it). */
  known: boolean;
  description: string;
  icon: string;
}

export const SITES: Record<SiteKind, SiteDef> = {
  tidePools: { name: "Tide pools", terrain: ["beach"], known: true, description: "Crabs and shellfish at low tide.", icon: "◍" },
  clearing: { name: "Woodcutters' clearing", terrain: ["edge", "pines", "steppe"], known: true, description: "Stumps and stacked logs. Safe-ish in daylight.", icon: "▲" },
  herbGlade: { name: "Herb glade", terrain: ["deep", "gorge", "oasis"], known: false, description: "A sunny glade full of rare herbs and berries.", icon: "✿" },
  beeTrees: { name: "Bee trees", terrain: ["edge", "deep", "pines", "oasis"], known: false, description: "Wild hives in old trees. Bears love honey too.", icon: "⬡" },
  wolfDen: { name: "Wolf den", terrain: ["deep", "pines"], known: false, description: "Bones outside a hollow under the roots.", icon: "☠" },
  bearCave: { name: "Bear cave", terrain: ["deep", "cliffs", "foothills", "peaks"], known: false, description: "A cave that smells of rot and musk.", icon: "☠" },
  banditCamp: { name: "Bandit camp", terrain: ["deep", "edge", "pines", "foothills", "steppe", "badlands"], known: false, description: "Tents, a cooking fire, and lookouts.", icon: "⚑" },
  smugglerCove: { name: "Smuggler cove", terrain: ["beach"], known: false, description: "A hidden inlet with fresh keel marks in the sand.", icon: "⚓" },
  seaCave: { name: "Sea cave", terrain: ["cliffs"], known: false, description: "Floods at high tide. Things wash in.", icon: "◒" },
  wreck: { name: "Old wreck", terrain: ["shoals"], known: false, description: "A broken hull on the rocks. Storms uncover more.", icon: "⚓" },
  hermitHut: { name: "Hermit's hut", terrain: ["deep", "edge", "peaks", "pines", "badlands"], known: false, description: "A moss-roofed hut. Someone lives here alone.", icon: "⌂" },
  beastLair: { name: "The beast's lair", terrain: ["deep", "peaks", "dunes", "badlands"], known: false, description: "Trees snapped like twigs. Huge tracks.", icon: "☠" },
  waterfall: { name: "Waterfall", terrain: ["gorge"], known: true, description: "The river drops into a roaring pool. Cold enough to stop your heart.", icon: "≋" },
  quarry: { name: "Old quarry", terrain: ["foothills"], known: true, description: "Cut stone and boulders of every size.", icon: "▣" },
  oldMine: { name: "Abandoned mine", terrain: ["foothills", "peaks"], known: false, description: "A collapsed shaft. Bad air, and things left behind.", icon: "⛏" },
  eagleNest: { name: "Eagle's nest", terrain: ["peaks", "cliffs"], known: false, description: "A crag streaked white. Something huge circles above.", icon: "▲" },
  forgottenWell: { name: "Forgotten well", terrain: ["dunes", "badlands", "steppe"], known: false, description: "Stones around a dark hole. Water, far down.", icon: "◎" },
  ruins: { name: "Ancient ruins", terrain: ["badlands", "dunes"], known: false, description: "Columns half-buried in sand, carved with letters nobody can read.", icon: "⌂" },
  hyenaDen: { name: "Hyena den", terrain: ["badlands"], known: false, description: "Bones and laughter in the rocks at night.", icon: "☠" },
};

export type MapId = "coastMap" | "woodsMap" | "shoalsChart" | "oldMap";

export interface MapDef {
  name: string;
  price: number;
  sold: LocationId[];
  /** Terrain it shows. */
  terrain: TerrainId[];
  /** Share of those tiles it shows (maps are incomplete). */
  coverage: number;
  /** Sites it may mark, with the chance each is on it. */
  sites: Partial<Record<SiteKind, number>>;
  /** Chance a marked site is in the wrong place (some maps are wrong). */
  wrong: number;
  description: string;
}

export const MAPS: Record<MapId, MapDef> = {
  coastMap: { name: "Map of the coast", price: 25, sold: ["generalStore"], terrain: ["beach", "cliffs", "saltflats"], coverage: 0.9, sites: { seaCave: 0.6 }, wrong: 0, description: "The shoreline, coves and cliffs." },
  woodsMap: { name: "Hunter's map of the woods", price: 45, sold: ["woodcutters"], terrain: ["edge", "deep", "pines", "foothills", "gorge", "peaks", "steppe", "badlands", "dunes"], coverage: 0.65, sites: { herbGlade: 0.5, wolfDen: 0.6, beeTrees: 0.6, hermitHut: 0.3, oldMine: 0.5, forgottenWell: 0.6, hyenaDen: 0.5, ruins: 0.3 }, wrong: 0.1, description: "Trails, dens and good hunting grounds, in a hunter's scrawl." },
  shoalsChart: { name: "Chart of the shoals", price: 30, sold: ["harbour"], terrain: ["shoals"], coverage: 1, sites: { wreck: 0.9 }, wrong: 0, description: "Rocks, wrecks and safe passages at low tide." },
  oldMap: { name: "Old smuggler's map", price: 80, sold: ["blackMarket", "tavern"], terrain: ["beach"], coverage: 0.4, sites: { smugglerCove: 0.9, banditCamp: 0.5 }, wrong: 0.35, description: "Greasy and folded a hundred times. Is it even right?" },
};
